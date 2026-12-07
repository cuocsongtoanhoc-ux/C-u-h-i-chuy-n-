import { useState, useEffect, type ReactNode } from 'react';
import { triggerFullScreenFireworks, stopFireworks } from '../utils/confettiFireworks';
import { 
  Question, 
  ClassData, 
  SelectionMode, 
  ClassSelectionConfig, 
  StudentItem, 
  GameSelectionResult,
  MinigameType 
} from '../types';
import WheelOfFortune from './animations/WheelOfFortune';
import LuckyBalls from './animations/LuckyBalls';
import SlotMachine from './animations/SlotMachine';
import RocketRace from './animations/RocketRace';
import MysteryChest from './animations/MysteryChest';
import FlyingAvatars from './animations/FlyingAvatars';
import SchoolBanner from './SchoolBanner';
import AppearanceToolbar from './AppearanceToolbar';
import RichMathText from './RichMathText';
import MathVisualRenderer from './MathVisualRenderer';
import { useSchool } from '../context/SchoolContext';
import { useAppTheme } from '../context/ThemeContext';
import { getSchoolTheme } from '../utils/schoolProfile';
import { buildClassNamesFromConfig } from '../utils/gradeConfig';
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
  Timer
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  playQuestionEnter, 
  playCorrectAnswerSound, 
  playOptionSelectSound,
  playDramaticLockingLoop,
  playWrongAnswerSound,
  playWinnerFanfare,
  playTick,
  setSoundMuted, 
  getSoundMuted 
} from '../utils/soundFx';
import { 
  speakQuestion, 
  stopSpeaking, 
  prefetchSpeech,
  VoiceGenderPreference,
  buildMCQuestionScript,
  buildMCCelebrationScript,
  buildMCEncouragementScript
} from '../utils/speechHelper';

interface PresentationScreenProps {
  questions: Question[];
  selectionMode: SelectionMode;
  classConfig: ClassSelectionConfig;
  customStudents: StudentItem[];
  classes: ClassData[];
  voicePreference: VoiceGenderPreference;
  onBack: () => void;
}

type ScreenState = 
  | 'IDLE' 
  | 'MINIGAME' 
  | 'ANNOUNCE_PLAYER' 
  | 'SHOW_QUESTION' 
  | 'SHOW_ANSWER';

interface ResultBannerState {
  isCorrect: boolean;
  title: string;
  subtitle: string;
}

