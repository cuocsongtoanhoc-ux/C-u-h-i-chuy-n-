import { Question } from '../types';

export type VoiceGenderPreference =
  | 'mc_energetic'
  | 'female'
  | 'male'
  | 'alternate'
  | 'aoede'
  | 'puck'
  | 'kore'
  | 'zephyr'
  | 'browser';

// Single shared HTMLAudioElement prevents Chromium WebMediaPlayer exhaustion & renderer hangs
let sharedAudioEl: HTMLAudioElement | null = null;
let currentUtterance: SpeechSynthesisUtterance | null = null;
let hasUnlockedAudio = false;
let activePlaybackToken = 0;
let activeTimeoutId: ReturnType<typeof setTimeout> | null = null;

interface ClientAudioQueue {
  chunks: string[];
  currentIndex: number;
  options: SpeakOptions;
  isCancelled: boolean;
  token: number;
}
let activeClientQueue: ClientAudioQueue | null = null;

const TTS_CACHE_STORAGE_NAME = 'vts-tts-audio-v1';
const MAX_IN_MEMORY_AUDIO_BLOBS = 40;
// Store Blob URLs (NOT HTMLAudioElement instances!) so prefetching creates ZERO extra WebMediaPlayers
const audioBlobUrlCache = new Map<string, string>();
const prefetchPendingKeys = new Set<string>();

function getSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = 'auto';
  }
  return sharedAudioEl;
}

function detachSharedAudioHandlers(audio: HTMLAudioElement) {
  audio.onplay = null;
  audio.onended = null;
  audio.onerror = null;
}

function storeBlobUrlInMemory(cacheKey: string, blob: Blob): string {
  const existing = audioBlobUrlCache.get(cacheKey);
  if (existing) {
    // Refresh LRU order
    audioBlobUrlCache.delete(cacheKey);
    audioBlobUrlCache.set(cacheKey, existing);
    return existing;
  }

  while (audioBlobUrlCache.size >= MAX_IN_MEMORY_AUDIO_BLOBS) {
    const oldestKey = audioBlobUrlCache.keys().next().value;
    if (!oldestKey) break;
    const oldestUrl = audioBlobUrlCache.get(oldestKey);
    if (oldestUrl) {
      try {
        URL.revokeObjectURL(oldestUrl);
      } catch {}
    }
    audioBlobUrlCache.delete(oldestKey);
  }

  const blobUrl = URL.createObjectURL(blob);
  audioBlobUrlCache.set(cacheKey, blobUrl);
  return blobUrl;
}

async function readAudioFromCacheApi(audioUrl: string): Promise<Blob | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await caches.open(TTS_CACHE_STORAGE_NAME);
    const matched = await cache.match(audioUrl);
    if (!matched) return null;
    const blob = await matched.blob();
    if (!blob || blob.size === 0 || blob.type.includes('html')) return null;
    return blob;
  } catch {
    return null;
  }
}

async function writeAudioToCacheApi(audioUrl: string, response: Response): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await caches.open(TTS_CACHE_STORAGE_NAME);
    await cache.put(audioUrl, response);
  } catch {
    // Ignore storage quota errors
  }
}

// One-time audio unlocker (never allocates multiple Audio elements or AudioContexts)
export function unlockAudio() {
  if (typeof window === 'undefined' || hasUnlockedAudio) return;
  hasUnlockedAudio = true;

  try {
    const audio = getSharedAudioElement();
    if (audio && !audio.src) {
      audio.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      audio.volume = 0.01;
      audio
        .play()
        .then(() => {
          audio.pause();
          audio.volume = 1;
        })
        .catch(() => {
          audio.volume = 1;
        });
    }
  } catch {
    // ignore autoplay restriction
  }
}

if (typeof window !== 'undefined') {
  const handleInteraction = () => {
    unlockAudio();
  };
  window.addEventListener('click', handleInteraction, { once: true, passive: true });
  window.addEventListener('keydown', handleInteraction, { once: true, passive: true });
  window.addEventListener('touchstart', handleInteraction, { once: true, passive: true });
}

