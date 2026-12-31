import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react';
import { triggerFullScreenFireworks, stopFireworks } from '../utils/confettiFireworks';
import {
  Question,
  ClassData,
  SelectionMode,
  ClassSelectionConfig,
  StudentItem,
  GameSelectionResult,
  MinigameType,
  SessionRoundRecord,
} from '../types';
import WheelOfFortune from './animations/WheelOfFortune';
import LuckyBalls from './animations/LuckyBalls';
import SlotMachine from './animations/SlotMachine';
import RocketRace from './animations/RocketRace';
import MysteryChest from './animations/MysteryChest';
import FlyingAvatars from './animations/FlyingAvatars';
import ChristmasTree from './animations/ChristmasTree';
import RubikCube from './animations/RubikCube';
import LuckyMoney from './animations/LuckyMoney';
import SchoolBanner from './SchoolBanner';
import SchoolLogo from './SchoolLogo';
import AppearanceToolbar from './AppearanceToolbar';
import RichMathText from './RichMathText';
import MathVisualRenderer from './MathVisualRenderer';
import { useSchool } from '../context/SchoolContext';
import { useAppTheme } from '../context/ThemeContext';
import { getSchoolTheme } from '../utils/schoolProfile';
import { buildClassNamesFromConfig, formatBannerGradesSummary } from '../utils/gradeConfig';
import {
  ArrowLeft,
  Play,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Volume2,
  VolumeX,
  Sparkles,
  Square,
  Maximize2,
  Minimize2,
  Bell,
  Timer,
  Pause,
  RotateCcw,
  Trophy,
  Download,
  Keyboard,
  ListChecks,
  UserCheck,
  Eye,
  EyeOff,
  X,
  Plus,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ShortAnswerBoard, { MAX_SHORT_ANSWER_HINTS } from './ShortAnswerBoard';
import { isShortAnswerQuestion, checkShortAnswer } from '../utils/shortAnswer';
import {
  playQuestionEnter,
  playCorrectAnswerSound,
  playOptionSelectSound,
  playDramaticLockingLoop,
  playWrongAnswerSound,
  playWinnerFanfare,
  unlockAudioContext,
  playHintSparkle,
  playShortAnswerReveal,
  playTick,
  setSoundMuted,
  getSoundMuted,
} from '../utils/soundFx';
import {
  speakQuestion,
  stopSpeaking,
  prefetchSpeech,
  VoiceGenderPreference,
  buildMCQuestionScript,
  buildMCCelebrationScript,
  buildMCEncouragementScript,
} from '../utils/speechHelper';

interface PresentationScreenProps {
  questions: Question[];
  sessionTitle?: string;
  selectionMode: SelectionMode;
  classConfig: ClassSelectionConfig;
  customStudents: StudentItem[];
  classes: ClassData[];
  voicePreference: VoiceGenderPreference;
  initialAvoidRepeat?: boolean;
  onBack: () => void;
}

type ScreenState =
  | 'INTRO'
  | 'IDLE'
  | 'MINIGAME'
  | 'ANNOUNCE_PLAYER'
  | 'SHOW_QUESTION'
  | 'SHOW_ANSWER'
  | 'SUMMARY';

interface ResultBannerState {
  isCorrect: boolean;
  title: string;
  subtitle: string;
}

export default function PresentationScreen({
  questions,
  sessionTitle,
  selectionMode,
  classConfig,
  customStudents,
  classes,
  voicePreference,
  initialAvoidRepeat = true,
  onBack,
}: PresentationScreenProps) {
  const { school } = useSchool();
  const {
    theme: appTheme,
    motionLevel,
    triggerStarBurst,
    triggerAttentionWave,
  } = useAppTheme();
  const schoolTheme = getSchoolTheme(school.accentTheme);

  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [screenState, setScreenState] = useState<ScreenState>('INTRO');
  const [activeGame, setActiveGame] = useState<MinigameType>('WHEEL');

  // Session summary / honor board records
  const [roundRecords, setRoundRecords] = useState<SessionRoundRecord[]>([]);

  // No-repeat student/class tracking
  const [avoidRepeat, setAvoidRepeat] = useState<boolean>(initialAvoidRepeat);
  const [calledPlayerKeys, setCalledPlayerKeys] = useState<string[]>([]);
  const [calledPlayerLabels, setCalledPlayerLabels] = useState<string[]>([]);

  // Interactive Stage Overlays (Question Navigator & Shortcuts Help)
  const [showNavPopover, setShowNavPopover] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [showCalledPopover, setShowCalledPopover] = useState(false);
  const [showExplanation, setShowExplanation] = useState(true);

  // Interactive Classroom Countdown Timer (15s / 30s / Pause / +10s)
  const [countdownTotal, setCountdownTotal] = useState<number>(0);
  const [countdownLeft, setCountdownLeft] = useState<number>(0);
  const [countdownRunning, setCountdownRunning] = useState<boolean>(false);

  const lockingTimersRef = useRef<{
    interval?: ReturnType<typeof setInterval>;
    timeout?: ReturnType<typeof setTimeout>;
    stopTension?: () => void;
  }>({});

  const getAvailableClassNames = useCallback((): string[] => {
    if (classes && classes.length > 0) {
      return classes.map((c) => c.name);
    }
    const list = buildClassNamesFromConfig(classConfig, school);
    if (list.length > 0) return list;
    return ['10A1', '11A1', '12A1'];
  }, [classes, classConfig, school]);

  const [selectedResult, setSelectedResult] = useState<GameSelectionResult>(() => {
    const firstClass =
      (classes && classes.length > 0 ? classes[0].name : null) ||
      buildClassNamesFromConfig(classConfig, school)[0] ||
      '10A1';
    return {
      className: firstClass,
      stt: 1,
      displayText: `Lớp ${firstClass} - Học sinh có STT 01`,
    };
  });

  // Interactive Answer Selection & Locking States
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [hintCount, setHintCount] = useState(0);
  const [isLocking, setIsLocking] = useState(false);
  const [lockingPhase, setLockingPhase] = useState(0);
  const [resultBanner, setResultBanner] = useState<ResultBannerState | null>(null);

  // Sound and Voice States
  const [currentVoicePref, setCurrentVoicePref] = useState<VoiceGenderPreference>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('vts_voice_preference');
      if (stored) return stored as VoiceGenderPreference;
    }
    return voicePreference || 'aoede';
  });
  const [isMuted, setIsMutedState] = useState(getSoundMuted());
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeakQuestion, setAutoSpeakQuestion] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('vts_auto_speak_ai') !== 'false';
    }
    return true;
  });

  // Fullscreen State & Handlers
  const [isFullScreen, setIsFullScreen] = useState(false);

  const clearLockingTimers = useCallback(() => {
    if (lockingTimersRef.current.interval) clearInterval(lockingTimersRef.current.interval);
    if (lockingTimersRef.current.timeout) clearTimeout(lockingTimersRef.current.timeout);
    if (lockingTimersRef.current.stopTension) lockingTimersRef.current.stopTension();
    lockingTimersRef.current = {};
  }, []);

  useEffect(() => {
    return () => {
      clearLockingTimers();
      stopSpeaking();
      stopFireworks();
    };
  }, [clearLockingTimers]);

  const toggleFullScreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullScreen(true);
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
        setIsFullScreen(false);
      }
    } catch (err) {
      console.warn('Fullscreen toggle notice:', err);
    }
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullScreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Pick random player with optional No-Repeat tracking
  const pickRandomPlayer = useCallback(() => {
    const calledSet = new Set(calledPlayerKeys);

    if (selectionMode === 'class_stt') {
      const availClasses = getAvailableClassNames();
      const maxStt = classConfig.maxSTT || 40;

      // Prefer classes that haven't been called yet when avoidRepeat is on
      let chosenClass = availClasses[Math.floor(Math.random() * availClasses.length)];
      let chosenSTT = Math.floor(Math.random() * maxStt) + 1;

      if (avoidRepeat && availClasses.length > 0) {
        const calledClasses = new Set(calledPlayerKeys.map((k) => k.split('::')[0]));
        const freshClasses = availClasses.filter((c) => !calledClasses.has(c));
        const poolClasses = freshClasses.length > 0 ? freshClasses : availClasses;

        for (let attempt = 0; attempt < 25; attempt++) {
          const candidateClass = poolClasses[Math.floor(Math.random() * poolClasses.length)];
          const candidateStt = Math.floor(Math.random() * maxStt) + 1;
          const key = `${candidateClass}::${candidateStt}`;
          if (!calledSet.has(key)) {
            chosenClass = candidateClass;
            chosenSTT = candidateStt;
            break;
          }
        }
      }

      const displayText = `Lớp ${chosenClass} - Học sinh có STT ${chosenSTT < 10 ? '0' + chosenSTT : chosenSTT}`;
      const key = `${chosenClass}::${chosenSTT}`;
      setSelectedResult({ className: chosenClass, stt: chosenSTT, displayText });

      if (avoidRepeat) {
        setCalledPlayerKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
        setCalledPlayerLabels((prev) => (prev.includes(displayText) ? prev : [...prev, displayText]));
      }
    } else {
      if (customStudents.length > 0) {
        let pool = customStudents;
        if (avoidRepeat) {
          const uncalled = customStudents.filter(
            (st) => !calledSet.has(`${st.className}::${st.name}`)
          );
          if (uncalled.length > 0) {
            pool = uncalled;
          } else {
            // Everyone has been called — reset cycle gracefully
            setCalledPlayerKeys([]);
            setCalledPlayerLabels([]);
          }
        }

        const randStudent = pool[Math.floor(Math.random() * pool.length)];
        const displayText = `Lớp ${randStudent.className} - ${randStudent.name}`;
        const key = `${randStudent.className}::${randStudent.name}`;
        setSelectedResult({
          className: randStudent.className,
          studentName: randStudent.name,
          displayText,
        });

        if (avoidRepeat) {
          setCalledPlayerKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
          setCalledPlayerLabels((prev) => (prev.includes(displayText) ? prev : [...prev, displayText]));
        }
      } else {
        const fallbackClass = getAvailableClassNames()[0] || '10A1';
        setSelectedResult({
          className: fallbackClass,
          studentName: 'Học sinh may mắn',
          displayText: `Lớp ${fallbackClass} - Học sinh may mắn`,
        });
      }
    }
  }, [avoidRepeat, calledPlayerKeys, classConfig.maxSTT, customStudents, getAvailableClassNames, selectionMode]);

  const startMinigame = useCallback(
    (gameType: MinigameType) => {
      unlockAudioContext();
      pickRandomPlayer();
      setActiveGame(gameType);
      setScreenState('MINIGAME');
    },
    [pickRandomPlayer]
  );

  const handleMinigameEnd = useCallback(() => {
    setScreenState('ANNOUNCE_PLAYER');
  }, []);

  // Proactively pre-fetch current & next question speech
  useEffect(() => {
    if (!questions || questions.length === 0) return;

    const curQ = questions[currentQIndex];
    if (curQ) {
      const qSpeech = buildMCQuestionScript(currentQIndex, curQ.question, curQ.options);
      prefetchSpeech(qSpeech, { genderPreference: currentVoicePref, questionIndex: currentQIndex });
    }

    const nextQ = questions[currentQIndex + 1];
    if (nextQ) {
      const nextSpeech = buildMCQuestionScript(currentQIndex + 1, nextQ.question, nextQ.options);
      prefetchSpeech(nextSpeech, {
        genderPreference: currentVoicePref,
        questionIndex: currentQIndex + 1,
      });
    }
  }, [currentQIndex, currentVoicePref, questions]);

  // Countdown Timer Tick
  useEffect(() => {
    if (!countdownRunning || countdownLeft <= 0) return;
    const timer = setTimeout(() => {
      const next = countdownLeft - 1;
      setCountdownLeft(next);
      if (next > 0 && next <= 5) {
        playTick();
      } else if (next === 0) {
        setCountdownRunning(false);
        playWrongAnswerSound();
        triggerAttentionWave();
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [countdownRunning, countdownLeft, triggerAttentionWave]);

  const startCountdown = useCallback((seconds: number) => {
    setCountdownTotal(seconds);
    setCountdownLeft(seconds);
    setCountdownRunning(true);
    playTick();
  }, []);

  const stopCountdown = useCallback(() => {
    setCountdownRunning(false);
    setCountdownLeft(0);
    setCountdownTotal(0);
  }, []);

  const addCountdownTime = useCallback((extraSeconds: number) => {
    setCountdownTotal((t) => (t > 0 ? t + extraSeconds : extraSeconds));
    setCountdownLeft((l) => l + extraSeconds);
    setCountdownRunning(true);
    playTick(750);
  }, []);

  const triggerSpeak = useCallback(
    (force: boolean = false) => {
      if (isSpeaking && !force) {
        stopSpeaking();
        setIsSpeaking(false);
        return;
      }

      const currentQ = questions[currentQIndex];
      if (!currentQ) return;

      const speechText = buildMCQuestionScript(currentQIndex, currentQ.question, currentQ.options);
      setIsSpeaking(true);
      speakQuestion(speechText, {
        genderPreference: currentVoicePref,
        questionIndex: currentQIndex,
        rate: 1.12,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    },
    [currentQIndex, currentVoicePref, isSpeaking, questions]
  );

  const proceedToQuestion = useCallback(() => {
    clearLockingTimers();
    setSelectedAnswer(null);
    setTypedAnswer('');
    setHintCount(0);
    setIsLocking(false);
    setResultBanner(null);
    setShowExplanation(true);
    stopCountdown();
    setScreenState('SHOW_QUESTION');
    playQuestionEnter();

    if (autoSpeakQuestion) {
      triggerSpeak(true);
    }
  }, [autoSpeakQuestion, clearLockingTimers, stopCountdown, triggerSpeak]);

  const handleSelectOption = useCallback(
    (index: number) => {
      if (screenState !== 'SHOW_QUESTION' || isLocking) return;
      const curQ = questions[currentQIndex];
      if (!curQ || index >= curQ.options.length) return;
      setSelectedAnswer(index);
      playOptionSelectSound();
    },
    [currentQIndex, isLocking, questions, screenState]
  );

  const handleRevealAnswer = useCallback(() => {
    if (isLocking || screenState !== 'SHOW_QUESTION') return;
    stopCountdown();
    setIsLocking(true);
    stopSpeaking();
    setIsSpeaking(false);

    const stopTension = playDramaticLockingLoop();
    let phase = 0;
    const interval = setInterval(() => {
      phase = (phase + 1) % 8;
      setLockingPhase(phase);
    }, 170);

    const timeout = setTimeout(() => {
      clearInterval(interval);
      stopTension();
      lockingTimersRef.current = {};
      setIsLocking(false);
      setScreenState('SHOW_ANSWER');

      const currentQ = questions[currentQIndex];
      if (!currentQ) return;

      // ===== Câu hỏi trả lời ngắn =====
      if (isShortAnswerQuestion(currentQ)) {
        const expected = currentQ.answerText || '';
        const answered = typedAnswer.trim() !== '';
        const isShortCorrect = answered && checkShortAnswer(currentQ, typedAnswer);
        setRoundRecords((prev) => {
          const record: SessionRoundRecord = {
            questionIndex: currentQIndex,
            questionText: currentQ.question,
            playerDisplay: selectedResult.displayText,
            className: selectedResult.className,
            selectedOption: answered ? 0 : null,
            correctAnswer: 0,
            isCorrect: answered ? isShortCorrect : true,
            answeredAt: Date.now(),
            typedAnswer: answered ? typedAnswer.trim() : undefined,
          };
          const idx = prev.findIndex((r) => r.questionIndex === currentQIndex);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = record;
            return copy;
          }
          return [...prev, record].sort((a, b) => a.questionIndex - b.questionIndex);
        });

        let speech = `Đáp án chính xác là: ${expected}!`;
        if (answered && isShortCorrect) {
          playWinnerFanfare();
          playShortAnswerReveal(true);
          triggerFullScreenFireworks(4000);
          triggerStarBurst();
          setResultBanner({
            isCorrect: true,
            title: '🎉 XUẤT SẮC! CÂU TRẢ LỜI HOÀN TOÀN CHÍNH XÁC!',
            subtitle: `Chúc mừng ${selectedResult.displayText} đã trả lời đúng: "${expected}"!`,
          });
          speech = `Chúc mừng ${selectedResult.displayText} đã trả lời chính xác! Đáp án là: ${expected}!`;
        } else if (answered) {
          playShortAnswerReveal(false);
          playWrongAnswerSound();
          setResultBanner({
            isCorrect: false,
            title: '💡 CHƯA ĐÚNG RỒI! ĐỪNG BUỒN NHÉ!',
            subtitle: `Bạn trả lời: "${typedAnswer.trim()}". Đáp án đúng là: "${expected}". Cố gắng lên nhé!`,
          });
          speech = `Chưa chính xác rồi ${selectedResult.displayText} ơi, đừng buồn nhé! Đáp án đúng là: ${expected}. Lần sau bạn sẽ làm tốt hơn!`;
        } else {
          playWinnerFanfare();
          playShortAnswerReveal(true);
          triggerFullScreenFireworks(3200);
          setResultBanner({
            isCorrect: true,
            title: '✨ ĐÁP ÁN CHÍNH XÁC',
            subtitle: expected,
          });
        }
        if (autoSpeakQuestion) {
          setIsSpeaking(true);
          speakQuestion(speech, {
            genderPreference: currentVoicePref,
            rate: 1.1,
            onStart: () => setIsSpeaking(true),
            onEnd: () => setIsSpeaking(false),
            onError: () => setIsSpeaking(false),
          });
        }
        return;
      }

      const correctIdx = currentQ.correctAnswer;
      const correctLetter = String.fromCharCode(65 + correctIdx);
      const correctText = currentQ.options[correctIdx] || '';

      const isCorrect = selectedAnswer !== null && selectedAnswer === correctIdx;

      // Record round outcome for end-of-session Honor Board (update if re-played)
      setRoundRecords((prev) => {
        const record: SessionRoundRecord = {
          questionIndex: currentQIndex,
          questionText: currentQ.question,
          playerDisplay: selectedResult.displayText,
          className: selectedResult.className,
          selectedOption: selectedAnswer,
          correctAnswer: correctIdx,
          isCorrect: selectedAnswer === null ? true : isCorrect,
          answeredAt: Date.now(),
        };
        const idx = prev.findIndex((r) => r.questionIndex === currentQIndex);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = record;
          return copy;
        }
        return [...prev, record].sort((a, b) => a.questionIndex - b.questionIndex);
      });

      if (selectedAnswer !== null) {
        if (isCorrect) {
          playWinnerFanfare();
          playCorrectAnswerSound();
          triggerFullScreenFireworks(4000);

          setResultBanner({
            isCorrect: true,
            title: '🎉 XUẤT SẮC! CÂU TRẢ LỜI HOÀN TOÀN CHÍNH XÁC!',
            subtitle: `Chúc mừng ${selectedResult.displayText} đã trả lời đúng phương án ${correctLetter}: "${correctText}"!`,
          });

          if (autoSpeakQuestion) {
            const speech = buildMCCelebrationScript(
              selectedResult.displayText,
              correctLetter,
              correctText,
              currentQIndex
            );
            setIsSpeaking(true);
            speakQuestion(speech, {
              genderPreference: currentVoicePref,
              rate: 1.12,
              onStart: () => setIsSpeaking(true),
              onEnd: () => setIsSpeaking(false),
              onError: () => setIsSpeaking(false),
            });
          }
        } else {
          playWrongAnswerSound();
          const chosenLetter = String.fromCharCode(65 + selectedAnswer);
          const chosenText = currentQ.options[selectedAnswer] || '';

          setResultBanner({
            isCorrect: false,
            title: '💡 BẠN CHỌN CHƯA ĐÚNG RỒI! ĐỪNG BUỒN NHÉ!',
            subtitle: `Bạn đã chọn phương án ${chosenLetter}: "${chosenText}". Đáp án đúng là phương án ${correctLetter}: "${correctText}". Bạn đã rất tự tin và cố gắng hết mình!`,
          });

          if (autoSpeakQuestion) {
            const speech = buildMCEncouragementScript(
              selectedResult.displayText,
              correctLetter,
              correctText,
              currentQIndex
            );
            setIsSpeaking(true);
            speakQuestion(speech, {
              genderPreference: currentVoicePref,
              rate: 1.1,
              onStart: () => setIsSpeaking(true),
              onEnd: () => setIsSpeaking(false),
              onError: () => setIsSpeaking(false),
            });
          }
        }
      } else {
        playWinnerFanfare();
        playCorrectAnswerSound();
        triggerFullScreenFireworks(3200);
        setResultBanner({
          isCorrect: true,
          title: `✨ ĐÁP ÁN CHÍNH XÁC: PHƯƠNG ÁN ${correctLetter}`,
          subtitle: correctText,
        });

        if (autoSpeakQuestion) {
          const speech = `Và đáp án chính xác cho câu hỏi này là phương án ${correctLetter}: ${correctText}!`;
          setIsSpeaking(true);
          speakQuestion(speech, {
            genderPreference: currentVoicePref,
            rate: 1.12,
            onStart: () => setIsSpeaking(true),
            onEnd: () => setIsSpeaking(false),
            onError: () => setIsSpeaking(false),
          });
        }
      }
    }, 2200);

    lockingTimersRef.current = { interval, timeout, stopTension };
  }, [
    autoSpeakQuestion,
    currentQIndex,
    currentVoicePref,
    isLocking,
    questions,
    screenState,
    selectedAnswer,
    selectedResult.className,
    selectedResult.displayText,
    stopCountdown,
    typedAnswer,
  ]);

  const jumpToQuestion = useCallback(
    (targetIdx: number) => {
      if (targetIdx < 0 || targetIdx >= questions.length) return;
      clearLockingTimers();
      stopSpeaking();
      stopFireworks();
      stopCountdown();
      setIsSpeaking(false);
      setIsLocking(false);
      setSelectedAnswer(null);
      setResultBanner(null);
      setCurrentQIndex(targetIdx);
      setScreenState('IDLE');
      setShowNavPopover(false);
    },
    [clearLockingTimers, questions.length, stopCountdown]
  );

  const openSummaryScreen = useCallback(() => {
    clearLockingTimers();
    stopSpeaking();
    stopCountdown();
    setIsSpeaking(false);
    setScreenState('SUMMARY');
    playWinnerFanfare();
    triggerFullScreenFireworks(4500);
  }, [clearLockingTimers, stopCountdown]);

  const handleRestartSession = useCallback(() => {
    clearLockingTimers();
    stopSpeaking();
    stopFireworks();
    stopCountdown();
    setRoundRecords([]);
    setCalledPlayerKeys([]);
    setCalledPlayerLabels([]);
    setCurrentQIndex(0);
    setSelectedAnswer(null);
    setResultBanner(null);
    setScreenState('IDLE');
  }, [clearLockingTimers, stopCountdown]);

  // Stop speech/fireworks when leaving question/summary screens
  useEffect(() => {
    if (screenState !== 'SHOW_QUESTION' && screenState !== 'SHOW_ANSWER' && screenState !== 'SUMMARY' && screenState !== 'INTRO') {
      stopSpeaking();
      stopFireworks();
      setIsSpeaking(false);
    }
  }, [screenState]);

  const toggleMute = useCallback(() => {
    const next = !isMuted;
    setIsMutedState(next);
    setSoundMuted(next);
  }, [isMuted]);

  // Comprehensive Keyboard Shortcuts & Slide Clicker Support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key;
      const lower = key.toLowerCase();

      if (key === '?' || (key === '/' && e.shiftKey)) {
        e.preventDefault();
        setShowShortcutsHelp((v) => !v);
        return;
      }

      if (key === 'Escape') {
        if (showShortcutsHelp) {
          setShowShortcutsHelp(false);
          return;
        }
        if (showNavPopover) {
          setShowNavPopover(false);
          return;
        }
        if (showCalledPopover) {
          setShowCalledPopover(false);
          return;
        }
      }

      if (lower === 'f') {
        e.preventDefault();
        toggleFullScreen();
        return;
      }

      if (lower === 'm') {
        e.preventDefault();
        toggleMute();
        return;
      }

      if (lower === 'p') {
        e.preventDefault();
        triggerFullScreenFireworks(3500);
        playWinnerFanfare();
        return;
      }

      if (lower === 'b') {
        e.preventDefault();
        triggerAttentionWave();
        playQuestionEnter();
        return;
      }

      if (lower === 's' && (screenState === 'SHOW_QUESTION' || screenState === 'SHOW_ANSWER')) {
        e.preventDefault();
        triggerSpeak();
        return;
      }

      if (lower === 't' && screenState === 'SHOW_QUESTION') {
        e.preventDefault();
        if (countdownTotal > 0) {
          setCountdownRunning((r) => !r);
        } else {
          startCountdown(15);
        }
        return;
      }

      if ((key === '+' || key === '=') && screenState === 'SHOW_QUESTION') {
        e.preventDefault();
        addCountdownTime(10);
        return;
      }

      if (key === 'ArrowRight' || key === 'PageDown') {
        if (screenState === 'SHOW_ANSWER' || screenState === 'IDLE') {
          e.preventDefault();
          if (currentQIndex < questions.length - 1) {
            jumpToQuestion(currentQIndex + 1);
          } else if (screenState === 'SHOW_ANSWER') {
            openSummaryScreen();
          }
        }
        return;
      }

      if (key === 'ArrowLeft' || key === 'PageUp') {
        if (screenState === 'SHOW_ANSWER' || screenState === 'IDLE') {
          e.preventDefault();
          if (currentQIndex > 0) {
            jumpToQuestion(currentQIndex - 1);
          }
        }
        return;
      }

      // Launch minigames 1-6 from IDLE, or skip with 0
      if (screenState === 'IDLE') {
        const gameMap: Record<string, MinigameType> = {
          '1': 'WHEEL',
          '2': 'VTS_BALLS',
          '3': 'SLOT',
          '4': 'ROCKET',
          '5': 'CHEST',
          '6': 'FLYING_AVATARS',
          '7': 'CHRISTMAS_TREE',
          '8': 'RUBIK',
          '9': 'LUCKY_MONEY',
        };
        if (gameMap[key]) {
          e.preventDefault();
          startMinigame(gameMap[key]);
          return;
        }
        if (key === '0') {
          e.preventDefault();
          pickRandomPlayer();
          setScreenState('ANNOUNCE_PLAYER');
          return;
        }
      }

      // Select option A-D / 1-4 during SHOW_QUESTION
      if (screenState === 'SHOW_QUESTION' && !isLocking) {
        const optMap: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3,
        };
        if (optMap[lower] !== undefined) {
          e.preventDefault();
          handleSelectOption(optMap[lower]);
          return;
        }
      }

      // Primary advance on Enter / Space (ideal for Slide Clickers!)
      if (key === 'Enter' || key === ' ') {
        if (screenState === 'INTRO') {
          e.preventDefault();
          stopSpeaking();
          setScreenState('IDLE');
        } else if (screenState === 'ANNOUNCE_PLAYER') {
          e.preventDefault();
          proceedToQuestion();
        } else if (screenState === 'SHOW_QUESTION' && !isLocking) {
          e.preventDefault();
          handleRevealAnswer();
        } else if (screenState === 'SHOW_ANSWER') {
          e.preventDefault();
          if (currentQIndex < questions.length - 1) {
            jumpToQuestion(currentQIndex + 1);
          } else {
            openSummaryScreen();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    addCountdownTime,
    countdownTotal,
    currentQIndex,
    handleRevealAnswer,
    handleSelectOption,
    isLocking,
    jumpToQuestion,
    openSummaryScreen,
    pickRandomPlayer,
    proceedToQuestion,
    questions.length,
    screenState,
    showCalledPopover,
    showNavPopover,
    showShortcutsHelp,
    startCountdown,
    startMinigame,
    toggleFullScreen,
    toggleMute,
    triggerAttentionWave,
    triggerSpeak,
  ]);

  const currentQ = questions[currentQIndex];
  const isLastQuestion = currentQIndex >= questions.length - 1;
  const activeGradesSummary = formatBannerGradesSummary(school);

  const minigameCards: Array<{
    type: MinigameType;
    shortcut: string;
    icon: string;
    title: string;
    desc: string;
    gradient: string;
    shadow: string;
    isNew?: boolean;
  }> = [
    {
      type: 'WHEEL',
      shortcut: '1',
      icon: '🎡',
      title: 'Vòng Quay Kỳ Diệu',
      desc: 'Quay số hồi hộp như Chiếc Nón Kỳ Diệu',
      gradient: 'from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600',
      shadow: 'shadow-orange-400/40',
    },
    {
      type: 'VTS_BALLS',
      shortcut: '2',
      icon: '🔮',
      title: 'Quả Cầu May Mắn',
      desc: 'Các quả cầu phát sáng chuyển động & mở kết quả',
      gradient: 'from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700',
      shadow: 'shadow-blue-400/40',
    },
    {
      type: 'SLOT',
      shortcut: '3',
      icon: '🎰',
      title: 'Máy Cuộn Số 777',
      desc: '3 trục Khối · Lớp · STT cuộn tốc độ cao',
      gradient: 'from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700',
      shadow: 'shadow-purple-400/40',
    },
    {
      type: 'ROCKET',
      shortcut: '4',
      icon: '🚀',
      title: 'Tên Lửa Khám Phá',
      desc: `Tàu vũ trụ quét qua ${activeGradesSummary}`,
      gradient: 'from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700',
      shadow: 'shadow-red-400/40',
    },
    {
      type: 'CHEST',
      shortcut: '5',
      icon: '🎁',
      title: 'Rương Báu Tri Thức',
      desc: 'Chọn rương phát sáng mở ra người may mắn',
      gradient: 'from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700',
      shadow: 'shadow-emerald-400/40',
    },
    {
      type: 'FLYING_AVATARS',
      shortcut: '6',
      icon: '🛸',
      title: 'Avatar Bay Lượn',
      desc: 'Avatar bay ngẫu nhiên kèm âm thanh vui nhộn',
      gradient: 'from-indigo-500 via-sky-600 to-cyan-500 hover:from-indigo-600 hover:via-sky-700 hover:to-cyan-600',
      shadow: 'shadow-sky-400/40',
    },
    {
      type: 'CHRISTMAS_TREE',
      shortcut: '7',
      icon: '🎄',
      title: 'Cây Thông Noel 3D',
      desc: 'Tên học sinh xoắn ốc phát sáng quanh cây thông',
      gradient: 'from-emerald-600 via-teal-600 to-amber-500 hover:from-emerald-700 hover:to-amber-600',
      shadow: 'shadow-emerald-400/40',
      isNew: true,
    },
    {
      type: 'RUBIK',
      shortcut: '8',
      icon: '🧊',
      title: 'Khối Rubik 3D',
      desc: 'Xoay Rubik 3D chọn đúng Ô Sáng May Mắn',
      gradient: 'from-sky-500 via-indigo-600 to-fuchsia-600 hover:from-sky-600 hover:to-fuchsia-700',
      shadow: 'shadow-indigo-400/40',
      isNew: true,
    },
    {
      type: 'LUCKY_MONEY',
      shortcut: '9',
      icon: '🧧',
      title: 'Lì Xì Tết Vui Nhộn',
      desc: 'Nhân vật chạy nhảy đón bao lì xì vàng may mắn',
      gradient: 'from-red-600 via-rose-600 to-amber-500 hover:from-red-700 hover:to-amber-600',
      shadow: 'shadow-rose-400/45',
      isNew: true,
    },
  ];

  // Danh sách tên ứng viên cho các minigame 3D mới
  const candidateLabels =
    selectionMode !== 'class_stt' && customStudents.length > 0
      ? customStudents.map((st) => st.name)
      : (() => {
          const cls = getAvailableClassNames();
          const out: string[] = [];
          const count = Math.min(24, Math.max(12, classConfig.maxSTT || 20));
          for (let i = 1; i <= count; i++) {
            const c = cls[(i - 1) % Math.max(1, cls.length)] || selectedResult.className || 'Lớp';
            out.push(`${c} · STT ${String(i).padStart(2, '0')}`);
          }
          return out;
        })();

  const enableSpring = motionLevel !== 'off';

  const handleExportSummaryReport = () => {
    const correctCount = roundRecords.filter((r) => r.isCorrect).length;
    const totalPlayed = roundRecords.length;
    const lines = [
      `BÁO CÁO TỔNG KẾT SINH HOẠT CHUYÊN ĐỀ`,
      `Đơn vị: ${school.fullName}`,
      `Chuyên đề: ${sessionTitle || 'Sinh hoạt chuyên đề tương tác'}`,
      `Ngày: ${new Date().toLocaleString('vi-VN')}`,
      `Kết quả chung: ${correctCount}/${totalPlayed} câu trả lời chính xác (Tổng bộ đề: ${questions.length} câu)`,
      `--------------------------------------------------`,
      ...roundRecords.map((r) => {
        const status =
          r.selectedOption === null
            ? 'Công bố trực tiếp'
            : r.isCorrect
            ? 'CHÍNH XÁC'
            : 'CHƯA ĐÚNG';
        return `Câu ${r.questionIndex + 1} | ${r.playerDisplay} | ${status}`;
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${school.shortCode}_TongKet_SinhHoat_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const correctSummaryCount = roundRecords.filter((r) => r.isCorrect).length;
  const accuracyPct =
    roundRecords.length > 0 ? Math.round((correctSummaryCount / roundRecords.length) * 100) : 0;

  return (
    <div
      className={`h-dvh overflow-hidden flex flex-col justify-between relative font-sans select-none transition-colors duration-300 ${appTheme.stageCanvas}`}
    >
      {/* Compact Top Navigation & Stage Control Bar */}
      <header
        className={`z-40 px-3 sm:px-5 py-2 flex items-center justify-between gap-2 flex-wrap shrink-0 ${appTheme.stageHeader}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              clearLockingTimers();
              stopSpeaking();
              stopFireworks();
              stopCountdown();
              onBack();
            }}
            className={`px-3 py-1.5 rounded-2xl shadow-2xs transition flex items-center gap-1.5 border text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
              appTheme.isDark
                ? 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">Cấu hình</span>
          </button>

          <SchoolBanner compact={true} />
        </div>

        {/* Center / Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
          {/* Student Attention Effects */}
          <div
            className={`flex items-center gap-1 p-1 rounded-2xl border ${
              appTheme.isDark ? 'bg-white/8 border-white/15' : 'bg-slate-100/90 border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                triggerAttentionWave();
                playQuestionEnter();
              }}
              className={`px-2 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap ${
                appTheme.isDark
                  ? 'hover:bg-amber-400/25 text-amber-200'
                  : 'hover:bg-white text-amber-800 hover:shadow-xs'
              }`}
              title="Phát chuông & vòng sáng tập trung (phím B)"
            >
              <Bell size={14} />
              <span className="hidden xl:inline">Tập trung</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerStarBurst();
                playCorrectAnswerSound();
              }}
              className={`px-2 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap ${
                appTheme.isDark
                  ? 'hover:bg-cyan-400/25 text-cyan-200'
                  : 'hover:bg-white text-indigo-700 hover:shadow-xs'
              }`}
              title="Thả mưa sao lấp lánh cổ vũ"
            >
              <Sparkles size={14} />
              <span className="hidden xl:inline">Mưa sao</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerFullScreenFireworks(3500);
                playWinnerFanfare();
              }}
              className={`px-2 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap ${
                appTheme.isDark
                  ? 'hover:bg-rose-400/25 text-rose-200'
                  : 'hover:bg-white text-rose-700 hover:shadow-xs'
              }`}
              title="Bắn pháo hoa chúc mừng (phím P)"
            >
              <span>🎆</span>
              <span className="hidden xl:inline">Pháo hoa</span>
            </button>
          </div>

          {/* No-Repeat Called Students History Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowCalledPopover((v) => !v);
                setShowNavPopover(false);
              }}
              className={`px-2.5 py-1.5 rounded-2xl transition flex items-center gap-1.5 border text-xs font-bold cursor-pointer whitespace-nowrap ${
                avoidRepeat
                  ? appTheme.isDark
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35 hover:bg-emerald-500/30'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : appTheme.isDark
                  ? 'bg-white/10 text-slate-300 border-white/20'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
              title="Quản lý danh sách học sinh đã gọi & bật/tắt chống gọi trùng"
            >
              <UserCheck size={15} />
              <span className="hidden lg:inline">Đã gọi: {calledPlayerLabels.length}</span>
            </button>

            {showCalledPopover && (
              <div
                className={`absolute right-0 mt-2 w-72 rounded-2xl p-3.5 z-50 border shadow-2xl ${
                  appTheme.isDark
                    ? 'bg-[#0f1c38]/98 border-slate-600 text-slate-100'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black uppercase tracking-wider">Chống gọi trùng</span>
                  <button
                    type="button"
                    onClick={() => setShowCalledPopover(false)}
                    className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
                    aria-label="Đóng"
                  >
                    <X size={14} />
                  </button>
                </div>
                <label className="flex items-center justify-between gap-2 text-xs font-bold mb-2.5 cursor-pointer">
                  <span>Không gọi lại học sinh đã lên</span>
                  <input
                    type="checkbox"
                    checked={avoidRepeat}
                    onChange={(e) => setAvoidRepeat(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
                <div className="max-h-40 overflow-y-auto space-y-1 text-xs custom-scrollbar mb-2.5">
                  {calledPlayerLabels.length === 0 ? (
                    <p className={`italic ${appTheme.textSecondary}`}>Chưa có học sinh nào được gọi.</p>
                  ) : (
                    calledPlayerLabels.map((lbl, idx) => (
                      <div
                        key={idx}
                        className={`px-2 py-1 rounded-lg font-medium ${
                          appTheme.isDark ? 'bg-white/10' : 'bg-slate-100'
                        }`}
                      >
                        {idx + 1}. {lbl}
                      </div>
                    ))
                  )}
                </div>
                {calledPlayerLabels.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCalledPlayerKeys([]);
                      setCalledPlayerLabels([]);
                    }}
                    className="w-full py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCcw size={13} /> Làm mới danh sách đã gọi
                  </button>
                )}
              </div>
            )}
          </div>

          <AppearanceToolbar variant="popover" />

          {/* AI Voice Toggle */}
          <button
            type="button"
            onClick={() => {
              const next = !autoSpeakQuestion;
              setAutoSpeakQuestion(next);
              if (typeof window !== 'undefined') {
                localStorage.setItem('vts_auto_speak_ai', next ? 'true' : 'false');
              }
              if (!next) {
                stopSpeaking();
                setIsSpeaking(false);
              }
            }}
            className={`px-2.5 py-1.5 rounded-2xl transition flex items-center gap-1.5 border text-xs font-bold shadow-2xs cursor-pointer whitespace-nowrap ${
              autoSpeakQuestion
                ? 'bg-purple-600 text-white border-purple-500 hover:bg-purple-700'
                : appTheme.isDark
                ? 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/20'
                : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
            }`}
            title="Bật/tắt tự động đọc câu hỏi bằng giọng MC AI"
          >
            {autoSpeakQuestion ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span className="hidden md:inline">{autoSpeakQuestion ? 'MC AI: BẬT' : 'MC AI: TẮT'}</span>
          </button>

          {/* Keyboard Shortcuts Button */}
          <button
            type="button"
            onClick={() => setShowShortcutsHelp((v) => !v)}
            className={`px-2.5 py-1.5 rounded-2xl transition flex items-center gap-1 border text-xs font-bold cursor-pointer whitespace-nowrap ${
              appTheme.isDark
                ? 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
            title="Xem danh sách phím tắt & điều khiển bút trình chiếu (phím ?)"
          >
            <Keyboard size={15} />
            <span className="hidden 2xl:inline">Phím tắt</span>
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullScreen}
            className={`px-2.5 py-1.5 rounded-2xl transition flex items-center gap-1 border text-xs font-bold shadow-2xs cursor-pointer whitespace-nowrap ${
              isFullScreen
                ? 'bg-amber-500 text-slate-950 border-amber-400 hover:bg-amber-400'
                : appTheme.isDark
                ? 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                : 'bg-white text-slate-800 border-slate-200 hover:bg-sky-50 hover:text-sky-800'
            }`}
            title={isFullScreen ? 'Thu nhỏ màn hình (phím F)' : 'Hiển thị toàn màn hình (phím F)'}
          >
            {isFullScreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span className="hidden xl:inline">{isFullScreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
          </button>

          {/* Clickable Question Counter & Quick Jump Navigator */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNavPopover((v) => !v);
                setShowCalledPopover(false);
              }}
              className={`px-3 py-1.5 rounded-2xl bg-gradient-to-r ${appTheme.counterBadge} font-black text-xs sm:text-sm tracking-wider shadow-sm uppercase tabular-nums whitespace-nowrap flex items-center gap-1.5 cursor-pointer hover:brightness-110 transition`}
              title="Bấm để nhảy nhanh tới bất kỳ câu hỏi nào hoặc mở Tổng kết"
            >
              <ListChecks size={15} />
              <span>
                Câu {currentQIndex + 1} / {questions.length}
              </span>
            </button>

            {showNavPopover && (
              <div
                className={`absolute right-0 mt-2 w-80 rounded-2xl p-3.5 z-50 border shadow-2xl ${
                  appTheme.isDark
                    ? 'bg-[#0f1c38]/98 border-slate-600 text-slate-100'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-black uppercase tracking-wider">Chuyển nhanh câu hỏi</span>
                  <button
                    type="button"
                    onClick={() => setShowNavPopover(false)}
                    className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
                    aria-label="Đóng"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="max-h-60 overflow-y-auto space-y-1.5 custom-scrollbar mb-2.5">
                  {questions.map((q, idx) => {
                    const rec = roundRecords.find((r) => r.questionIndex === idx);
                    const isCurr = idx === currentQIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => jumpToQuestion(idx)}
                        className={`w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                          isCurr
                            ? 'bg-sky-600 text-white'
                            : appTheme.isDark
                            ? 'bg-white/5 hover:bg-white/15 text-slate-200'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-800'
                        }`}
                      >
                        <span className="truncate">
                          Câu {idx + 1}: {q.question}
                        </span>
                        {rec && (
                          <span
                            className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-md font-black ${
                              rec.isCorrect
                                ? 'bg-emerald-500 text-white'
                                : 'bg-rose-500 text-white'
                            }`}
                          >
                            {rec.isCorrect ? '✓' : '✗'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowNavPopover(false);
                    openSummaryScreen();
                  }}
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trophy size={14} /> Xem Tổng Kết Buổi Sinh Hoạt
                </button>
              </div>
            )}
          </div>

          {/* Audio Mute/Unmute */}
          <button
            type="button"
            onClick={toggleMute}
            className={`p-2 rounded-2xl transition border cursor-pointer ${
              isMuted
                ? 'bg-rose-500/20 text-rose-500 border-rose-400/50'
                : appTheme.isDark
                ? 'bg-white/10 text-emerald-300 border-white/20 hover:bg-white/20'
                : 'bg-white text-emerald-600 border-slate-200 hover:bg-slate-50'
            }`}
            title={isMuted ? 'Bật hiệu ứng âm thanh (phím M)' : 'Tắt hiệu ứng âm thanh (phím M)'}
          >
            {isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
        </div>
      </header>

      {/* Main Presentation Stage — Viewport-fitted 16:9 friendly */}
      <main className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center px-3 sm:px-5 py-2.5 sm:py-4 relative z-10 w-full max-w-[1680px] mx-auto custom-scrollbar">
        <AnimatePresence mode="wait">
          {/* STATE 0: INTRO / OPENING WELCOME SLIDE */}
          {screenState === 'INTRO' && (
            <motion.div
              key="intro"
              initial={enableSpring ? { opacity: 0, scale: 0.94, y: 18 } : false}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={enableSpring ? { opacity: 0, y: -24 } : undefined}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className={`text-center p-6 sm:p-10 rounded-[2.5rem] max-w-4xl w-full relative overflow-hidden ${appTheme.stageIdleCard}`}
            >
              <div className="flex flex-col items-center">
                <SchoolLogo school={school} size="banner" showRibbon={true} />

                <div
                  className={`mt-4 inline-flex items-center gap-2 px-4 py-1 rounded-full font-extrabold text-xs sm:text-sm uppercase tracking-wider border ${
                    appTheme.isDark
                      ? 'bg-white/10 text-amber-200 border-white/20'
                      : `${schoolTheme.badgeBg} ${schoolTheme.badgeText} ${schoolTheme.badgeBorder}`
                  }`}
                >
                  <span>🏫</span> {school.fullName}
                </div>

                <h1
                  className={`mt-3 text-[clamp(1.75rem,1.2rem+2.2vw,3.25rem)] font-black leading-tight text-transparent bg-clip-text bg-gradient-to-r ${appTheme.headingGradient} [text-wrap:balance]`}
                >
                  {sessionTitle || 'Sinh Hoạt Chuyên Đề Tương Tác'}
                </h1>

                <p className={`mt-3 text-sm sm:text-lg max-w-2xl font-semibold leading-relaxed ${appTheme.textSecondary}`}>
                  “{school.welcomeMessage}”
                </p>

                <div className="mt-5 flex items-center justify-center flex-wrap gap-2.5 text-xs sm:text-sm font-bold">
                  <span
                    className={`px-3.5 py-1.5 rounded-xl border ${
                      appTheme.isDark
                        ? 'bg-white/10 border-white/15 text-amber-200'
                        : 'bg-sky-50 border-sky-200 text-sky-900'
                    }`}
                  >
                    📚 {questions.length} câu hỏi tương tác
                  </span>
                  <span
                    className={`px-3.5 py-1.5 rounded-xl border ${
                      appTheme.isDark
                        ? 'bg-white/10 border-white/15 text-cyan-200'
                        : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                    }`}
                  >
                    🎓 {activeGradesSummary}
                  </span>
                  <span
                    className={`px-3.5 py-1.5 rounded-xl border ${
                      appTheme.isDark
                        ? 'bg-white/10 border-white/15 text-emerald-200'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    🎮 9 Minigame chọn học sinh
                  </span>
                </div>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeaking) {
                        stopSpeaking();
                        setIsSpeaking(false);
                        return;
                      }
                      setIsSpeaking(true);
                      speakQuestion(
                        `${school.welcomeMessage} Chào mừng quý thầy cô và các bạn đến với chuyên đề ${sessionTitle || 'hôm nay'}!`,
                        {
                          genderPreference: currentVoicePref,
                          rate: 1.08,
                          onStart: () => setIsSpeaking(true),
                          onEnd: () => setIsSpeaking(false),
                          onError: () => setIsSpeaking(false),
                        }
                      );
                    }}
                    className={`px-5 py-3.5 rounded-2xl font-bold text-sm sm:text-base border transition flex items-center gap-2 cursor-pointer ${
                      isSpeaking
                        ? 'bg-rose-600 text-white border-rose-400 animate-pulse'
                        : appTheme.isDark
                        ? 'bg-white/10 hover:bg-white/20 text-white border-white/25'
                        : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300 shadow-xs'
                    }`}
                  >
                    {isSpeaking ? <Square size={16} fill="currentColor" /> : <Volume2 size={18} />}
                    <span>{isSpeaking ? 'Dừng lời chào' : 'Đọc lời chào khai mạc'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      setIsSpeaking(false);
                      playQuestionEnter();
                      setScreenState('IDLE');
                    }}
                    className={`vts-cta-shimmer px-8 sm:px-10 py-3.5 rounded-2xl bg-gradient-to-r ${appTheme.primaryCta} text-white font-black text-base sm:text-xl shadow-xl transition transform hover:scale-103 active:scale-97 flex items-center gap-2.5 cursor-pointer`}
                  >
                    <Play fill="currentColor" size={22} />
                    <span>BẮT ĐẦU CÂU HỎI SỐ 1</span>
                  </button>
                </div>

                <p className={`mt-4 text-xs font-medium ${appTheme.textSecondary}`}>
                  Mẹo sân khấu: Nhấn <kbd className="px-1.5 py-0.5 rounded bg-black/15 font-mono">Space</kbd> hoặc{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-black/15 font-mono">Enter</kbd> để chuyển bước bằng bàn phím / bút trình chiếu
                </p>
              </div>
            </motion.div>
          )}

          {/* STATE 1: IDLE - GAME SELECTION SCREEN */}
          {screenState === 'IDLE' && (
            <motion.div
              key="idle"
              initial={enableSpring ? { opacity: 0, scale: 0.94, y: 16 } : false}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={enableSpring ? { opacity: 0, y: -24 } : undefined}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`text-center p-5 sm:p-7 rounded-[2.25rem] max-w-6xl w-full ${appTheme.stageIdleCard}`}
            >
              <div className="flex items-center justify-center gap-2 flex-wrap mb-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-2xl font-extrabold text-xs sm:text-sm uppercase tracking-wider border ${
                    appTheme.isDark
                      ? 'bg-white/10 text-amber-200 border-white/20'
                      : `${schoolTheme.badgeBg} ${schoolTheme.badgeText} ${schoolTheme.badgeBorder}`
                  }`}
                >
                  <span>🏫</span> {school.fullName}
                </span>
                {sessionTitle && (
                  <span
                    className={`px-3 py-1 rounded-2xl text-xs font-bold border ${
                      appTheme.isDark
                        ? 'bg-white/8 text-slate-200 border-white/15'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {sessionTitle}
                  </span>
                )}
              </div>

              <h2
                className={`text-[clamp(1.75rem,1.2rem+2vw,3rem)] font-black mb-1.5 text-transparent bg-clip-text bg-gradient-to-r ${appTheme.headingGradient} [text-wrap:balance]`}
              >
                Câu Hỏi Số {currentQIndex + 1} / {questions.length}
              </h2>
              <p className={`text-sm sm:text-base mb-5 font-semibold ${appTheme.textSecondary}`}>
                Chọn một trong 9 trò chơi (hoặc nhấn phím 1–9) để tìm học sinh may mắn trả lời:
              </p>

              {/* 9 Minigames Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-5">
                {minigameCards.map((game, idx) => (
                  <motion.button
                    key={game.type}
                    type="button"
                    initial={enableSpring ? { opacity: 0, y: 16, scale: 0.96 } : false}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      delay: enableSpring ? idx * 0.045 : 0,
                      type: 'spring',
                      stiffness: 260,
                      damping: 20,
                    }}
                    whileHover={enableSpring ? { scale: 1.03, y: -3 } : undefined}
                    whileTap={enableSpring ? { scale: 0.97 } : undefined}
                    onClick={() => startMinigame(game.type)}
                    className={`p-3 sm:p-3.5 rounded-2xl bg-gradient-to-br ${game.gradient} text-white font-extrabold text-left shadow-lg ${game.shadow} flex flex-col justify-between min-h-[92px] sm:min-h-[100px] cursor-pointer relative overflow-hidden ${
                      game.isNew ? 'border-2 border-yellow-300/60' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="text-2xl sm:text-3xl drop-shadow-sm">{game.icon}</div>
                      <div className="flex items-center gap-1.5">
                        {game.isNew && (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-300 text-amber-950 text-[11px] font-black uppercase shadow-xs">
                            Sôi động
                          </span>
                        )}
                        <kbd className="w-6 h-6 rounded-lg bg-black/20 text-white/95 text-xs font-mono font-bold flex items-center justify-center">
                          {game.shortcut}
                        </kbd>
                      </div>
                    </div>
                    <div className="mt-2">
                      <div className="text-base sm:text-lg font-black leading-tight">{game.title}</div>
                      <div className="text-xs sm:text-sm text-white/90 font-medium mt-0.5 leading-snug">
                        {game.desc}
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>

              {/* Direct Jump & Skip Controls */}
              <div className={`pt-3.5 border-t flex flex-wrap items-center justify-center gap-4 ${appTheme.borderSubtle}`}>
                <button
                  type="button"
                  onClick={() => {
                    pickRandomPlayer();
                    setScreenState('ANNOUNCE_PLAYER');
                  }}
                  className={`text-sm font-bold underline flex items-center gap-1.5 transition cursor-pointer ${appTheme.textSecondary} hover:opacity-100`}
                >
                  <Sparkles size={15} /> Bỏ qua minigame và chọn ngẫu nhiên ngay (Phím 0)
                </button>
                <button
                  type="button"
                  onClick={() => proceedToQuestion()}
                  className={`text-sm font-bold px-3 py-1 rounded-xl border transition cursor-pointer ${
                    appTheme.isDark
                      ? 'bg-white/10 border-white/20 text-amber-200 hover:bg-white/20'
                      : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Mở thẳng câu hỏi không bốc thăm →
                </button>
              </div>
            </motion.div>
          )}

          {/* STATE 2: ACTIVE MINIGAME PLAYING */}
          {screenState === 'MINIGAME' && (
            <motion.div
              key="minigame"
              initial={enableSpring ? { opacity: 0, scale: 0.92 } : false}
              animate={{ opacity: 1, scale: 1 }}
              exit={enableSpring ? { opacity: 0, scale: 0.95 } : undefined}
              className="w-full flex justify-center"
            >
              {activeGame === 'WHEEL' && (
                <WheelOfFortune
                  candidateList={getAvailableClassNames()}
                  targetClass={selectedResult.className}
                  targetDisplayText={selectedResult.displayText}
                  targetStudentName={selectedResult.studentName}
                  targetSTT={selectedResult.stt}
                  targetName={selectedResult.displayText}
                  onComplete={handleMinigameEnd}
                />
              )}
              {activeGame === 'VTS_BALLS' && (
                <LuckyBalls targetName={selectedResult.displayText} onComplete={handleMinigameEnd} />
              )}
              {activeGame === 'SLOT' && (
                <SlotMachine
                  candidateClasses={getAvailableClassNames()}
                  targetClass={selectedResult.className}
                  targetSTTorName={
                    selectedResult.studentName ||
                    (selectedResult.stt !== undefined
                      ? `STT ${selectedResult.stt < 10 ? '0' + selectedResult.stt : selectedResult.stt}`
                      : 'Học sinh may mắn')
                  }
                  onComplete={handleMinigameEnd}
                />
              )}
              {activeGame === 'ROCKET' && (
                <RocketRace
                  targetClass={selectedResult.className}
                  targetSTTorName={
                    selectedResult.studentName ||
                    (selectedResult.stt !== undefined
                      ? `STT ${selectedResult.stt < 10 ? '0' + selectedResult.stt : selectedResult.stt}`
                      : 'Học sinh may mắn')
                  }
                  onComplete={handleMinigameEnd}
                />
              )}
              {activeGame === 'CHEST' && (
                <MysteryChest
                  targetClass={selectedResult.className}
                  targetSTTorName={
                    selectedResult.studentName ||
                    (selectedResult.stt !== undefined
                      ? `STT ${selectedResult.stt < 10 ? '0' + selectedResult.stt : selectedResult.stt}`
                      : 'Học sinh may mắn')
                  }
                  onComplete={handleMinigameEnd}
                />
              )}
              {activeGame === 'FLYING_AVATARS' && (
                <FlyingAvatars
                  targetName={selectedResult.displayText}
                  onComplete={handleMinigameEnd}
                />
              )}
              {activeGame === 'CHRISTMAS_TREE' && (
                <ChristmasTree
                  candidates={candidateLabels}
                  targetClass={selectedResult.className}
                  targetDisplayText={selectedResult.displayText}
                  onComplete={handleMinigameEnd}
                />
              )}
              {activeGame === 'RUBIK' && (
                <RubikCube
                  candidates={candidateLabels}
                  targetDisplayText={selectedResult.displayText}
                  onComplete={handleMinigameEnd}
                />
              )}
              {activeGame === 'LUCKY_MONEY' && (
                <LuckyMoney
                  candidates={candidateLabels}
                  targetDisplayText={selectedResult.displayText}
                  onComplete={handleMinigameEnd}
                />
              )}
            </motion.div>
          )}

          {/* STATE 3: ANNOUNCE WINNER PLAYER BANNER */}
          {screenState === 'ANNOUNCE_PLAYER' && (
            <motion.div
              key="announce"
              initial={enableSpring ? { opacity: 0, scale: 0.78 } : false}
              animate={{ opacity: 1, scale: 1 }}
              exit={enableSpring ? { opacity: 0, scale: 0.85 } : undefined}
              transition={{ type: 'spring', stiffness: 220, damping: 18 }}
              className="relative text-center bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600 p-7 sm:p-11 rounded-[2.75rem] shadow-[0_0_80px_rgba(249,115,22,0.45)] text-white max-w-4xl w-full border-4 border-amber-200 overflow-hidden"
            >
              <div className="vts-animate-float-slow absolute -top-20 -right-20 w-72 h-72 rounded-full bg-yellow-300/25 blur-3xl pointer-events-none" />
              <div className="vts-animate-float-reverse absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-rose-300/25 blur-3xl pointer-events-none" />

              <div className="relative z-10">
                <motion.div
                  initial={enableSpring ? { rotate: -22, scale: 0.5 } : false}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ type: 'spring', damping: 9 }}
                  className="w-24 h-24 sm:w-28 sm:h-28 mx-auto bg-white/20 backdrop-blur-lg rounded-full flex items-center justify-center text-5xl sm:text-6xl mb-4 shadow-inner border-2 border-white/35"
                >
                  🎯
                </motion.div>

                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl bg-white/20 text-white font-black text-xs sm:text-sm uppercase tracking-widest mb-3 border border-white/30">
                  NGƯỜI CHƠI MAY MẮN ĐÃ XUẤT HIỆN
                </div>

                <h2 className="text-[clamp(1.75rem,1.2rem+2.5vw,3.5rem)] font-black mb-4 tracking-tight drop-shadow-md [text-wrap:balance]">
                  {selectedResult.displayText}
                </h2>

                <p className="text-amber-50 text-base sm:text-xl mb-7 font-semibold">
                  Xin mời bạn đứng lên chuẩn bị trả lời câu hỏi số {currentQIndex + 1}!
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setScreenState('IDLE')}
                    className="px-5 py-3.5 bg-white/15 hover:bg-white/25 text-white rounded-2xl font-bold text-sm sm:text-base border border-white/30 transition cursor-pointer"
                  >
                    Bốc thăm lại
                  </button>
                  <button
                    type="button"
                    onClick={proceedToQuestion}
                    className="vts-cta-shimmer px-9 sm:px-12 py-4 bg-white text-orange-600 hover:bg-amber-50 rounded-3xl font-black text-lg sm:text-2xl shadow-xl transition transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3 cursor-pointer"
                  >
                    HIỂN THỊ CÂU HỎI <Play fill="currentColor" size={24} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* STATE 4 & 5: SHOW QUESTION & SHOW ANSWER — Fluid 16:9 Viewport-Fit */}
          {(screenState === 'SHOW_QUESTION' || screenState === 'SHOW_ANSWER') && currentQ && (
            <motion.div
              key={`question_view_${currentQIndex}`}
              initial={enableSpring ? { opacity: 0, y: 18 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={enableSpring ? { opacity: 0, y: -16 } : undefined}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="w-full flex flex-col gap-3 sm:gap-4"
            >
              {/* Question Banner */}
              <div
                className={`relative rounded-[2rem] p-4 sm:p-6 lg:p-7 flex flex-col justify-center ${appTheme.questionCard}`}
              >
                {/* Top Meta Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-3 py-1 rounded-xl text-xs sm:text-sm font-black uppercase tracking-wide border ${
                        appTheme.isDark
                          ? 'bg-white/10 text-amber-200 border-white/20'
                          : `${schoolTheme.badgeBg} ${schoolTheme.badgeText} ${schoolTheme.badgeBorder}`
                      }`}
                    >
                      🏫 {school.fullName}
                    </span>
                    <span
                      className={`px-3 py-1 rounded-xl text-xs sm:text-sm font-black border ${
                        appTheme.isDark
                          ? 'bg-cyan-400/15 text-cyan-200 border-cyan-400/35'
                          : 'bg-indigo-100 text-indigo-900 border-indigo-200'
                      }`}
                    >
                      🎯 {selectedResult.displayText}
                    </span>
                    {currentQ.questionType === 'true_false' && (
                      <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 border border-emerald-400/40">
                        Đúng / Sai
                      </span>
                    )}
                  </div>

                  {/* Interactive Countdown Timer + Voice Controls */}
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                    {screenState === 'SHOW_QUESTION' && (
                      <div
                        className={`flex items-center gap-1 px-2 py-1 rounded-xl border text-xs sm:text-sm ${
                          countdownRunning && countdownLeft <= 5
                            ? 'bg-rose-600 text-white border-rose-300 animate-pulse shadow-md'
                            : countdownTotal > 0
                            ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                            : appTheme.isDark
                            ? 'bg-white/10 text-slate-100 border-white/20'
                            : 'bg-slate-100 text-slate-800 border-slate-200'
                        }`}
                      >
                        <Timer size={15} />
                        {countdownTotal > 0 ? (
                          <>
                            <span className="font-black tabular-nums px-1">{countdownLeft}s</span>
                            <button
                              type="button"
                              onClick={() => setCountdownRunning((r) => !r)}
                              className="px-1.5 py-0.5 rounded-lg bg-black/15 hover:bg-black/25 text-xs font-extrabold cursor-pointer"
                              title={countdownRunning ? 'Tạm dừng đồng hồ (phím T)' : 'Tiếp tục đồng hồ (phím T)'}
                            >
                              {countdownRunning ? <Pause size={12} /> : <Play size={12} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => addCountdownTime(10)}
                              className="px-1.5 py-0.5 rounded-lg bg-black/15 hover:bg-black/25 text-xs font-extrabold cursor-pointer flex items-center"
                              title="Cộng thêm 10 giây (phím +)"
                            >
                              <Plus size={11} />10s
                            </button>
                            <button
                              type="button"
                              onClick={stopCountdown}
                              className="px-1.5 py-0.5 rounded-lg bg-black/15 hover:bg-black/25 text-xs font-extrabold cursor-pointer"
                            >
                              Tắt
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startCountdown(15)}
                              className="px-2 py-0.5 rounded-lg hover:bg-black/10 font-extrabold cursor-pointer"
                              title="Bắt đầu đếm ngược 15 giây (phím T)"
                            >
                              15s
                            </button>
                            <span className="opacity-40">|</span>
                            <button
                              type="button"
                              onClick={() => startCountdown(30)}
                              className="px-2 py-0.5 rounded-lg hover:bg-black/10 font-extrabold cursor-pointer"
                              title="Bắt đầu đếm ngược 30 giây"
                            >
                              30s
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    <select
                      value={currentVoicePref}
                      onChange={(e) => {
                        stopSpeaking();
                        const newVoice = e.target.value as VoiceGenderPreference;
                        setCurrentVoicePref(newVoice);
                        if (typeof window !== 'undefined') {
                          localStorage.setItem('vts_voice_preference', newVoice);
                        }
                      }}
                      aria-label="Chọn giọng đọc MC"
                      className={`px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer focus:outline-none ${
                        appTheme.isDark
                          ? 'bg-white/10 text-white border-white/25 hover:bg-white/20 [&>option]:text-slate-900'
                          : 'border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100'
                      }`}
                    >
                      <option value="aoede">🎤 MC Nữ Thanh Thoát</option>
                      <option value="puck">🚀 MC Nam Hoạt Náo</option>
                      <option value="kore">👩 MC Nữ Tươi Sáng</option>
                      <option value="zephyr">⚡ MC Nam Nhanh Nhẹn</option>
                      <option value="alternate">🔄 MC Luân Phiên</option>
                      <option value="browser">🌐 Giọng Trực Tiếp</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => triggerSpeak()}
                      className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                        isSpeaking
                          ? 'bg-rose-500 text-white border-rose-400 shadow-md animate-pulse'
                          : appTheme.isDark
                          ? 'bg-white/10 text-white border-white/25 hover:bg-white/20'
                          : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100 shadow-2xs'
                      }`}
                      title="Đọc / dừng đọc câu hỏi (phím S)"
                    >
                      {isSpeaking ? <Square size={14} fill="currentColor" /> : <Volume2 size={15} />}
                      <span>{isSpeaking ? 'Dừng đọc' : 'Đọc câu hỏi'}</span>
                    </button>
                  </div>
                </div>

                {/* Countdown Progress Bar */}
                {countdownTotal > 0 && screenState === 'SHOW_QUESTION' && (
                  <div className="w-full h-1.5 rounded-full bg-black/15 overflow-hidden mb-3">
                    <div
                      className={`h-full transition-all duration-1000 ease-linear rounded-full ${
                        countdownLeft <= 5
                          ? 'bg-gradient-to-r from-rose-500 to-red-500'
                          : 'bg-gradient-to-r from-amber-400 via-orange-400 to-sky-400'
                      }`}
                      style={{ width: `${Math.max(0, (countdownLeft / countdownTotal) * 100)}%` }}
                    />
                  </div>
                )}

                {/* Question Text — Fluid clamp() typography */}
                <h3
                  className={`text-[clamp(1.25rem,0.95rem+1.45vw,2.25rem)] font-black text-center leading-snug px-2 sm:px-6 [text-wrap:balance] ${appTheme.textPrimary}`}
                >
                  <RichMathText text={currentQ.question} inline />
                </h3>

                {/* Attached Question Media (Image or Audio) */}
                {currentQ.media && currentQ.media.url && (
                  <div className="mt-3 flex flex-col items-center">
                    {currentQ.media.type === 'image' ? (
                      <figure className="flex flex-col items-center">
                        <img
                          src={currentQ.media.url}
                          alt={currentQ.media.caption || `Hình minh họa câu ${currentQIndex + 1}`}
                          className="max-h-[26dvh] max-w-full rounded-2xl border-2 border-white/40 shadow-md object-contain bg-white"
                        />
                        {currentQ.media.caption && (
                          <figcaption className={`text-xs font-semibold mt-1.5 ${appTheme.textSecondary}`}>
                            {currentQ.media.caption}
                          </figcaption>
                        )}
                      </figure>
                    ) : (
                      <div className="w-full max-w-md bg-white/90 text-slate-900 rounded-2xl p-3 border border-slate-200 shadow-xs flex flex-col items-center gap-1.5">
                        <audio controls src={currentQ.media.url} className="w-full h-9" />
                        {currentQ.media.caption && (
                          <span className="text-xs font-semibold text-slate-600">
                            🎵 {currentQ.media.caption}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Textbook STEM Visual Diagram */}
                {currentQ.visual && (
                  <div className="mt-3 flex justify-center">
                    <div className="w-full max-w-2xl text-slate-900">
                      <MathVisualRenderer visual={currentQ.visual} compact />
                    </div>
                  </div>
                )}
              </div>

              {/* Result Announcement Banner */}
              {screenState === 'SHOW_ANSWER' && resultBanner && (
                <motion.div
                  initial={enableSpring ? { opacity: 0, scale: 0.94, y: -8 } : false}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  className={`p-3.5 sm:p-4 rounded-2xl shadow-lg border-2 text-white flex flex-col sm:flex-row items-center justify-between gap-3 ${
                    resultBanner.isCorrect
                      ? 'bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 border-emerald-300'
                      : 'bg-gradient-to-r from-rose-600 via-red-600 to-amber-700 border-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-3 text-center sm:text-left">
                    <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-2xl shrink-0">
                      {resultBanner.isCorrect ? '🎉' : '💡'}
                    </div>
                    <div>
                      <h4 className="text-base sm:text-lg font-black uppercase tracking-wide drop-shadow-xs">
                        {resultBanner.title}
                      </h4>
                      <p className="text-xs sm:text-sm font-medium opacity-95 mt-0.5">
                        <RichMathText text={resultBanner.subtitle} inline />
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap justify-center">
                    {resultBanner.isCorrect && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerFullScreenFireworks(4000);
                          triggerStarBurst();
                        }}
                        className="px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-amber-950 font-black rounded-xl text-xs sm:text-sm transition flex items-center gap-1.5 shadow-md whitespace-nowrap active:scale-95 cursor-pointer"
                      >
                        <Sparkles size={15} /> <span>Pháo hoa &amp; Mưa sao 🎆</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (isShortAnswerQuestion(currentQ)) {
                          const text = resultBanner.isCorrect
                            ? `Chúc mừng ${selectedResult.displayText}! Đáp án chính xác là: ${currentQ.answerText}!`
                            : `Đừng buồn nhé ${selectedResult.displayText}! Đáp án đúng là: ${currentQ.answerText}.`;
                          speakQuestion(text, { genderPreference: currentVoicePref, rate: 1.1 });
                          return;
                        }
                        const speech = resultBanner.isCorrect
                          ? buildMCCelebrationScript(
                              selectedResult.displayText,
                              String.fromCharCode(65 + currentQ.correctAnswer),
                              currentQ.options[currentQ.correctAnswer],
                              currentQIndex
                            )
                          : buildMCEncouragementScript(
                              selectedResult.displayText,
                              String.fromCharCode(65 + currentQ.correctAnswer),
                              currentQ.options[currentQ.correctAnswer],
                              currentQIndex
                            );
                        speakQuestion(speech, { genderPreference: currentVoicePref, rate: 1.12 });
                      }}
                      className="px-3.5 py-2 bg-white/20 hover:bg-white/30 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-1.5 shrink-0 border border-white/30 whitespace-nowrap cursor-pointer"
                    >
                      <Volume2 size={15} />{' '}
                      <span>{resultBanner.isCorrect ? 'MC Chúc Mừng 🎤' : 'MC Động Viên 🎤'}</span>
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Options Grid (2 columns — cleanly fits 4 MCQs or 2 True/False cards above the fold) */}
              {isShortAnswerQuestion(currentQ) && (
                <ShortAnswerBoard
                  answer={currentQ.answerText || ''}
                  revealed={screenState === 'SHOW_ANSWER'}
                  isLocking={isLocking}
                  lockingPhase={lockingPhase}
                  isCorrect={Boolean(resultBanner?.isCorrect) && typedAnswer.trim() !== ''}
                  hintCount={hintCount}
                  typed={typedAnswer}
                  enableSpring={enableSpring}
                  onTypedChange={setTypedAnswer}
                  onHint={() => {
                    if (hintCount < MAX_SHORT_ANSWER_HINTS) {
                      playHintSparkle();
                      setHintCount((c) => c + 1);
                    }
                  }}
                  onSubmit={handleRevealAnswer}
                />
              )}
              <div className={`grid sm:grid-cols-2 gap-3 sm:gap-4 ${isShortAnswerQuestion(currentQ) ? 'hidden' : ''}`}>
                {currentQ.options.map((opt, i) => {
                  const isCorrect = currentQ.correctAnswer === i;
                  const isSelected = selectedAnswer === i;
                  const isAnswerRevealed = screenState === 'SHOW_ANSWER';

                  let cardStyle = '';
                  let badgeStyle = '';
                  let statusTag: ReactNode = null;

                  if (isLocking) {
                    const colorIndex = (i + lockingPhase) % 4;
                    if (colorIndex === 0) {
                      cardStyle = 'bg-gradient-to-r from-amber-400 to-yellow-500 text-white border-amber-300 shadow-xl scale-[1.015] ring-4 ring-amber-300/80';
                      badgeStyle = 'bg-white text-amber-800';
                    } else if (colorIndex === 1) {
                      cardStyle = 'bg-gradient-to-r from-sky-500 to-blue-600 text-white border-cyan-300 shadow-xl scale-[1.015] ring-4 ring-cyan-300/80';
                      badgeStyle = 'bg-white text-blue-800';
                    } else if (colorIndex === 2) {
                      cardStyle = 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white border-purple-300 shadow-xl scale-[1.015] ring-4 ring-purple-300/80';
                      badgeStyle = 'bg-white text-purple-800';
                    } else {
                      cardStyle = 'bg-gradient-to-r from-rose-500 to-pink-600 text-white border-rose-300 shadow-xl scale-[1.015] ring-4 ring-rose-300/80';
                      badgeStyle = 'bg-white text-rose-800';
                    }
                    statusTag = (
                      <span className="text-xs font-black uppercase tracking-widest bg-white/25 px-2.5 py-1 rounded-xl border border-white/40 animate-pulse">
                        Đang chốt...
                      </span>
                    );
                  } else if (isAnswerRevealed) {
                    if (isCorrect) {
                      cardStyle = 'bg-gradient-to-r from-emerald-500 via-green-600 to-emerald-600 border-emerald-300 text-white shadow-[0_0_32px_rgba(34,197,94,0.65)] scale-[1.02] z-20 ring-4 ring-emerald-300';
                      badgeStyle = 'bg-white text-emerald-800 font-black';
                      statusTag = (
                        <span className="flex items-center gap-1 text-xs sm:text-sm font-black uppercase tracking-wider bg-white/20 px-3 py-1 rounded-xl border border-white/40">
                          <CheckCircle2 size={16} /> ĐÁP ÁN ĐÚNG
                        </span>
                      );
                    } else if (isSelected) {
                      cardStyle = 'bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 border-red-300 text-white shadow-[0_0_20px_rgba(239,68,68,0.45)] ring-4 ring-red-300 z-10';
                      badgeStyle = 'bg-white text-rose-800 font-black';
                      statusTag = (
                        <span className="flex items-center gap-1 text-xs sm:text-sm font-black uppercase tracking-wider bg-white/20 px-3 py-1 rounded-xl border border-white/40">
                          <XCircle size={16} /> BẠN CHỌN
                        </span>
                      );
                    } else {
                      cardStyle = appTheme.isDark
                        ? 'bg-white/5 border-white/10 text-slate-400 opacity-35 scale-[0.98]'
                        : 'bg-slate-100/70 border-slate-200 text-slate-400 opacity-40 scale-[0.98]';
                      badgeStyle = appTheme.isDark
                        ? 'bg-white/10 text-slate-400'
                        : 'bg-slate-200 text-slate-400';
                    }
                  } else if (isSelected) {
                    cardStyle = 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-white border-amber-200 shadow-[0_0_28px_rgba(245,158,11,0.55)] scale-[1.015] ring-4 ring-amber-300/80 z-20 cursor-pointer';
                    badgeStyle = 'bg-white text-amber-800 font-black';
                    statusTag = (
                      <span className="flex items-center gap-1 text-xs sm:text-sm font-black uppercase tracking-wider bg-white/25 px-2.5 py-1 rounded-xl border border-white/40">
                        🎯 ĐANG CHỌN
                      </span>
                    );
                  } else {
                    cardStyle = `${appTheme.optionIdle} cursor-pointer`;
                    badgeStyle = appTheme.optionBadgeIdle;
                  }

                  return (
                    <motion.button
                      key={`${currentQIndex}-${i}`}
                      type="button"
                      disabled={isLocking || isAnswerRevealed}
                      initial={enableSpring ? { opacity: 0, y: 14, scale: 0.97 } : false}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{
                        delay: enableSpring ? 0.05 + i * 0.05 : 0,
                        type: 'spring',
                        stiffness: 260,
                        damping: 22,
                      }}
                      whileHover={
                        enableSpring && screenState === 'SHOW_QUESTION' && !isLocking
                          ? { scale: 1.015, y: -2 }
                          : undefined
                      }
                      whileTap={
                        enableSpring && screenState === 'SHOW_QUESTION' && !isLocking
                          ? { scale: 0.985 }
                          : undefined
                      }
                      onClick={() => handleSelectOption(i)}
                      className={`relative rounded-2xl sm:rounded-3xl border-[3px] p-4 sm:p-5 min-h-[82px] sm:min-h-[92px] flex items-center justify-between transition-colors duration-200 shadow-md select-none text-left ${cardStyle}`}
                    >
                      <div className="flex items-center gap-3.5 sm:gap-4 flex-1 min-w-0 mr-2">
                        <div
                          className={`w-11 h-11 sm:w-13 sm:h-13 rounded-2xl flex items-center justify-center font-black text-xl sm:text-2xl shrink-0 shadow-inner ${badgeStyle}`}
                        >
                          {String.fromCharCode(65 + i)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[clamp(1rem,0.88rem+0.85vw,1.5rem)] font-bold leading-snug break-words">
                            <RichMathText text={opt} inline />
                          </div>
                        </div>
                      </div>

                      {statusTag && <div className="shrink-0 ml-2 self-center">{statusTag}</div>}
                    </motion.button>
                  );
                })}
              </div>

              {/* Collapsible Textbook Explanation Callout */}
              {screenState === 'SHOW_ANSWER' && currentQ.explanation && (
                <motion.div
                  initial={enableSpring ? { opacity: 0, y: 10 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-4 rounded-2xl shadow-xs ${appTheme.explanationBox}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-2 ${
                        appTheme.isDark ? 'text-amber-300' : 'text-sky-700'
                      }`}
                    >
                      <span>📘</span> Lời giải / Hướng dẫn chuẩn sách giáo khoa
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowExplanation((v) => !v)}
                      className="text-xs font-bold flex items-center gap-1 opacity-75 hover:opacity-100 cursor-pointer"
                    >
                      {showExplanation ? <EyeOff size={14} /> : <Eye size={14} />}
                      <span>{showExplanation ? 'Ẩn lời giải' : 'Hiện lời giải'}</span>
                    </button>
                  </div>
                  {showExplanation && (
                    <div className="mt-2 text-sm sm:text-base font-medium leading-relaxed">
                      <RichMathText text={currentQ.explanation} />
                    </div>
                  )}
                </motion.div>
              )}

              {/* Compact Stage Action Bar */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl ${appTheme.stageActionBar}`}
              >
                <div className="text-xs sm:text-sm font-bold">
                  {screenState === 'SHOW_QUESTION' ? (
                    isLocking ? (
                      <span className="text-amber-500 flex items-center gap-2 animate-pulse">
                        <Sparkles size={16} /> Đang hồi hộp chốt đáp án...
                      </span>
                    ) : isShortAnswerQuestion(currentQ) ? (
                      <span className={`flex items-center gap-2 ${appTheme.textSecondary}`}>
                        ✍️ Ghi lại câu trả lời của học sinh (có thể dùng nút Gợi ý) rồi nhấn CHỐT ĐÁP ÁN:
                      </span>
                    ) : selectedAnswer !== null ? (
                      <span
                        className={`flex items-center gap-2 font-extrabold ${
                          appTheme.isDark ? 'text-amber-300' : 'text-blue-700'
                        }`}
                      >
                        🎯 Đã chọn đáp án {String.fromCharCode(65 + selectedAnswer)}! Nhấn &quot;CHỐT ĐÁP ÁN&quot; (Enter):
                      </span>
                    ) : (
                      <span className={`flex items-center gap-2 ${appTheme.textSecondary}`}>
                        👉 Chọn phương án A–D (hoặc phím 1–4) rồi nhấn CHỐT ĐÁP ÁN:
                      </span>
                    )
                  ) : (
                    <span
                      className={`flex items-center gap-2 font-extrabold ${
                        appTheme.isDark ? 'text-emerald-300' : 'text-emerald-700'
                      }`}
                    >
                      <CheckCircle2 size={16} /> Đã công bố kết quả câu hỏi!
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  {screenState === 'SHOW_QUESTION' ? (
                    <button
                      type="button"
                      onClick={handleRevealAnswer}
                      disabled={isLocking}
                      className="vts-cta-shimmer px-7 py-3 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-500 text-white rounded-2xl font-black text-base sm:text-lg flex items-center transition shadow-lg shadow-orange-500/35 transform hover:scale-103 active:scale-97 disabled:opacity-50 cursor-pointer"
                    >
                      CHỐT ĐÁP ÁN <Play fill="currentColor" size={18} className="ml-2" />
                    </button>
                  ) : !isLastQuestion ? (
                    <button
                      type="button"
                      onClick={() => jumpToQuestion(currentQIndex + 1)}
                      className="vts-cta-shimmer px-7 py-3 bg-gradient-to-r from-sky-500 via-blue-600 to-cyan-600 hover:from-sky-400 hover:to-cyan-500 text-white rounded-2xl font-black text-base sm:text-lg flex items-center transition shadow-lg shadow-sky-500/35 transform hover:scale-103 active:scale-97 cursor-pointer"
                    >
                      CÂU TIẾP THEO <ArrowRight size={20} className="ml-2" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={openSummaryScreen}
                      className="vts-cta-shimmer px-7 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white rounded-2xl font-black text-base sm:text-lg flex items-center transition shadow-lg shadow-emerald-500/35 transform hover:scale-103 active:scale-97 cursor-pointer"
                    >
                      KẾT THÚC &amp; TỔNG KẾT 🏆
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* STATE 6: END-OF-SESSION SUMMARY & HONOR BOARD */}
          {screenState === 'SUMMARY' && (
            <motion.div
              key="summary"
              initial={enableSpring ? { opacity: 0, scale: 0.92, y: 20 } : false}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={enableSpring ? { opacity: 0 } : undefined}
              className={`w-full max-w-5xl rounded-[2.5rem] p-6 sm:p-8 flex flex-col gap-5 max-h-full overflow-y-auto custom-scrollbar ${appTheme.stageIdleCard}`}
            >
              <div className="text-center">
                <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-amber-400 via-yellow-500 to-orange-500 text-white flex items-center justify-center shadow-xl mb-3">
                  <Trophy size={42} />
                </div>
                <span
                  className={`inline-block px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border mb-2 ${
                    appTheme.isDark
                      ? 'bg-amber-400/15 text-amber-200 border-amber-400/35'
                      : 'bg-amber-100 text-amber-900 border-amber-200'
                  }`}
                >
                  🏆 Tổng Kết Buổi Sinh Hoạt · {school.fullName}
                </span>
                <h2
                  className={`text-2xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r ${appTheme.headingGradient}`}
                >
                  {sessionTitle || 'Chúc Mừng Buổi Sinh Hoạt Thành Công Rực Rỡ!'}
                </h2>
              </div>

              {/* 3 KPI Stat Cards */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                <div className={`p-4 rounded-2xl text-center border ${appTheme.subSurface}`}>
                  <div className={`text-xs font-bold uppercase ${appTheme.textSecondary}`}>
                    Câu đã thực hiện
                  </div>
                  <div className="text-2xl sm:text-3xl font-black mt-1 tabular-nums text-sky-600 dark:text-sky-300">
                    {roundRecords.length} / {questions.length}
                  </div>
                </div>
                <div className={`p-4 rounded-2xl text-center border ${appTheme.subSurface}`}>
                  <div className={`text-xs font-bold uppercase ${appTheme.textSecondary}`}>
                    Trả lời chính xác
                  </div>
                  <div className="text-2xl sm:text-3xl font-black mt-1 tabular-nums text-emerald-600 dark:text-emerald-300">
                    {correctSummaryCount}
                  </div>
                </div>
                <div className={`p-4 rounded-2xl text-center border ${appTheme.subSurface}`}>
                  <div className={`text-xs font-bold uppercase ${appTheme.textSecondary}`}>
                    Tỷ lệ xuất sắc
                  </div>
                  <div className="text-2xl sm:text-3xl font-black mt-1 tabular-nums text-amber-600 dark:text-amber-300">
                    {accuracyPct}%
                  </div>
                </div>
              </div>

              {/* Honor Board Table */}
              <div className={`rounded-2xl border p-4 ${appTheme.subSurface}`}>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className={`text-sm sm:text-base font-black uppercase tracking-wide ${appTheme.textPrimary}`}>
                    🌟 Bảng Vinh Danh Học Sinh Tham Gia
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      triggerFullScreenFireworks(4000);
                      triggerStarBurst();
                      playWinnerFanfare();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles size={14} /> Bắn pháo hoa vinh danh 🎆
                  </button>
                </div>

                {roundRecords.length === 0 ? (
                  <p className={`text-sm italic text-center py-4 ${appTheme.textSecondary}`}>
                    Chưa có câu hỏi nào được chốt đáp án trong phiên này.
                  </p>
                ) : (
                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                    {roundRecords.map((rec) => (
                      <div
                        key={rec.questionIndex}
                        className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-sm ${
                          appTheme.isDark
                            ? 'bg-white/5 border-white/10'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-3">
                          <span className="px-2 py-0.5 rounded-lg bg-sky-600 text-white text-xs font-black shrink-0">
                            Câu {rec.questionIndex + 1}
                          </span>
                          <div className="min-w-0">
                            <div className={`font-black truncate ${appTheme.textPrimary}`}>
                              {rec.playerDisplay}
                            </div>
                            <div className={`text-xs truncate ${appTheme.textSecondary}`}>
                              {rec.questionText}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-xl text-xs font-black shrink-0 ${
                            rec.selectedOption === null
                              ? 'bg-sky-100 text-sky-800'
                              : rec.isCorrect
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {rec.selectedOption === null
                            ? '✨ Công bố'
                            : rec.isCorrect
                            ? '✅ Xuất sắc'
                            : '💡 Nỗ lực'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleExportSummaryReport}
                  className={`px-5 py-3 rounded-2xl font-bold text-sm border flex items-center gap-2 cursor-pointer transition ${
                    appTheme.isDark
                      ? 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                      : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                  }`}
                >
                  <Download size={16} /> Xuất báo cáo (.txt)
                </button>
                <button
                  type="button"
                  onClick={handleRestartSession}
                  className="px-5 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-black text-sm flex items-center gap-2 cursor-pointer transition shadow-md"
                >
                  <RotateCcw size={16} /> Chơi lại từ đầu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    stopFireworks();
                    onBack();
                  }}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-sm flex items-center gap-2 cursor-pointer transition shadow-md"
                >
                  <ArrowLeft size={16} /> Quay về Cấu hình
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Keyboard Shortcuts Cheat-sheet Overlay */}
      {showShortcutsHelp && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowShortcutsHelp(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Hướng dẫn phím tắt sân khấu"
        >
          <div
            className="bg-white text-slate-900 rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black flex items-center gap-2">
                <Keyboard className="text-sky-600" size={20} /> Phím Tắt &amp; Bút Trình Chiếu
              </h3>
              <button
                type="button"
                onClick={() => setShowShortcutsHelp(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {[
                ['Space / Enter', 'Chuyển bước / Chốt đáp án'],
                ['1 – 6', 'Mở nhanh Minigame (màn chọn)'],
                ['0', 'Bốc thăm nhanh bỏ qua game'],
                ['A–D / 1–4', 'Chọn phương án trả lời'],
                ['← / →', 'Câu trước / sau (PgUp/PgDn)'],
                ['T / +', 'Bật-tạm dừng đếm giờ / +10s'],
                ['S', 'Đọc / dừng giọng MC AI'],
                ['F / M', 'Toàn màn hình / Tắt-bật âm'],
                ['P / B', 'Pháo hoa / Chuông tập trung'],
                ['?', 'Mở / đóng bảng phím tắt'],
              ].map(([k, desc]) => (
                <div
                  key={k}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <kbd className="px-2 py-0.5 rounded-md bg-slate-800 text-white font-mono font-bold text-[11px] shrink-0 whitespace-nowrap">
                    {k}
                  </kbd>
                  <span className="text-slate-700 font-semibold text-right leading-snug">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Compact Footer Credit */}
      <footer
        className={`py-1.5 text-center text-xs font-semibold tracking-wide select-none z-30 shrink-0 backdrop-blur-sm ${appTheme.stageFooter}`}
      >
        Được phát triển bởi Thầy Trịnh Tuấn Kiệt
      </footer>
    </div>
  );
}