export default function PresentationScreen({
  questions,
  selectionMode,
  classConfig,
  customStudents,
  classes,
  voicePreference,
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
  const [screenState, setScreenState] = useState<ScreenState>('IDLE');
  const [activeGame, setActiveGame] = useState<MinigameType>('WHEEL');

  // Interactive Classroom Countdown Timer (15s / 30s)
  const [countdownTotal, setCountdownTotal] = useState<number>(0);
  const [countdownLeft, setCountdownLeft] = useState<number>(0);
  const [countdownRunning, setCountdownRunning] = useState<boolean>(false);

  // Compute available classes list based on active school & selected grades
  const getAvailableClassNames = (): string[] => {
    if (classes && classes.length > 0) {
      return classes.map((c) => c.name);
    }
    const list = buildClassNamesFromConfig(classConfig, school);
    if (list.length > 0) return list;
    return ['10A1', '11A1', '12A1'];
  };

  // Selected student/class from minigame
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
  // Enabled by default so questions are read aloud with energetic MC voice automatically
  const [autoSpeakQuestion, setAutoSpeakQuestion] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('vts_auto_speak_ai') !== 'false';
    }
    return true;
  });

  // Fullscreen State & Handlers
  const [isFullScreen, setIsFullScreen] = useState(false);

  const toggleFullScreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullScreen(true);
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
          setIsFullScreen(false);
        }
      }
    } catch (err) {
      console.warn('Fullscreen toggle notice:', err);
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullScreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          toggleFullScreen();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const pickRandomPlayer = () => {
    if (selectionMode === 'class_stt') {
      const availClasses = getAvailableClassNames();
      const randClass = availClasses[Math.floor(Math.random() * availClasses.length)];
      const maxStt = classConfig.maxSTT || 40;
      const randSTT = Math.floor(Math.random() * maxStt) + 1;
      
      setSelectedResult({
        className: randClass,
        stt: randSTT,
        displayText: `Lớp ${randClass} - Học sinh có STT ${randSTT < 10 ? '0' + randSTT : randSTT}`,
      });
    } else {
      if (customStudents.length > 0) {
        const randStudent = customStudents[Math.floor(Math.random() * customStudents.length)];
        setSelectedResult({
          className: randStudent.className,
          studentName: randStudent.name,
          displayText: `Lớp ${randStudent.className} - ${randStudent.name}`,
        });
      } else {
        const fallbackClass = getAvailableClassNames()[0] || '10A1';
        setSelectedResult({
          className: fallbackClass,
          studentName: 'Học sinh may mắn',
          displayText: `Lớp ${fallbackClass} - Học sinh may mắn`,
        });
      }
    }
  };

  const startMinigame = (gameType: MinigameType) => {
    pickRandomPlayer();
    setActiveGame(gameType);
    setScreenState('MINIGAME');
  };

  const handleMinigameEnd = () => {
    setScreenState('ANNOUNCE_PLAYER');
  };

  // Proactively pre-fetch question audio so speech plays simultaneously with question card appearance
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
      prefetchSpeech(nextSpeech, { genderPreference: currentVoicePref, questionIndex: currentQIndex + 1 });
    }
  }, [currentQIndex, currentVoicePref, questions]);

  // Interactive Classroom Countdown Timer Tick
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
  }, [countdownRunning, countdownLeft]);

  const startCountdown = (seconds: number) => {
    setCountdownTotal(seconds);
    setCountdownLeft(seconds);
    setCountdownRunning(true);
    playTick();
  };

  const stopCountdown = () => {
    setCountdownRunning(false);
    setCountdownLeft(0);
    setCountdownTotal(0);
  };

  const proceedToQuestion = () => {
    setSelectedAnswer(null);
    setIsLocking(false);
    setResultBanner(null);
    stopCountdown();
    setScreenState('SHOW_QUESTION');
    playQuestionEnter();

    if (autoSpeakQuestion) {
      triggerSpeak(true);
    }
  };

  // Student selects an option
  const handleSelectOption = (index: number) => {
    if (screenState !== 'SHOW_QUESTION' || isLocking) return;
    setSelectedAnswer(index);
    playOptionSelectSound();
  };

  // Dramatic Answer Locking with Suspense Color-Cycling Effect
  const handleRevealAnswer = () => {
    if (isLocking || screenState !== 'SHOW_QUESTION') return;
    stopCountdown();
    setIsLocking(true);
    stopSpeaking();
    setIsSpeaking(false);

    // Play heartbeat tension loop
    const stopTension = playDramaticLockingLoop();

    // 2.4-second dynamic color shifting across options
    let phase = 0;
    const interval = setInterval(() => {
      phase = (phase + 1) % 8;
      setLockingPhase(phase);
    }, 170);

    setTimeout(() => {
      clearInterval(interval);
      stopTension();
      setIsLocking(false);
      setScreenState('SHOW_ANSWER');

      const currentQ = questions[currentQIndex];
      const correctIdx = currentQ.correctAnswer;
      const correctLetter = String.fromCharCode(65 + correctIdx);
      const correctText = currentQ.options[correctIdx];

      if (selectedAnswer !== null) {
        if (selectedAnswer === correctIdx) {
          // CORRECT!
          playWinnerFanfare();
          playCorrectAnswerSound();
          triggerFullScreenFireworks(4200);

          setResultBanner({
            isCorrect: true,
            title: '🎉 XUẤT SẮC! CÂU TRẢ LỜI HOÀN TOÀN CHÍNH XÁC!',
            subtitle: `Chúc mừng ${selectedResult.displayText} đã trả lời đúng phương án ${correctLetter}: "${correctText}"!`,
          });

          if (autoSpeakQuestion) {
            const speech = buildMCCelebrationScript(selectedResult.displayText, correctLetter, correctText, currentQIndex);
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
          // WRONG!
          playWrongAnswerSound();
          const chosenLetter = String.fromCharCode(65 + selectedAnswer);
          const chosenText = currentQ.options[selectedAnswer];

          setResultBanner({
            isCorrect: false,
            title: '💡 BẠN CHỌN CHƯA ĐÚNG RỒI! ĐỪNG BUỒN NHÉ!',
            subtitle: `Bạn đã chọn phương án ${chosenLetter}: "${chosenText}". Đáp án đúng là phương án ${correctLetter}: "${correctText}". Bạn đã rất tự tin và cố gắng hết mình!`,
          });

          if (autoSpeakQuestion) {
            const speech = buildMCEncouragementScript(selectedResult.displayText, correctLetter, correctText, currentQIndex);
            setIsSpeaking(true);
            speakQuestion(speech, {
              genderPreference: currentVoicePref,
              rate: 1.10,
              onStart: () => setIsSpeaking(true),
              onEnd: () => setIsSpeaking(false),
              onError: () => setIsSpeaking(false),
            });
          }
        }
      } else {
        // Direct reveal when student didn't click
        playWinnerFanfare();
        playCorrectAnswerSound();
        triggerFullScreenFireworks(3500);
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
    }, 2400);
  };

  const triggerSpeak = (force: boolean = false) => {
    if (isSpeaking && !force) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    const currentQ = questions[currentQIndex];
    if (!currentQ) return;

    // Charismatic MC Script for Question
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
  };

  // Stop speaking whenever leaving question screen
  useEffect(() => {
    if (screenState !== 'SHOW_QUESTION' && screenState !== 'SHOW_ANSWER') {
      stopSpeaking();
      stopFireworks();
      setIsSpeaking(false);
    }
  }, [screenState]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMutedState(next);
    setSoundMuted(next);
  };

  const currentQ = questions[currentQIndex];
  const isLastQuestion = currentQIndex >= questions.length - 1;

  // Determine current active voice label
  const getVoiceLabel = () => {
    switch (currentVoicePref) {
      case 'puck':
      case 'male':
        return 'MC Nam Hoạt Náo';
      case 'kore':
        return 'MC Nữ Tươi Sáng';
      case 'zephyr':
        return 'MC Nam Nhanh Nhẹn';
      case 'alternate':
        return (currentQIndex % 2 === 0 ? 'MC Nữ' : 'MC Nam') + ' (Xen kẽ)';
      case 'browser':
        return 'Giọng Trực Tiếp';
      case 'aoede':
      case 'female':
      case 'mc_energetic':
      default:
        return 'MC Nữ Thanh Thoát';
    }
  };

  const minigameCards: Array<{
    type: MinigameType;
    icon: string;
    title: string;
    desc: string;
    gradient: string;
    shadow: string;
    isNew?: boolean;
  }> = [
    {
      type: 'WHEEL',
      icon: '🎡',
      title: 'Vòng Quay Kỳ Diệu',
      desc: 'Quay số hồi hộp như Chiếc Nón Kỳ Diệu',
      gradient: 'from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600',
      shadow: 'shadow-orange-400/40',
    },
    {
      type: 'VTS_BALLS',
      icon: '🔮',
      title: 'Quả Cầu May Mắn',
      desc: 'Các quả cầu phát sáng chuyển động & mở kết quả',
      gradient: 'from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700',
      shadow: 'shadow-blue-400/40',
    },
    {
      type: 'SLOT',
      icon: '🎰',
      title: 'Máy Cuộn Số 777',
      desc: '3 trục số cuộn tốc độ cao cực cuốn hút',
      gradient: 'from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700',
      shadow: 'shadow-purple-400/40',
    },
    {
      type: 'ROCKET',
      icon: '🚀',
      title: 'Tên Lửa Khám Phá',
      desc: '3 tên lửa khối 10, 11, 12 tranh tài về đích',
      gradient: 'from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700',
      shadow: 'shadow-red-400/40',
    },
    {
      type: 'CHEST',
      icon: '🎁',
      title: 'Rương Báu Tri Thức',
      desc: 'Chọn rương phát sáng mở ra người may mắn',
      gradient: 'from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700',
      shadow: 'shadow-emerald-400/40',
    },
    {
      type: 'FLYING_AVATARS',
      icon: '🛸',
      title: 'Avatar Bay Lượn',
      desc: 'Avatar bay ngẫu nhiên kèm âm thanh vui nhộn',
      gradient: 'from-indigo-500 via-sky-600 to-cyan-500 hover:from-indigo-600 hover:via-sky-700 hover:to-cyan-600',
      shadow: 'shadow-sky-400/40',
      isNew: true,
    },
  ];

  const enableSpring = motionLevel !== 'off';

  return (
    <div className={`min-h-screen overflow-hidden flex flex-col justify-between relative font-sans select-none transition-colors duration-300 ${appTheme.stageCanvas}`}>
      {/* Top Navigation & Classroom Attention Control Bar */}
      <header className={`z-40 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 flex-wrap shrink-0 ${appTheme.stageHeader}`}>
        <div className="flex items-center gap-3 min-w-0">
          <button 
            onClick={() => {
              stopSpeaking();
              stopCountdown();
              onBack();
            }} 
            className={`px-3.5 py-2.5 rounded-2xl shadow-sm transition flex items-center gap-2 border text-sm font-bold cursor-pointer whitespace-nowrap ${
              appTheme.isDark
                ? 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <ArrowLeft size={18} />
            <span className="hidden sm:inline">Cấu hình</span>
          </button>

          {/* School Badge */}
          <SchoolBanner compact={true} />
        </div>

        {/* Center / Right Controls: Attention FX + Theme Picker + Voice + Fullscreen */}
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* Student Attention Effects Quick Buttons */}
          <div className={`flex items-center gap-1 p-1 rounded-2xl border ${
            appTheme.isDark ? 'bg-white/8 border-white/15' : 'bg-slate-100/90 border-slate-200'
          }`}>
            <button
              type="button"
              onClick={() => {
                triggerAttentionWave();
                playQuestionEnter();
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap ${
                appTheme.isDark
                  ? 'hover:bg-amber-400/25 text-amber-200'
                  : 'hover:bg-white text-amber-800 hover:shadow-xs'
              }`}
              title="Phát chuông & vòng sáng tập trung thu hút sự chú ý của học sinh"
            >
              <Bell size={15} />
              <span className="hidden xl:inline">Tập trung</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerStarBurst();
                playCorrectAnswerSound();
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap ${
                appTheme.isDark
                  ? 'hover:bg-cyan-400/25 text-cyan-200'
                  : 'hover:bg-white text-indigo-700 hover:shadow-xs'
              }`}
              title="Thả mưa sao lấp lánh cổ vũ tinh thần học sinh"
            >
              <Sparkles size={15} />
              <span className="hidden xl:inline">Mưa sao</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerFullScreenFireworks(3500);
                playWinnerFanfare();
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap ${
                appTheme.isDark
                  ? 'hover:bg-rose-400/25 text-rose-200'
                  : 'hover:bg-white text-rose-700 hover:shadow-xs'
              }`}
              title="Bắn pháo hoa rực rỡ chúc mừng"
            >
              <span>🎆</span>
              <span className="hidden xl:inline">Pháo hoa</span>
            </button>
          </div>

          {/* Live Theme & Font Size Popover */}
          <AppearanceToolbar variant="popover" />

          {/* AI Voice Toggle Button */}
          <button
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
            className={`px-3.5 py-2 rounded-2xl transition flex items-center gap-1.5 border text-sm font-bold shadow-xs cursor-pointer whitespace-nowrap ${
              autoSpeakQuestion
                ? 'bg-purple-600 text-white border-purple-500 hover:bg-purple-700'
                : appTheme.isDark
                ? 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/20'
                : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
            }`}
            title={autoSpeakQuestion ? 'Giọng đọc AI: Đang Bật (Bấm để Tắt)' : 'Giọng đọc AI: Đang Tắt (Bấm để Bật)'}
          >
            {autoSpeakQuestion ? <Volume2 size={17} /> : <VolumeX size={17} />}
            <span className="hidden md:inline">{autoSpeakQuestion ? 'MC AI: BẬT' : 'MC AI: TẮT'}</span>
          </button>

          {/* Fullscreen Toggle Button */}
          <button
            onClick={toggleFullScreen}
            className={`px-3.5 py-2 rounded-2xl transition flex items-center gap-1.5 border text-sm font-bold shadow-xs cursor-pointer whitespace-nowrap ${
              isFullScreen
                ? 'bg-amber-500 text-slate-950 border-amber-400 hover:bg-amber-400'
                : appTheme.isDark
                ? 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                : 'bg-white text-slate-800 border-slate-200 hover:bg-sky-50 hover:text-sky-800'
            }`}
            title={isFullScreen ? 'Thu nhỏ màn hình (phím F hoặc Esc)' : 'Hiển thị toàn màn hình (phím F)'}
          >
            {isFullScreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            <span className="hidden lg:inline">{isFullScreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
          </button>

          {/* Question Counter */}
          <div className={`px-4 py-2 rounded-2xl bg-gradient-to-r ${appTheme.counterBadge} font-black text-sm tracking-wider shadow-sm uppercase tabular-nums whitespace-nowrap`}>
            Câu {currentQIndex + 1} / {questions.length}
          </div>

          {/* Audio Mute/Unmute */}
          <button
            onClick={toggleMute}
            className={`p-2.5 rounded-2xl transition border cursor-pointer ${
              isMuted 
                ? 'bg-rose-500/20 text-rose-500 border-rose-400/50' 
                : appTheme.isDark
                ? 'bg-white/10 text-emerald-300 border-white/20 hover:bg-white/20'
                : 'bg-white text-emerald-600 border-slate-200 hover:bg-slate-50'
            }`}
            title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        </div>
      </header>

      {/* Main Presentation Stage */}
      <main className="flex-1 flex flex-col items-center justify-center p-3 sm:p-5 lg:p-7 relative z-10 w-full max-w-[1740px] mx-auto">
        <AnimatePresence mode="wait">
          {/* STATE 1: IDLE - GAME SELECTION SCREEN */}
          {screenState === 'IDLE' && (
            <motion.div
              key="idle"
              initial={enableSpring ? { opacity: 0, scale: 0.94, y: 18 } : false}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={enableSpring ? { opacity: 0, y: -30 } : undefined}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className={`text-center p-6 sm:p-10 rounded-[2.75rem] max-w-6xl w-full ${appTheme.stageIdleCard}`}
            >
              <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl font-extrabold text-sm uppercase tracking-wider mb-3 border ${
                appTheme.isDark
                  ? 'bg-white/10 text-amber-200 border-white/20'
                  : `${schoolTheme.badgeBg} ${schoolTheme.badgeText} ${schoolTheme.badgeBorder}`
              }`}>
                <span>🏫</span> {school.fullName}
              </div>
              {!school.isDefaultVTS && (
                <p className={`text-base sm:text-lg font-semibold mb-2 max-w-3xl mx-auto ${appTheme.textSecondary}`}>
                  {school.welcomeMessage}
                </p>
              )}
              <h2 className={`text-4xl sm:text-5xl lg:text-6xl font-black mb-3 text-transparent bg-clip-text bg-gradient-to-r ${appTheme.headingGradient} [text-wrap:balance]`}>
                Câu Hỏi Số {currentQIndex + 1}
              </h2>
              <p className={`text-base sm:text-xl mb-8 font-semibold ${appTheme.textSecondary}`}>
                Chọn một trong 6 trò chơi để tìm ra lớp và học sinh may mắn trả lời:
              </p>

              {/* 6 Minigames Grid with Staggered Spring Entrance */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 mb-8">
                {minigameCards.map((game, idx) => (
                  <motion.button
                    key={game.type}
                    initial={enableSpring ? { opacity: 0, y: 20, scale: 0.96 } : false}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      delay: enableSpring ? idx * 0.055 : 0,
                      type: 'spring',
                      stiffness: 260,
                      damping: 20,
                    }}
                    whileHover={enableSpring ? { scale: 1.035, y: -4 } : undefined}
                    whileTap={enableSpring ? { scale: 0.97 } : undefined}
                    onClick={() => startMinigame(game.type)}
                    className={`p-5 sm:p-6 rounded-3xl bg-gradient-to-br ${game.gradient} text-white font-extrabold text-left shadow-xl ${game.shadow} flex flex-col justify-between min-h-[156px] cursor-pointer relative overflow-hidden ${
                      game.isNew ? 'border-2 border-yellow-300/60' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="text-4xl drop-shadow-sm">{game.icon}</div>
                      {game.isNew && (
                        <span className="px-2.5 py-0.5 rounded-xl bg-amber-300 text-amber-950 text-xs font-black uppercase shadow-xs">
                          Sôi động
                        </span>
                      )}
                    </div>
                    <div className="mt-3">
                      <div className="text-xl sm:text-2xl font-black leading-tight">{game.title}</div>
                      <div className="text-sm text-white/90 font-medium mt-1 leading-snug">{game.desc}</div>
                    </div>
                  </motion.button>
                ))}
              </div>

              {/* Direct Jump Button */}
              <div className={`pt-4 border-t flex items-center justify-center ${appTheme.borderSubtle}`}>
                <button
                  onClick={() => {
                    pickRandomPlayer();
                    setScreenState('ANNOUNCE_PLAYER');
                  }}
                  className={`text-sm sm:text-base font-bold underline flex items-center gap-2 transition cursor-pointer ${appTheme.textSecondary} hover:opacity-100`}
                >
                  <Sparkles size={16} /> Bỏ qua minigame và chọn ngẫu nhiên ngay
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
                <LuckyBalls
                  targetName={selectedResult.displayText}
                  onComplete={handleMinigameEnd}
                />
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
              className="relative text-center bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600 p-8 sm:p-14 rounded-[3.25rem] shadow-[0_0_80px_rgba(249,115,22,0.45)] text-white max-w-4xl w-full border-4 border-amber-200 overflow-hidden"
            >
              <div className="vts-animate-float-slow absolute -top-20 -right-20 w-72 h-72 rounded-full bg-yellow-300/25 blur-3xl pointer-events-none" />
              <div className="vts-animate-float-reverse absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-rose-300/25 blur-3xl pointer-events-none" />

              <div className="relative z-10">
                <motion.div
                  initial={enableSpring ? { rotate: -22, scale: 0.5 } : false}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ type: 'spring', damping: 9 }}
                  className="w-28 h-28 sm:w-32 sm:h-32 mx-auto bg-white/20 backdrop-blur-lg rounded-full flex items-center justify-center text-6xl sm:text-7xl mb-6 shadow-inner border-2 border-white/35"
                >
                  🎯
                </motion.div>

                <div className="inline-flex items-center gap-2 px-5 py-2 rounded-2xl bg-white/20 text-white font-black text-sm sm:text-base uppercase tracking-widest mb-4 border border-white/30">
                  NGƯỜI CHƠI MAY MẮN ĐÃ XUẤT HIỆN
                </div>

                <h2 className="text-4xl sm:text-6xl font-black mb-5 tracking-tight drop-shadow-md [text-wrap:balance]">
                  {selectedResult.displayText}
                </h2>

                <p className="text-amber-50 text-lg sm:text-2xl mb-9 font-semibold">
                  Xin mời bạn đứng lên chuẩn bị trả lời câu hỏi số {currentQIndex + 1}!
                </p>

                <button
                  onClick={proceedToQuestion}
                  className="vts-cta-shimmer px-10 sm:px-14 py-5 bg-white text-orange-600 hover:bg-amber-50 rounded-3xl font-black text-xl sm:text-2xl shadow-xl transition transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3 mx-auto cursor-pointer"
                >
                  HIỂN THỊ CÂU HỎI <Play fill="currentColor" size={26} />
                </button>
              </div>
            </motion.div>
          )}

          {/* STATE 4 & 5: SHOW QUESTION & SHOW ANSWER */}
          {(screenState === 'SHOW_QUESTION' || screenState === 'SHOW_ANSWER') && (
            <motion.div
              key={`question_view_${currentQIndex}`}
              initial={enableSpring ? { opacity: 0, y: 24 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={enableSpring ? { opacity: 0, y: -20 } : undefined}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="w-full"
            >
              {/* Question Banner - Large Classroom Projector Scale */}
              <div className={`relative rounded-[2.5rem] p-6 sm:p-9 lg:p-11 mb-6 flex flex-col justify-center min-h-[190px] ${appTheme.questionCard}`}>
                {/* Top Meta Row: School, Player, Countdown Timer & Voice Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className={`px-4 py-1.5 rounded-2xl text-sm font-black uppercase tracking-wide border ${
                      appTheme.isDark
                        ? 'bg-white/10 text-amber-200 border-white/20'
                        : `${schoolTheme.badgeBg} ${schoolTheme.badgeText} ${schoolTheme.badgeBorder}`
                    }`}>
                      🏫 {school.fullName}
                    </span>
                    <span className={`px-4 py-1.5 rounded-2xl text-sm font-black border ${
                      appTheme.isDark
                        ? 'bg-cyan-400/15 text-cyan-200 border-cyan-400/35'
                        : 'bg-indigo-100 text-indigo-900 border-indigo-200'
                    }`}>
                      🎯 {selectedResult.displayText}
                    </span>
                  </div>

                  {/* Interactive Countdown Timer + Voice Controls */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Countdown Timer Controls (during SHOW_QUESTION) */}
                    {screenState === 'SHOW_QUESTION' && (
                      <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl border ${
                        countdownRunning && countdownLeft <= 5
                          ? 'bg-rose-600 text-white border-rose-300 animate-pulse shadow-lg shadow-rose-500/40'
                          : countdownRunning
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                          : appTheme.isDark
                          ? 'bg-white/10 text-slate-100 border-white/20'
                          : 'bg-slate-100 text-slate-800 border-slate-200'
                      }`}>
                        <Timer size={17} />
                        {countdownTotal > 0 ? (
                          <>
                            <span className="font-black text-base tabular-nums px-1">
                              {countdownLeft}s
                            </span>
                            <button
                              type="button"
                              onClick={stopCountdown}
                              className="px-2 py-0.5 rounded-lg bg-black/15 hover:bg-black/25 text-xs font-extrabold cursor-pointer"
                            >
                              Tắt
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startCountdown(15)}
                              className="px-2 py-0.5 rounded-lg hover:bg-black/10 text-xs sm:text-sm font-extrabold cursor-pointer"
                              title="Bắt đầu đếm ngược 15 giây"
                            >
                              15s
                            </button>
                            <span className="opacity-40">|</span>
                            <button
                              type="button"
                              onClick={() => startCountdown(30)}
                              className="px-2 py-0.5 rounded-lg hover:bg-black/10 text-xs sm:text-sm font-extrabold cursor-pointer"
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
                      className={`px-3.5 py-2 rounded-2xl text-sm font-bold border transition cursor-pointer focus:outline-none ${
                        appTheme.isDark
                          ? 'bg-white/10 text-white border-white/25 hover:bg-white/20 [&>option]:text-slate-900'
                          : 'border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100'
                      }`}
                      title="Chọn giọng đọc MC chương trình"
                    >
                      <option value="aoede">🎤 MC Nữ Thanh Thoát</option>
                      <option value="puck">🚀 MC Nam Hoạt Náo</option>
                      <option value="kore">👩 MC Nữ Tươi Sáng</option>
                      <option value="zephyr">⚡ MC Nam Nhanh Nhẹn</option>
                      <option value="alternate">🔄 MC Luân Phiên</option>
                      <option value="browser">🌐 Giọng Trực Tiếp</option>
                    </select>

                    <button
                      onClick={() => triggerSpeak()}
                      className={`px-4 py-2 rounded-2xl text-sm font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                        isSpeaking
                          ? 'bg-rose-500 text-white border-rose-400 shadow-md animate-pulse'
                          : appTheme.isDark
                          ? 'bg-white/10 text-white border-white/25 hover:bg-white/20'
                          : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100 shadow-xs'
                      }`}
                    >
                      {isSpeaking ? <Square size={15} fill="currentColor" /> : <Volume2 size={17} />}
                      <span>{isSpeaking ? 'Dừng đọc' : 'Đọc câu hỏi'}</span>
                    </button>
                  </div>
                </div>

                {/* Countdown Progress Bar when active */}
                {countdownTotal > 0 && screenState === 'SHOW_QUESTION' && (
                  <div className="w-full h-2 rounded-full bg-black/15 overflow-hidden mb-5">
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

                {/* Question Text - Extra Large & Clear */}
                <h3 className={`text-2xl sm:text-4xl lg:text-[2.6rem] font-black text-center leading-snug sm:leading-relaxed px-2 sm:px-8 [text-wrap:balance] ${appTheme.textPrimary}`}>
                  <RichMathText text={currentQ.question} inline />
                </h3>

                {/* Textbook STEM Visual Diagram (Always sits on crisp white textbook sheet for 100% contrast) */}
                {currentQ.visual && (
                  <div className="mt-6 flex justify-center">
                    <div className="w-full max-w-3xl text-slate-900">
                      <MathVisualRenderer visual={currentQ.visual} />
                    </div>
                  </div>
                )}
              </div>

              {/* Congratulation / Encouragement Announcement Banner */}
              {screenState === 'SHOW_ANSWER' && resultBanner && (
                <motion.div
                  initial={enableSpring ? { opacity: 0, scale: 0.92, y: -12 } : false}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  className={`mb-6 p-5 sm:p-6 rounded-3xl shadow-xl border-2 text-white flex flex-col sm:flex-row items-center justify-between gap-4 ${
                    resultBanner.isCorrect
                      ? 'bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 border-emerald-300'
                      : 'bg-gradient-to-r from-rose-600 via-red-600 to-amber-700 border-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-4 text-center sm:text-left">
                    <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-3xl shrink-0 shadow-inner">
                      {resultBanner.isCorrect ? '🎉' : '💡'}
                    </div>
                    <div>
                      <h4 className="text-lg sm:text-2xl font-black uppercase tracking-wide drop-shadow-sm">
                        {resultBanner.title}
                      </h4>
                      <p className="text-sm sm:text-base font-medium opacity-95 mt-1">
                        <RichMathText text={resultBanner.subtitle} inline />
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap justify-center">
                    {resultBanner.isCorrect && (
                      <button
                        onClick={() => {
                          triggerFullScreenFireworks(4000);
                          triggerStarBurst();
                        }}
                        className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-amber-950 font-black rounded-2xl text-sm transition flex items-center gap-1.5 shadow-md whitespace-nowrap active:scale-95 cursor-pointer"
                        title="Bắn pháo hoa & mưa sao rực rỡ toàn màn hình"
                      >
                        <Sparkles size={17} /> <span>Pháo hoa &amp; Mưa sao 🎆</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        const speech = resultBanner.isCorrect
                          ? buildMCCelebrationScript(selectedResult.displayText, String.fromCharCode(65 + currentQ.correctAnswer), currentQ.options[currentQ.correctAnswer], currentQIndex)
                          : buildMCEncouragementScript(selectedResult.displayText, String.fromCharCode(65 + currentQ.correctAnswer), currentQ.options[currentQ.correctAnswer], currentQIndex);
                        speakQuestion(speech, { genderPreference: currentVoicePref, rate: 1.12 });
                      }}
                      className="px-4 py-2.5 bg-white/20 hover:bg-white/30 rounded-2xl text-sm font-bold transition flex items-center gap-1.5 shrink-0 border border-white/30 whitespace-nowrap cursor-pointer"
                    >
                      <Volume2 size={17} /> <span>{resultBanner.isCorrect ? 'MC Chúc Mừng 🎤' : 'MC Động Viên 🎤'}</span>
                    </button>
                  </div>
                </motion.div>
              )}

              {/* 4 Options Grid - Extra Large, Staggered Spring Reveal */}
              <div className="grid sm:grid-cols-2 gap-4 sm:gap-6 mb-6">
                {currentQ.options.map((opt, i) => {
                  const isCorrect = currentQ.correctAnswer === i;
                  const isSelected = selectedAnswer === i;
                  const isAnswerRevealed = screenState === 'SHOW_ANSWER';

                  let cardStyle = "";
                  let badgeStyle = "";
                  let statusTag: ReactNode = null;

                  if (isLocking) {
                    const colorIndex = (i + lockingPhase) % 4;
                    if (colorIndex === 0) {
                      cardStyle = "bg-gradient-to-r from-amber-400 to-yellow-500 text-white border-amber-300 shadow-xl scale-[1.02] ring-4 ring-amber-300/80";
                      badgeStyle = "bg-white text-amber-800";
                    } else if (colorIndex === 1) {
                      cardStyle = "bg-gradient-to-r from-sky-500 to-blue-600 text-white border-cyan-300 shadow-xl scale-[1.02] ring-4 ring-cyan-300/80";
                      badgeStyle = "bg-white text-blue-800";
                    } else if (colorIndex === 2) {
                      cardStyle = "bg-gradient-to-r from-purple-500 to-indigo-600 text-white border-purple-300 shadow-xl scale-[1.02] ring-4 ring-purple-300/80";
                      badgeStyle = "bg-white text-purple-800";
                    } else {
                      cardStyle = "bg-gradient-to-r from-rose-500 to-pink-600 text-white border-rose-300 shadow-xl scale-[1.02] ring-4 ring-rose-300/80";
                      badgeStyle = "bg-white text-rose-800";
                    }
                    statusTag = (
                      <span className="text-xs sm:text-sm font-black uppercase tracking-widest bg-white/25 px-3 py-1 rounded-xl border border-white/40 animate-pulse">
                        Đang chốt...
                      </span>
                    );
                  } else if (isAnswerRevealed) {
                    if (isCorrect) {
                      cardStyle = "bg-gradient-to-r from-emerald-500 via-green-600 to-emerald-600 border-emerald-300 text-white shadow-[0_0_40px_rgba(34,197,94,0.7)] transform scale-[1.03] z-20 ring-4 ring-emerald-300";
                      badgeStyle = "bg-white text-emerald-800 font-black";
                      statusTag = (
                        <span className="flex items-center gap-1.5 text-sm font-black uppercase tracking-wider bg-white/20 px-3.5 py-1.5 rounded-xl border border-white/40 shadow-xs">
                          <CheckCircle2 size={18} /> ĐÁP ÁN ĐÚNG
                        </span>
                      );
                    } else if (isSelected) {
                      cardStyle = "bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 border-red-300 text-white shadow-[0_0_25px_rgba(239,68,68,0.5)] transform scale-[1.01] ring-4 ring-red-300 z-10";
                      badgeStyle = "bg-white text-rose-800 font-black";
                      statusTag = (
                        <span className="flex items-center gap-1.5 text-sm font-black uppercase tracking-wider bg-white/20 px-3.5 py-1.5 rounded-xl border border-white/40 shadow-xs">
                          <XCircle size={18} /> BẠN CHỌN (SAI)
                        </span>
                      );
                    } else {
                      cardStyle = appTheme.isDark
                        ? "bg-white/5 border-white/10 text-slate-400 opacity-35 scale-[0.98]"
                        : "bg-slate-100/70 border-slate-200 text-slate-400 opacity-40 scale-[0.98]";
                      badgeStyle = appTheme.isDark
                        ? "bg-white/10 text-slate-400"
                        : "bg-slate-200 text-slate-400";
                    }
                  } else {
                    if (isSelected) {
                      cardStyle = "bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-white border-amber-200 shadow-[0_0_32px_rgba(245,158,11,0.6)] transform scale-[1.02] ring-4 ring-amber-300/80 z-20 cursor-pointer";
                      badgeStyle = "bg-white text-amber-800 font-black";
                      statusTag = (
                        <span className="flex items-center gap-1 text-sm font-black uppercase tracking-wider bg-white/25 px-3 py-1 rounded-xl border border-white/40 shadow-sm">
                          🎯 ĐANG CHỌN
                        </span>
                      );
                    } else {
                      cardStyle = `${appTheme.optionIdle} cursor-pointer`;
                      badgeStyle = appTheme.optionBadgeIdle;
                    }
                  }

                  return (
                    <motion.div
                      key={`${currentQIndex}-${i}`}
                      initial={enableSpring ? { opacity: 0, y: 18, scale: 0.97 } : false}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{
                        delay: enableSpring ? 0.08 + i * 0.07 : 0,
                        type: 'spring',
                        stiffness: 260,
                        damping: 22,
                      }}
                      whileHover={
                        enableSpring && screenState === 'SHOW_QUESTION' && !isLocking
                          ? { scale: 1.02, y: -2 }
                          : undefined
                      }
                      whileTap={
                        enableSpring && screenState === 'SHOW_QUESTION' && !isLocking
                          ? { scale: 0.985 }
                          : undefined
                      }
                      onClick={() => handleSelectOption(i)}
                      className={`relative rounded-3xl border-4 p-5 sm:p-7 min-h-[108px] flex items-center justify-between transition-colors duration-200 shadow-lg select-none ${cardStyle}`}
                    >
                      <div className="flex items-start gap-4 sm:gap-5 flex-1 min-w-0 mr-3">
                        <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center font-black text-2xl sm:text-3xl shrink-0 shadow-inner mt-0.5 ${badgeStyle}`}>
                          {String.fromCharCode(65 + i)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-lg sm:text-2xl lg:text-[1.7rem] font-bold leading-relaxed break-words text-left">
                            <RichMathText text={opt} inline />
                          </div>
                        </div>
                      </div>

                      {statusTag && (
                        <div className="shrink-0 ml-2 self-center">
                          {statusTag}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              {/* Textbook Explanation Callout when answer is revealed */}
              {screenState === 'SHOW_ANSWER' && currentQ.explanation && (
                <motion.div
                  initial={enableSpring ? { opacity: 0, y: 12 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  className={`mb-6 p-5 sm:p-6 rounded-3xl shadow-sm ${appTheme.explanationBox}`}
                >
                  <div className={`text-sm font-black uppercase tracking-wider mb-2 flex items-center gap-2 ${
                    appTheme.isDark ? 'text-amber-300' : 'text-sky-700'
                  }`}>
                    <span>📘</span> Lời giải / Hướng dẫn chuẩn sách giáo khoa
                  </div>
                  <div className="text-base sm:text-lg lg:text-xl font-medium leading-relaxed">
                    <RichMathText text={currentQ.explanation} />
                  </div>
                </motion.div>
              )}

              {/* Action Bar (Lock Answer / Next Question) */}
              <div className={`mt-6 flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5 rounded-3xl ${appTheme.stageActionBar}`}>
                <div className="text-sm sm:text-base font-bold">
                  {screenState === 'SHOW_QUESTION' ? (
                    isLocking ? (
                      <span className="text-amber-500 flex items-center gap-2 animate-pulse">
                        <Sparkles size={18} /> Đang hồi hộp chốt đáp án...
                      </span>
                    ) : selectedAnswer !== null ? (
                      <span className={`flex items-center gap-2 font-extrabold ${appTheme.isDark ? 'text-amber-300' : 'text-blue-700'}`}>
                        🎯 Đã chọn đáp án {String.fromCharCode(65 + selectedAnswer)}! Bấm &quot;CHỐT ĐÁP ÁN&quot; bên phải:
                      </span>
                    ) : (
                      <span className={`flex items-center gap-2 ${appTheme.textSecondary}`}>
                        👉 Bấm chọn một phương án A, B, C, D rồi nhấn CHỐT ĐÁP ÁN:
                      </span>
                    )
                  ) : (
                    <span className={`flex items-center gap-2 font-extrabold ${appTheme.isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                      <CheckCircle2 size={18} /> Đã công bố kết quả câu hỏi!
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {screenState === 'SHOW_QUESTION' ? (
                    <button
                      onClick={handleRevealAnswer}
                      disabled={isLocking}
                      className="vts-cta-shimmer px-9 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-500 text-white rounded-2xl font-black text-lg sm:text-2xl flex items-center transition shadow-xl shadow-orange-500/35 transform hover:scale-105 active:scale-95 disabled:opacity-50 cursor-pointer"
                    >
                      CHỐT ĐÁP ÁN <Play fill="currentColor" size={22} className="ml-2" />
                    </button>
                  ) : (
                    <>
                      {!isLastQuestion ? (
                        <button
                          onClick={() => {
                            stopSpeaking();
                            stopFireworks();
                            stopCountdown();
                            setCurrentQIndex((c) => c + 1);
                            setScreenState('IDLE');
                          }}
                          className="vts-cta-shimmer px-9 py-4 bg-gradient-to-r from-sky-500 via-blue-600 to-cyan-600 hover:from-sky-400 hover:to-cyan-500 text-white rounded-2xl font-black text-lg sm:text-2xl flex items-center transition shadow-xl shadow-sky-500/35 transform hover:scale-105 active:scale-95 cursor-pointer"
                        >
                          CÂU TIẾP THEO <ArrowRight size={24} className="ml-2" />
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            stopSpeaking();
                            stopFireworks();
                            stopCountdown();
                            onBack();
                          }}
                          className="vts-cta-shimmer px-9 py-4 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white rounded-2xl font-black text-lg sm:text-2xl flex items-center transition shadow-xl shadow-emerald-500/35 transform hover:scale-105 active:scale-95 cursor-pointer"
                        >
                          KẾT THÚC BUỔI SINH HOẠT 🏆
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Required Footer Credit */}
      <footer className={`py-3 text-center text-sm font-semibold tracking-wide select-none z-30 shrink-0 backdrop-blur-sm ${appTheme.stageFooter}`}>
        Được phát triển bởi Thầy Trịnh Tuấn Kiệt
      </footer>
    </div>
  );
}