// Helper to find Vietnamese voices in Web Speech API with natural/neural voices prioritized
export function getVietnameseVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  const viVoices = voices.filter((v) => {
    const lang = (v.lang || '').toLowerCase().replace('_', '-');
    return lang === 'vi' || lang.startsWith('vi-');
  });

  return viVoices.sort((a, b) => {
    const aScore =
      (a.name.includes('Natural') ? 10 : 0) +
      (a.name.includes('Online') ? 5 : 0) +
      (a.name.includes('Google') ? 3 : 0);
    const bScore =
      (b.name.includes('Natural') ? 10 : 0) +
      (b.name.includes('Online') ? 5 : 0) +
      (b.name.includes('Google') ? 3 : 0);
    return bScore - aScore;
  });
}

export function stopSpeaking() {
  activePlaybackToken++;

  if (activeTimeoutId) {
    clearTimeout(activeTimeoutId);
    activeTimeoutId = null;
  }

  // 1. Cancel active client TTS queue
  if (activeClientQueue) {
    activeClientQueue.isCancelled = true;
    activeClientQueue = null;
  }

  // 2. Pause and detach handlers on shared audio element (no new WebMediaPlayer created)
  if (sharedAudioEl) {
    detachSharedAudioHandlers(sharedAudioEl);
    try {
      sharedAudioEl.pause();
      sharedAudioEl.currentTime = 0;
    } catch {}
  }

  // 3. Stop speech synthesis
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    currentUtterance = null;
  }
}

export interface SpeakOptions {
  gender?: 'female' | 'male';
  questionIndex?: number;
  genderPreference?: VoiceGenderPreference;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: unknown) => void;
}

// Map preference to Gemini prebuilt voice name
export function resolveGeminiVoiceName(pref?: VoiceGenderPreference, qIndex: number = 0): string {
  switch (pref) {
    case 'puck':
    case 'male':
      return 'Puck';
    case 'kore':
      return 'Kore';
    case 'zephyr':
      return 'Zephyr';
    case 'alternate':
      return qIndex % 2 === 0 ? 'Aoede' : 'Puck';
    case 'aoede':
    case 'female':
    case 'mc_energetic':
    default:
      return 'Aoede';
  }
}

export function clearAudioCache() {
  stopSpeaking();
  audioBlobUrlCache.forEach((url) => {
    try {
      URL.revokeObjectURL(url);
    } catch {}
  });
  audioBlobUrlCache.clear();
  prefetchPendingKeys.clear();
}

export function getCachedSpeechCount(): number {
  return audioBlobUrlCache.size;
}

