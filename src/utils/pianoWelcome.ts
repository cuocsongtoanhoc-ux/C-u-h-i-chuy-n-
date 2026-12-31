import { getAudioContext, getSoundMuted, unlockAudioContext } from './soundFx';

/**
 * Piano tổng hợp bằng Web Audio (không cần file âm thanh):
 * nhiều họa âm + búa gõ + hồi âm nhẹ + bộ nén âm để nghe ấm, to và rõ cả trên loa điện thoại.
 */
let audioBus: { ctx: AudioContext; main: GainNode; reverb: GainNode } | null = null;

function getAudioBus(ctx: AudioContext): { main: GainNode; reverb: GainNode } {
  if (audioBus && audioBus.ctx === ctx) {
    return { main: audioBus.main, reverb: audioBus.reverb };
  }
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 18;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.15;

  const main = ctx.createGain();
  main.gain.value = 1.45;
  main.connect(compressor);
  compressor.connect(ctx.destination);

  const reverb = ctx.createGain();
  const revOut = ctx.createGain();
  revOut.gain.value = 0.34;
  // Hồi âm đơn giản: 3 đường trễ phản hồi + lọc thấp
  [0.11, 0.17, 0.23].forEach((delayTime, i) => {
    const delay = ctx.createDelay(1);
    delay.delayTime.value = delayTime;
    const fb = ctx.createGain();
    fb.gain.value = 0.4 - i * 0.05;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    reverb.connect(delay);
    delay.connect(lp);
    lp.connect(fb);
    fb.connect(delay);
    lp.connect(revOut);
  });
  revOut.connect(compressor);

  audioBus = { ctx, main, reverb };
  return { main, reverb };
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function playPianoNote(midi: number, when = 0, velocity = 0.8, sustain = 2.4) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const freq = midiToFreq(midi);
  const { main, reverb } = getAudioBus(ctx);

  const master = ctx.createGain();
  const peak = 0.34 * velocity * (midi < 52 ? 1.15 : 1);
  master.gain.setValueAtTime(0.0001, t0);
  master.gain.exponentialRampToValueAtTime(peak, t0 + 0.006);
  master.gain.exponentialRampToValueAtTime(peak * 0.42, t0 + 0.28);
  master.gain.exponentialRampToValueAtTime(0.0001, t0 + sustain);

  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.setValueAtTime(Math.min(7200, freq * 9), t0);
  tone.frequency.exponentialRampToValueAtTime(Math.max(1000, freq * 2.4), t0 + sustain * 0.7);

  master.connect(tone);
  tone.connect(main);
  tone.connect(reverb);

  // Họa âm: giảm dần biên độ, hơi lệch cao (inharmonic) như dây đàn thật
  const partials: Array<[number, number]> = [
    [1, 1],
    [2.003, 0.5],
    [3.01, 0.3],
    [4.02, 0.16],
    [5.04, 0.09],
    [6.07, 0.05],
  ];
  partials.forEach(([mult, amp], i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * mult, t0);
    g.gain.setValueAtTime(amp, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + sustain / (1 + i * 0.55));
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + sustain + 0.05);
  });

  // Tiếng búa gõ ngắn
  const noiseLen = Math.floor(ctx.sampleRate * 0.03);
  const buf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / noiseLen);
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const nf = ctx.createBiquadFilter();
  nf.type = 'bandpass';
  nf.frequency.value = Math.min(4000, freq * 3);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.05 * velocity, t0);
  ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
  noise.connect(nf);
  nf.connect(ng);
  ng.connect(master);
  noise.start(t0);
}

interface WelcomeNote {
  t: number; // seconds from start
  midi: number;
  vel: number;
  dur?: number;
}

const BEAT = 0.22;

function buildWelcomeScore(): WelcomeNote[] {
  const notes: WelcomeNote[] = [];
  // Hợp âm: C – Am – F – G (arpeggio tay phải + bè trầm tay trái + giai điệu trên cùng)
  const bars: Array<{ bass: number; arp: number[]; melody: number }> = [
    { bass: 48, arp: [60, 64, 67, 72, 76, 72, 67, 64], melody: 79 },
    { bass: 45, arp: [57, 60, 64, 69, 72, 69, 64, 60], melody: 76 },
    { bass: 41, arp: [53, 57, 60, 65, 69, 65, 60, 57], melody: 77 },
    { bass: 43, arp: [55, 59, 62, 67, 71, 67, 62, 59], melody: 74 },
  ];
  bars.forEach((bar, b) => {
    const base = b * 8 * BEAT;
    notes.push({ t: base, midi: bar.bass, vel: 0.85, dur: 3 });
    notes.push({ t: base, midi: bar.melody, vel: 0.95, dur: 2.8 });
    bar.arp.forEach((m, i) => notes.push({ t: base + i * BEAT, midi: m, vel: 0.55 + (i % 4 === 0 ? 0.15 : 0) }));
  });
  // Câu kết rực rỡ: hợp âm C trưởng rải nhanh lên cao
  const end = 4 * 8 * BEAT;
  [48, 55, 60, 64, 67, 72, 76, 79, 84].forEach((m, i) =>
    notes.push({ t: end + i * 0.06, midi: m, vel: 0.8 - i * 0.02, dur: 4 })
  );
  notes.push({ t: end + 0.65, midi: 88, vel: 0.6, dur: 3.5 });
  return notes;
}

let playingTimeouts: number[] = [];

export function stopPianoWelcome() {
  playingTimeouts.forEach((id) => window.clearTimeout(id));
  playingTimeouts = [];
}

/**
 * Phát bản piano chào mừng. `onNote` được gọi đúng lúc từng nốt vang lên
 * để giao diện có thể bay nốt nhạc / sáng phím đồng bộ.
 */
export function playPianoWelcome(onNote?: (midi: number) => void): number {
  if (getSoundMuted()) return 0;
  const ctx = unlockAudioContext();
  if (!ctx) return 0;
  stopPianoWelcome();
  const score = buildWelcomeScore();
  let total = 0;
  score.forEach((n) => {
    playPianoNote(n.midi, n.t, n.vel, n.dur ?? 2.2);
    total = Math.max(total, n.t);
    if (onNote) {
      playingTimeouts.push(window.setTimeout(() => onNote(n.midi), n.t * 1000));
    }
  });
  return total + 3;
}

/** Có thể phát ngay (không bị trình duyệt chặn tự phát)? */
export function canAutoplayAudio(): boolean {
  const ctx = getAudioContext();
  return Boolean(ctx && ctx.state === 'running');
}