function splitTextForClientTTS(text: string, maxLen = 90): string[] {
  const clean = text
    .replace(/\s+/g, ' ')
    .replace(/[\r\n]+/g, '. ')
    .trim();

  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const rawParts = clean.split(/([.?!:;,]+|\n)/);
  const chunks: string[] = [];
  let current = '';

  for (let i = 0; i < rawParts.length; i++) {
    const part = rawParts[i].trim();
    if (!part) continue;

    if ((current + ' ' + part).trim().length <= maxLen) {
      current = (current + ' ' + part).trim();
    } else {
      if (current) chunks.push(current);
      if (part.length <= maxLen) {
        current = part;
      } else {
        const words = part.split(' ');
        let sub = '';
        for (const w of words) {
          if ((sub + ' ' + w).trim().length <= maxLen) {
            sub = (sub + ' ' + w).trim();
          } else {
            if (sub) chunks.push(sub);
            sub = w;
          }
        }
        current = sub;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.filter((c) => c.length > 0);
}

/**
 * Reuses the single shared HTMLAudioElement to play Vietnamese Google TTS chunks without leaking WebMediaPlayers.
 */
function playClientGoogleTTS(text: string, options: SpeakOptions, token: number) {
  const chunks = splitTextForClientTTS(text);
  if (chunks.length === 0) {
    options.onEnd?.();
    return;
  }

  const audio = getSharedAudioElement();
  if (!audio) {
    fallbackWebSpeech(text, options);
    return;
  }

  const queue: ClientAudioQueue = {
    chunks,
    currentIndex: 0,
    options,
    isCancelled: false,
    token,
  };
  activeClientQueue = queue;

  function playNext() {
    if (!activeClientQueue || activeClientQueue.isCancelled || activeClientQueue.token !== activePlaybackToken) {
      return;
    }

    if (activeClientQueue.currentIndex >= activeClientQueue.chunks.length) {
      const onEnd = activeClientQueue.options.onEnd;
      activeClientQueue = null;
      onEnd?.();
      return;
    }

    const chunkText = activeClientQueue.chunks[activeClientQueue.currentIndex];
    const streamUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=${encodeURIComponent(chunkText)}`;

    detachSharedAudioHandlers(audio);
    audio.volume = 1;
    audio.src = streamUrl;
    audio.playbackRate = activeClientQueue.options.rate ?? 1.2;

    audio.onplay = () => {
      if (activeClientQueue && activeClientQueue.token === activePlaybackToken && activeClientQueue.currentIndex === 0) {
        activeClientQueue.options.onStart?.();
      }
    };

    audio.onended = () => {
      if (!activeClientQueue || activeClientQueue.isCancelled || activeClientQueue.token !== activePlaybackToken) return;
      activeClientQueue.currentIndex++;
      playNext();
    };

    audio.onerror = () => {
      if (activeClientQueue && !activeClientQueue.isCancelled && activeClientQueue.token === activePlaybackToken) {
        const remaining = activeClientQueue.chunks.slice(activeClientQueue.currentIndex).join(' ');
        const opts = activeClientQueue.options;
        activeClientQueue = null;
        fallbackWebSpeech(remaining, opts);
      }
    };

    audio.play().catch(() => {
      if (activeClientQueue && !activeClientQueue.isCancelled && activeClientQueue.token === activePlaybackToken) {
        const remaining = activeClientQueue.chunks.slice(activeClientQueue.currentIndex).join(' ');
        const opts = activeClientQueue.options;
        activeClientQueue = null;
        fallbackWebSpeech(remaining, opts);
      }
    });
  }

  playNext();
}

/**
 * Convert LaTeX math, physics, and chemistry expressions into natural Vietnamese speech
 * so TTS never reads raw backslashes or braces aloud.
 */
export function sanitizeMathForSpeech(raw: string): string {
  if (!raw) return '';
  let text = raw;

  text = text.replace(/\[HINH_VE:[\s\S]*?\]/gi, ' ');
  text = text.replace(/\[(?:ANH|AM_THANH):[\s\S]*?\]/gi, ' ');

  text = text.replace(/\\ce\{([^}]*)\}/g, (_m, inner) => {
    return inner
      .replace(/->\[[^\]]*\]/g, ' tạo thành ')
      .replace(/<=>/g, ' thuận nghịch ')
      .replace(/->/g, ' tạo thành ')
      .replace(/\^/g, '')
      .replace(/_/g, '');
  });

  for (let i = 0; i < 3; i++) {
    text = text.replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1 phần $2');
  }

  text = text.replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g, 'căn bậc $1 của $2');
  text = text.replace(/\\sqrt\{([^{}]+)\}/g, 'căn bậc hai của $1');

  text = text.replace(/\\int_\{?([^}\s^]+)\}?\^\{?([^}\s]+)\}?/g, 'tích phân từ $1 đến $2 của ');
  text = text.replace(/\\int/g, 'tích phân của ');
  text = text.replace(/\\lim_\{([^}]+)\}/g, 'giới hạn khi $1 của ');

  text = text.replace(/\\(?:over)?(?:right)?(?:arrow|vec)\{([^{}]+)\}/g, 'vectơ $1');
  text = text.replace(/\\widehat\{([^{}]+)\}/g, 'góc $1');
  text = text.replace(/\\overline\{([^{}]+)\}/g, '$1');

  const replacements: Array<[RegExp, string]> = [
    [/\\infty/g, ' vô cùng '],
    [/\\pi\b/g, ' pi '],
    [/\\alpha\b/g, ' an-pha '],
    [/\\beta\b/g, ' bê-ta '],
    [/\\gamma\b/g, ' gam-ma '],
    [/\\Delta\b/g, ' đen-ta '],
    [/\\delta\b/g, ' đen-ta '],
    [/\\omega\b/g, ' ô-mê-ga '],
    [/\\Omega\b/g, ' ôm '],
    [/\\lambda\b/g, ' lam-đa '],
    [/\\varphi\b|\\phi\b/g, ' phi '],
    [/\\theta\b/g, ' thê-ta '],
    [/\\mu\b/g, ' muy '],
    [/\\le(?:q)?\b/g, ' nhỏ hơn hoặc bằng '],
    [/\\ge(?:q)?\b/g, ' lớn hơn hoặc bằng '],
    [/\\ne(?:q)?\b/g, ' khác '],
    [/\\approx\b/g, ' xấp xỉ '],
    [/\\pm\b/g, ' cộng trừ '],
    [/\\times\b|\\cdot\b/g, ' nhân '],
    [/\\div\b/g, ' chia '],
    [/\\in\b/g, ' thuộc '],
    [/\\notin\b/g, ' không thuộc '],
    [/\\cup\b/g, ' hợp '],
    [/\\cap\b/g, ' giao '],
    [/\\Rightarrow\b/g, ' suy ra '],
    [/\\Leftrightarrow\b/g, ' tương đương '],
    [/\\to\b|\\rightarrow\b/g, ' tiến tới '],
    [/\\perp\b/g, ' vuông góc '],
    [/\\parallel\b/g, ' song song '],
    [/\\triangle\b/g, ' tam giác '],
    [/\\angle\b/g, ' góc '],
    [/\\circ\b/g, ' độ '],
    [/\\sin\b/g, ' sin '],
    [/\\cos\b/g, ' cốt '],
    [/\\tan\b/g, ' tang '],
    [/\\cot\b/g, ' cô-tang '],
    [/\\ln\b/g, ' lô-ga-rít tự nhiên của '],
    [/\\log\b/g, ' lô-ga-rít '],
    [/\\left|\\right|\\displaystyle|\\mathrm|\\text(?:bf|it)?|\\mathbb|\\mathbf|\\mathit|\\,/g, ' '],
  ];
  for (const [re, rep] of replacements) {
    text = text.replace(re, rep);
  }

  text = text.replace(/\^\{2\}|\^2\b/g, ' bình phương');
  text = text.replace(/\^\{3\}|\^3\b/g, ' lập phương');
  text = text.replace(/\^\{([^{}]+)\}/g, ' mũ $1');
  text = text.replace(/\^(-?\d+)/g, ' mũ $1');
  text = text.replace(/_\{([^{}]+)\}/g, ' $1');
  text = text.replace(/_([a-zA-Z0-9])/g, ' $1');

  text = text
    .replace(/\$\$|\$/g, ' ')
    .replace(/\\\(|\\\)|\\\[|\\\]/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

/**
 * Pre-fetch TTS audio Blob (without creating any HTMLAudioElement) into memory + Cache API.
 * Plays instantaneously (0ms latency) and works offline once cached!
 */
export async function prefetchSpeech(
  text: string,
  options: { genderPreference?: VoiceGenderPreference; questionIndex?: number; rate?: number } = {}
): Promise<boolean> {
  const trimmed = sanitizeMathForSpeech(text);
  if (!trimmed || typeof window === 'undefined' || options.genderPreference === 'browser') {
    return false;
  }

  const targetVoice = resolveGeminiVoiceName(options.genderPreference, options.questionIndex ?? 0);
  const cacheKey = `${targetVoice}:${trimmed}`;

  if (audioBlobUrlCache.has(cacheKey)) {
    return true;
  }
  if (prefetchPendingKeys.has(cacheKey)) {
    return false;
  }

  prefetchPendingKeys.add(cacheKey);
  const audioUrl = `/api/tts?text=${encodeURIComponent(trimmed)}&voice=${encodeURIComponent(targetVoice)}`;

  try {
    // 1. Check persistent Cache API first (zero network, offline-ready)
    const cachedBlob = await readAudioFromCacheApi(audioUrl);
    if (cachedBlob) {
      storeBlobUrlInMemory(cacheKey, cachedBlob);
      return true;
    }

    // 2. Fetch from /api/tts if online
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return false;
    }

    const res = await fetch(audioUrl);
    if (!res.ok) return false;

    const cloned = res.clone();
    const blob = await res.blob();
    if (!blob || blob.size === 0 || blob.type.includes('html')) {
      return false;
    }

    await writeAudioToCacheApi(audioUrl, cloned);
    storeBlobUrlInMemory(cacheKey, blob);
    return true;
  } catch {
    return false;
  } finally {
    prefetchPendingKeys.delete(cacheKey);
  }
}

/**
 * Pre-cache MC speech for an entire list of questions so stage presentation has 0ms voice latency even offline.
 */
export async function prefetchSessionSpeech(
  questions: Question[],
  genderPreference: VoiceGenderPreference,
  onProgress?: (done: number, total: number) => void
): Promise<{ cached: number; total: number }> {
  const total = questions.length;
  let cached = 0;

  for (let i = 0; i < total; i++) {
    const q = questions[i];
    const script = buildMCQuestionScript(i, q.question, q.options);
    const ok = await prefetchSpeech(script, { genderPreference, questionIndex: i });
    if (ok) cached++;
    onProgress?.(i + 1, total);
  }

  return { cached, total };
}

export function speakQuestion(text: string, options: SpeakOptions = {}) {
  stopSpeaking();
  unlockAudio();

  const token = activePlaybackToken;
  const trimmed = sanitizeMathForSpeech(text);
  if (!trimmed) return;

  if (options.genderPreference === 'browser') {
    fallbackWebSpeech(trimmed, options);
    return;
  }

  const audio = getSharedAudioElement();
  if (!audio) {
    fallbackWebSpeech(trimmed, options);
    return;
  }

  const targetVoice = resolveGeminiVoiceName(options.genderPreference, options.questionIndex ?? 0);
  const cacheKey = `${targetVoice}:${trimmed}`;
  const audioUrl = `/api/tts?text=${encodeURIComponent(trimmed)}&voice=${encodeURIComponent(targetVoice)}`;

  const handleAudioFailure = () => {
    if (token !== activePlaybackToken) return;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && getVietnameseVoices().length > 0) {
      fallbackWebSpeech(trimmed, options);
    } else if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      playClientGoogleTTS(trimmed, options, token);
    } else {
      options.onEnd?.();
    }
  };

  const playFromUrl = (srcUrl: string) => {
    if (token !== activePlaybackToken) return;
    detachSharedAudioHandlers(audio);
    audio.volume = 1;
    audio.src = srcUrl;
    audio.playbackRate = options.rate ?? 1.08;

    let hasStarted = false;
    let hasFailed = false;

    const triggerFallback = () => {
      if (hasFailed || token !== activePlaybackToken) return;
      hasFailed = true;
      if (activeTimeoutId) {
        clearTimeout(activeTimeoutId);
        activeTimeoutId = null;
      }
      detachSharedAudioHandlers(audio);
      try {
        audio.pause();
      } catch {}
      handleAudioFailure();
    };

    audio.onplay = () => {
      if (token !== activePlaybackToken) return;
      if (activeTimeoutId) {
        clearTimeout(activeTimeoutId);
        activeTimeoutId = null;
      }
      if (!hasStarted) {
        hasStarted = true;
        options.onStart?.();
      }
    };

    audio.onended = () => {
      if (token !== activePlaybackToken) return;
      if (activeTimeoutId) {
        clearTimeout(activeTimeoutId);
        activeTimeoutId = null;
      }
      options.onEnd?.();
    };

    audio.onerror = () => {
      triggerFallback();
    };

    activeTimeoutId = setTimeout(() => {
      if (!hasStarted && !hasFailed && token === activePlaybackToken) {
        triggerFallback();
      }
    }, 15000);

    audio.play().catch(() => {
      triggerFallback();
    });
  };

  // 1. Play immediately from in-memory Blob URL cache
  const memUrl = audioBlobUrlCache.get(cacheKey);
  if (memUrl) {
    playFromUrl(memUrl);
    return;
  }

  // 2. Check persistent Cache API, otherwise stream from /api/tts
  readAudioFromCacheApi(audioUrl)
    .then((cachedBlob) => {
      if (token !== activePlaybackToken) return;
      if (cachedBlob) {
        const blobUrl = storeBlobUrlInMemory(cacheKey, cachedBlob);
        playFromUrl(blobUrl);
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        handleAudioFailure();
        return;
      }

      playFromUrl(audioUrl);
    })
    .catch(() => {
      if (token !== activePlaybackToken) return;
      playFromUrl(audioUrl);
    });
}

function fallbackWebSpeech(text: string, options: SpeakOptions) {
  const token = activePlaybackToken;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    playClientGoogleTTS(text, options, token);
    return;
  }

  const viVoices = getVietnameseVoices();
  if (viVoices.length === 0) {
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      playClientGoogleTTS(text, options, token);
    } else {
      options.onEnd?.();
    }
    return;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'vi-VN';

  const isMale =
    options.genderPreference === 'male' ||
    options.genderPreference === 'puck' ||
    options.genderPreference === 'zephyr';

  let chosenVoice: SpeechSynthesisVoice | undefined;
  if (isMale) {
    chosenVoice = viVoices.find((v) => {
      const n = v.name.toLowerCase();
      return n.includes('namminh') || n.includes('nam') || (n.includes('male') && !n.includes('female'));
    });
  } else {
    chosenVoice = viVoices.find((v) => {
      const n = v.name.toLowerCase();
      return n.includes('hoaimy') || n.includes('female') || n.includes('linh') || n.includes('nu');
    });
  }

  utterance.voice = chosenVoice || viVoices[0];
  utterance.rate = options.rate ?? 1.2;
  utterance.pitch = 1.06;

  utterance.onstart = () => {
    if (token === activePlaybackToken) options.onStart?.();
  };
  utterance.onend = () => {
    if (token === activePlaybackToken) options.onEnd?.();
  };
  utterance.onerror = () => {
    if (token === activePlaybackToken) {
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        playClientGoogleTTS(text, options, token);
      } else {
        options.onEnd?.();
      }
    }
  };

  currentUtterance = utterance;
  window.speechSynthesis.speak(utterance);
}

export function buildMCQuestionScript(
  questionIndex: number,
  question: string,
  options: string[]
): string {
  const introPhrases = [
    `Kính mời quý thầy cô và các bạn cùng chú ý lên màn hình theo dõi câu hỏi số ${questionIndex + 1}!`,
    `Xin mời toàn trường cùng hướng mắt lên màn hình đón xem câu hỏi số ${questionIndex + 1}!`,
    `Và bây giờ, chúng ta cùng đến với câu hỏi số ${questionIndex + 1}!`,
  ];
  const intro = introPhrases[questionIndex % introPhrases.length];
  const letters = ['A', 'B', 'C', 'D'];
  const optionParts = options
    .map((opt, idx) => {
      const prefix = idx === options.length - 1 && options.length > 1 ? 'Và phương án' : 'Phương án';
      return `${prefix} ${letters[idx] || idx + 1}: ${sanitizeMathForSpeech(opt || '')}.`;
    })
    .join(' ');

  if (options.length === 0) {
    return `${intro} ${sanitizeMathForSpeech(question)}. Đây là câu hỏi trả lời ngắn, xin mời học sinh đưa ra câu trả lời của mình!`;
  }

  return `${intro} ${sanitizeMathForSpeech(question)}. ${optionParts} Xin mời học sinh đưa ra lựa chọn!`;
}

export function buildMCCelebrationScript(
  _studentNameOrClass: string,
  optionLetter: string,
  optionContent: string,
  variant: number = 0
): string {
  const cleanOpt = sanitizeMathForSpeech(optionContent);
  const cheers = [
    `Hoan hô! Xin chúc mừng bạn đã xuất sắc trả lời hoàn toàn chính xác! Đáp án đúng chính là phương án ${optionLetter}: ${cleanOpt}! Cả trường hãy dành một tràng pháo tay thật giòn giã chúc mừng bạn nào!`,
    `Chính xác tuyệt đối! Xin chúc mừng bạn và tập thể lớp đã giành được điểm số với đáp án ${optionLetter}: ${cleanOpt}! Một tràng pháo tay thật lớn từ toàn trường nào!`,
    `Tuyệt vời! Một câu trả lời hoàn toàn chính xác! Phương án đúng là ${optionLetter}. Chúc mừng bạn đã hoàn thành xuất sắc thử thách!`,
  ];
  const idx = Math.abs(variant) % cheers.length;
  return cheers[idx];
}

export function buildMCEncouragementScript(
  _studentNameOrClass: string,
  correctOptionLetter: string,
  correctOptionContent: string,
  variant: number = 0
): string {
  const cleanOpt = sanitizeMathForSpeech(correctOptionContent);
  const encouragements = [
    `Rất tiếc! Câu trả lời vừa rồi chưa chính xác. Đáp án đúng của câu này là phương án ${correctOptionLetter}: ${cleanOpt}. Nhưng không sao cả, bạn đã rất tự tin và nỗ lực hết mình! Cả trường hãy dành một tràng pháo tay thật lớn để động viên bạn nhé!`,
    `Ôi, tiếc quá! Lựa chọn vừa rồi chưa đúng rồi. Đáp án chính xác phải là phương án ${correctOptionLetter}: ${cleanOpt}. Đừng buồn nhé, bạn đã rất dũng cảm tham gia! Hãy cùng vỗ tay thật lớn cổ vũ cho bạn nào!`,
    `Câu trả lời chưa đúng rồi! Đáp án chính xác là phương án ${correctOptionLetter}. Dù sao bạn cũng đã rất cố gắng và xuất sắc vượt qua vòng chọn ngẫu nhiên. Xin một tràng pháo tay động viên cho tinh thần tuyệt vời này!`,
  ];
  const idx = Math.abs(variant) % encouragements.length;
  return encouragements[idx];
}
