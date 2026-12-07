import { useState, useRef, useEffect } from 'react';
import { 
  Question, 
  SelectionMode, 
  ClassSelectionConfig, 
  StudentItem, 
  ClassData,
  SavedSession,
  GradeConfigItem,
  ClassNamingStyle
} from '../types';
import { 
  Upload, 
  File, 
  Loader2, 
  Play, 
  Type, 
  Sparkles, 
  CheckCircle2, 
  Users, 
  Volume2, 
  RotateCcw,
  BookOpen,
  BookmarkPlus,
  FolderOpen,
  Save,
  Layers,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Wand2,
  Trash2,
  PlusCircle,
  CheckCircle,
  FileEdit,
  Cloud,
  CloudUpload,
  CloudDownload,
  LogOut,
  LogIn,
  FlaskConical
} from 'lucide-react';
import SchoolBanner from './SchoolBanner';
import AppearanceToolbar from './AppearanceToolbar';
import SavedSessionsModal from './SavedSessionsModal';
import SaveSessionDialog from './SaveSessionDialog';
import AIQuestionNormalizer from './AIQuestionNormalizer';
import RichMathText from './RichMathText';
import MathVisualRenderer from './MathVisualRenderer';
import { 
  getSavedSessions, 
  saveOrUpdateSession,
  pushSessionsToCloud,
  pullSessionsFromCloud
} from '../utils/sessionStorage';
import { parseFlexibleQuestions, formatQuestionsToManualText } from '../utils/questionParser';
import { STEM_TEXTBOOK_SAMPLE_QUESTIONS } from '../utils/stemSamples';
import { VoiceGenderPreference, speakQuestion, stopSpeaking, prefetchSpeech, buildMCQuestionScript } from '../utils/speechHelper';
import { playWinnerFanfare, playTick, playCorrectAnswerSound } from '../utils/soundFx';
import { auth, signOutUser, subscribeToUserSessions, ensureAuthUser } from '../lib/firebase';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useSchool } from '../context/SchoolContext';
import { useAppTheme } from '../context/ThemeContext';
import {
  CLASS_NAMING_OPTIONS,
  buildClassDataList,
  buildClassSelectionConfig,
  buildSampleStudentsText,
  formatClassName,
  formatGradeRangeLabel,
  groupGradesByLevel,
  resolveGradesForSchool,
} from '../utils/gradeConfig';

interface SetupScreenProps {
  onStart: (
    questions: Question[],
    selectionMode: SelectionMode,
    classConfig: ClassSelectionConfig,
    customStudents: StudentItem[],
    classesList: ClassData[],
    voicePref: VoiceGenderPreference
  ) => void;
}

const GRADE_ACCENT_STYLES = [
  {
    darkOn: 'bg-amber-500/15 border-amber-400/50',
    lightOn: 'bg-white border-amber-300 shadow-xs ring-1 ring-amber-300/50',
    checkbox: 'accent-amber-500',
    darkBadge: 'bg-amber-400/20 text-amber-200 border-amber-400/40',
    lightBadge: 'bg-amber-100 text-amber-900 border-amber-200',
  },
  {
    darkOn: 'bg-emerald-500/15 border-emerald-400/50',
    lightOn: 'bg-white border-emerald-300 shadow-xs ring-1 ring-emerald-300/50',
    checkbox: 'accent-emerald-500',
    darkBadge: 'bg-emerald-400/20 text-emerald-200 border-emerald-400/40',
    lightBadge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  },
  {
    darkOn: 'bg-purple-500/15 border-purple-400/50',
    lightOn: 'bg-white border-purple-300 shadow-xs ring-1 ring-purple-300/50',
    checkbox: 'accent-purple-500',
    darkBadge: 'bg-purple-400/20 text-purple-200 border-purple-400/40',
    lightBadge: 'bg-purple-100 text-purple-900 border-purple-200',
  },
  {
    darkOn: 'bg-sky-500/15 border-sky-400/50',
    lightOn: 'bg-white border-sky-300 shadow-xs ring-1 ring-sky-300/50',
    checkbox: 'accent-sky-500',
    darkBadge: 'bg-sky-400/20 text-sky-200 border-sky-400/40',
    lightBadge: 'bg-sky-100 text-sky-900 border-sky-200',
  },
  {
    darkOn: 'bg-rose-500/15 border-rose-400/50',
    lightOn: 'bg-white border-rose-300 shadow-xs ring-1 ring-rose-300/50',
    checkbox: 'accent-rose-500',
    darkBadge: 'bg-rose-400/20 text-rose-200 border-rose-400/40',
    lightBadge: 'bg-rose-100 text-rose-900 border-rose-200',
  },
];

export default function SetupScreen({ onStart }: SetupScreenProps) {
  const { school, setSchool } = useSchool();
  const { theme: appTheme } = useAppTheme();
  const activeSchoolId = school.schoolId;

  // Saved Sessions state — strictly scoped to activeSchoolId
  const [savedSessions, setSavedSessions] = useState<SavedSession[]>(() => getSavedSessions(activeSchoolId));
  const [activeSession, setActiveSession] = useState<SavedSession | null>(() => {
    const list = getSavedSessions(activeSchoolId);
    return list.length > 0 ? list[0] : null;
  });
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [isSaveNewModalOpen, setIsSaveNewModalOpen] = useState(false);
  const [sessionToast, setSessionToast] = useState<string | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(() => auth.currentUser);

  // Listen to Auth state and automatically pull ONLY this school's private cloud sessions
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setCurrentUser(u);
      if (u) {
        try {
          const res = await pullSessionsFromCloud(undefined, activeSchoolId);
          if (res.success && res.sessions.length > 0) {
            setSavedSessions(res.sessions);
            setActiveSession((curr) => curr || res.sessions[0]);
          }
        } catch (err) {
          console.warn('Auto cloud sync notice:', err);
        }
      }
    });
    return () => unsub();
  }, [activeSchoolId]);

  const handleGoogleLogout = async () => {
    try {
      await signOutUser();
      setCurrentUser(null);
      setSessionToast('Đã đăng xuất tài khoản.');
      setTimeout(() => setSessionToast(null), 3000);
    } catch (e: any) {
      console.error(e);
    }
  };

  // Fullscreen state & listener for SetupScreen
  const [isFullScreen, setIsFullScreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullScreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullScreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
      }
    } catch (err) {
      console.warn('Fullscreen toggle:', err);
    }
  };

  // AI Voice speech toggle - Default TRUE so questions are automatically read with energetic MC voice
  const [enableAiVoice, setEnableAiVoice] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('vts_auto_speak_ai') !== 'false';
    }
    return true;
  });

  // Real-time synchronization strictly isolated per schoolId
  useEffect(() => {
    let isMounted = true;

    // 1. Initial pull on startup to sync ONLY this school's sessions from Cloud Firestore
    const performInitialSync = async () => {
      try {
        await ensureAuthUser();
        const res = await pullSessionsFromCloud(undefined, activeSchoolId);
        if (isMounted && res.success && res.sessions.length > 0) {
          setSavedSessions(res.sessions);
          setActiveSession((current) => {
            if (!current) {
              const first = res.sessions[0];
              if (first.questions?.length > 0) {
                setQuestions(first.questions);
                setManualText(formatQuestionsToManualText(first.questions));
              }
              return first;
            }
            return current;
          });
        }
      } catch (e) {
        console.warn('Initial cloud sync notice:', e);
      }
    };
    performInitialSync();

    // 2. Real-time subscription scoped strictly to activeSchoolId
    let unsubSnapshot: (() => void) | null = null;
    try {
      unsubSnapshot = subscribeToUserSessions(
        auth.currentUser,
        (cloudSessions) => {
          if (!isMounted || cloudSessions.length === 0) return;
          setSavedSessions(cloudSessions);
          setActiveSession((current) => {
            if (!current) {
              const first = cloudSessions[0];
              if (first.questions?.length > 0) {
                setQuestions(first.questions);
                setManualText(formatQuestionsToManualText(first.questions));
              }
              return first;
            }
            const matched = cloudSessions.find((s) => s.id === current.id);
            return matched || current;
          });
        },
        (err) => {
          console.warn('Realtime subscription notice:', err);
        },
        activeSchoolId
      );
    } catch (err) {
      console.warn('Realtime sync setup notice:', err);
    }

    return () => {
      isMounted = false;
      if (unsubSnapshot) unsubSnapshot();
    };
  }, [activeSchoolId]);

  // Tab for Questions: Normalize (AI) vs Manual vs AI Prompt
  const [isQuestionsExpanded, setIsQuestionsExpanded] = useState(true);
  const [qTab, setQTab] = useState<'normalize' | 'manual' | 'ai'>('manual');
  const [manualText, setManualText] = useState(() => {
    const list = getSavedSessions(activeSchoolId);
    if (list.length > 0 && list[0].questions?.length > 0) {
      return formatQuestionsToManualText(list[0].questions);
    }
    return '';
  });
  const [questions, setQuestions] = useState<Question[]>(() => {
    const list = getSavedSessions(activeSchoolId);
    if (list.length > 0 && list[0].questions?.length > 0) {
      return list[0].questions;
    }
    return [];
  });

  // Handle questions produced by AI Question Normalizer
  const handleApplyNormalizedQuestions = (formattedText: string, questionsList: Question[]) => {
    setManualText(formattedText);
    setQuestions(questionsList);
    setSessionToast(`Đã chuẩn hóa và nạp thành công ${questionsList.length} câu hỏi vào hệ thống!`);
    setTimeout(() => setSessionToast(null), 4000);
    // Prefetch only the opening question audio for 0ms simultaneous playback without exhausting API quotas
    if (questionsList.length > 0) {
      const script = buildMCQuestionScript(0, questionsList[0].question, questionsList[0].options);
      prefetchSpeech(script, { genderPreference: voicePref, questionIndex: 0 });
    }
  };

  // AI Generation State
  const [prompt, setPrompt] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Selection Mode: Class+STT vs Named Students
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('class_stt');

  // Dynamic Class Selection Config driven by active school's level & grade setup
  const [gradeConfigs, setGradeConfigs] = useState<GradeConfigItem[]>(() =>
    resolveGradesForSchool(school)
  );
  const [classNaming, setClassNaming] = useState<ClassNamingStyle>(
    school.classNaming || 'A_NUM'
  );
  const [maxSTT, setMaxSTT] = useState(40);
  const [isEditingClassCounts, setIsEditingClassCounts] = useState(false);

  // Sync grade list whenever school level / profile changes
  useEffect(() => {
    setGradeConfigs(resolveGradesForSchool(school));
    setClassNaming(school.classNaming || 'A_NUM');
  }, [school.schoolId, school.schoolLevel]);

  const persistSchoolGrades = (nextGrades: GradeConfigItem[], nextNaming: ClassNamingStyle) => {
    setSchool({
      ...school,
      gradeConfigs: nextGrades,
      classNaming: nextNaming,
    });
  };

  const toggleGradeEnabled = (gradeNum: number, enabled: boolean) => {
    setGradeConfigs((prev) => {
      const next = prev.map((g) =>
        g.grade === gradeNum
          ? {
              ...g,
              enabled,
              classCount: enabled && g.classCount === 0 ? 1 : g.classCount,
            }
          : g
      );
      return next;
    });
  };

  const updateGradeClassCount = (gradeNum: number, rawCount: number) => {
    const safeCount = Math.max(0, Math.min(30, Number.isFinite(rawCount) ? Math.round(rawCount) : 0));
    setGradeConfigs((prev) => {
      const next = prev.map((g) =>
        g.grade === gradeNum
          ? { ...g, classCount: safeCount, enabled: safeCount > 0 ? g.enabled || true : false }
          : g
      );
      persistSchoolGrades(next, classNaming);
      return next;
    });
  };

  const handleClassNamingChange = (nextNaming: ClassNamingStyle) => {
    setClassNaming(nextNaming);
    persistSchoolGrades(gradeConfigs, nextNaming);
  };

  // Named Students state (defaults match active school's real grades)
  const [namedStudentsText, setNamedStudentsText] = useState(() =>
    buildSampleStudentsText(resolveGradesForSchool(school), school.classNaming || 'A_NUM')
  );

  // AI Voice preference - Persisted in localStorage so preferred MC voice is consistent everywhere
  const [voicePref, setVoicePref] = useState<VoiceGenderPreference>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('vts_voice_preference');
      if (stored) return stored as VoiceGenderPreference;
    }
    return 'aoede';
  });

  const handleSelectVoice = (pref: VoiceGenderPreference) => {
    setVoicePref(pref);
    if (typeof window !== 'undefined') {
      localStorage.setItem('vts_voice_preference', pref);
    }
    if (questions && questions.length > 0) {
      const fullScript = buildMCQuestionScript(0, questions[0].question, questions[0].options);
      prefetchSpeech(fullScript, { genderPreference: pref, questionIndex: 0 });
    }
  };

  const [isTestingVoice, setIsTestingVoice] = useState(false);

  // Fullscreen preference for presentation
  const [startInFullScreen, setStartInFullScreen] = useState(true);

  // Auto pre-fetch first question audio in background for 0ms simultaneous voice playback
  useEffect(() => {
    if (questions && questions.length > 0) {
      const fullScript = buildMCQuestionScript(0, questions[0].question, questions[0].options);
      prefetchSpeech(fullScript, { genderPreference: voicePref, questionIndex: 0 });
    }
  }, [questions, voicePref]);

  // Load a saved thematic session
  const loadSession = (session: SavedSession) => {
    setActiveSession(session);
    setQuestions(session.questions);
    setManualText(formatQuestionsToManualText(session.questions));
    setSelectionMode(session.selectionMode || 'class_stt');
    if (session.classConfig) {
      setGradeConfigs(resolveGradesForSchool(school, session.classConfig));
      if (session.classConfig.classNaming) {
        setClassNaming(session.classConfig.classNaming);
      }
      setMaxSTT(session.classConfig.maxSTT || 40);
    }
    if (session.voicePref) {
      setVoicePref(session.voicePref as VoiceGenderPreference);
    }
    setSessionToast(`Đã nạp chuyên đề: "${session.title}" (${session.questions.length} câu hỏi)`);
    setTimeout(() => setSessionToast(null), 3500);
    setIsSessionModalOpen(false);
  };

  // Helper to parse questions safely from text
  const parseQuestionsFromText = (text: string): Question[] => {
    const { questions: parsed } = parseFlexibleQuestions(text);
    return parsed;
  };

  // Create a brand new session from scratch
  const handleCreateNewSession = () => {
    setActiveSession(null);
    setQuestions([]);
    setManualText('');
    setIsQuestionsExpanded(true);
    setQTab('manual');
    setIsSaveNewModalOpen(true);
  };

  // Save current questions and settings as a new thematic session
  const handleSaveCurrentAsNew = (title: string, description: string) => {
    let curQs = questions;
    if (curQs.length === 0 && manualText.trim()) {
      curQs = parseQuestionsFromText(manualText);
      if (curQs.length > 0) setQuestions(curQs);
    }

    if (curQs.length === 0) {
      alert('Vui lòng chuẩn bị ít nhất 1 câu hỏi hợp lệ trước khi lưu chuyên đề.');
      return;
    }

    const newSess: SavedSession = {
      id: 'sess_' + Date.now(),
      schoolId: activeSchoolId,
      title,
      description,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      questions: curQs,
      selectionMode,
      classConfig: buildClassSelectionConfig(gradeConfigs, maxSTT, classNaming, school.schoolLevel),
      voicePref,
    };

    const updated = saveOrUpdateSession(newSess, activeSchoolId);
    setSavedSessions(updated);
    setActiveSession(newSess);
    setSessionToast(`Đã lưu thành công chuyên đề: "${title}" (Đang đồng bộ kho riêng của trường...)`);
    pushSessionsToCloud(updated, undefined, activeSchoolId).then(() => {
      setSessionToast(`Đã lưu & đồng bộ chuyên đề "${title}" lên kho đám mây riêng của ${school.fullName}!`);
    }).catch(() => {});
    setTimeout(() => setSessionToast(null), 3500);
  };

  // Update existing active session
  const handleUpdateCurrentSession = () => {
    if (!activeSession) {
      setIsSaveNewModalOpen(true);
      return;
    }

    let curQs = questions;
    if (curQs.length === 0 && manualText.trim()) {
      curQs = parseQuestionsFromText(manualText);
      if (curQs.length > 0) setQuestions(curQs);
    }

    const updatedSession: SavedSession = {
      ...activeSession,
      schoolId: activeSchoolId,
      questions: curQs.length > 0 ? curQs : activeSession.questions,
      selectionMode,
      classConfig: buildClassSelectionConfig(gradeConfigs, maxSTT, classNaming, school.schoolLevel),
      voicePref,
      updatedAt: Date.now(),
    };

    const updated = saveOrUpdateSession(updatedSession, activeSchoolId);
    setSavedSessions(updated);
    setActiveSession(updatedSession);
    setSessionToast(`Đã cập nhật chuyên đề: "${activeSession.title}" (Đang đồng bộ kho riêng...)`);
    pushSessionsToCloud(updated, undefined, activeSchoolId).then(() => {
      setSessionToast(`Đã lưu thay đổi & đồng bộ chuyên đề "${activeSession.title}" lên đám mây!`);
    }).catch(() => {});
    setTimeout(() => setSessionToast(null), 3500);
  };

  // Quick manual trigger for cloud sync: Bi-directional synchronization strictly for this school
  const handleQuickCloudSync = async () => {
    setIsCloudSyncing(true);
    setSessionToast(`Đang đồng bộ kho dữ liệu riêng của ${school.fullName}...`);
    try {
      const currentList = getSavedSessions(activeSchoolId);
      if (currentList.length > 0) {
        await pushSessionsToCloud(currentList, undefined, activeSchoolId).catch(() => {});
      }

      const res = await pullSessionsFromCloud(undefined, activeSchoolId);
      if (res.success && res.sessions.length > 0) {
        setSavedSessions(res.sessions);
        setSessionToast(res.message);
        if (!activeSession) {
          loadSession(res.sessions[0]);
        }
      } else if (currentList.length > 0) {
        const pushRes = await pushSessionsToCloud(currentList, undefined, activeSchoolId);
        setSessionToast(pushRes.message);
      } else {
        setSessionToast(res.message);
      }
    } catch (e: any) {
      setSessionToast(`Lỗi đồng bộ: ${e.message || e}`);
    } finally {
      setIsCloudSyncing(false);
      setTimeout(() => setSessionToast(null), 4500);
    }
  };

  // Parse questions from manual textarea with instant visual feedback and audio prefetch
  const handleConfirmManualQuestions = () => {
    if (!manualText.trim()) {
      alert('Vui lòng dán hoặc nhập nội dung câu hỏi vào khung bên dưới.');
      return;
    }

    const { questions: parsed } = parseFlexibleQuestions(manualText);
    if (parsed.length === 0) {
      alert(
        'Không thể nhận diện câu hỏi từ văn bản vừa dán. Thầy cô vui lòng kiểm tra:\n' +
        '• Mỗi câu có số thứ tự (Câu 1: hoặc 1.)\n' +
        '• Có các phương án A, B, C, D\n' +
        '• Có dòng "Đáp án: [A/B/C/D]"\n\n' +
        'Hoặc bấm tab "⚡ AI Chuẩn Hóa (.doc, PDF, Ảnh)" để AI tự động cấu trúc lại đề!'
      );
      return;
    }

    setQuestions(parsed);
    setManualText(formatQuestionsToManualText(parsed));
    setSessionToast(`✅ Đã phân tích & nạp thành công ${parsed.length} câu hỏi vào hệ thống!`);
    setTimeout(() => setSessionToast(null), 4000);

    // Prefetch only the opening question to conserve quota
    if (parsed.length > 0) {
      const script = buildMCQuestionScript(0, parsed[0].question, parsed[0].options);
      prefetchSpeech(script, { genderPreference: voicePref, questionIndex: 0 });
    }
  };

  // Load 2 sample test questions
  const handleLoadSampleQuestions = () => {
    const sample = `Câu 1: Nữ anh hùng lực lượng vũ trang nhân dân Võ Thị Sáu sinh năm bao nhiêu?
A. 1930
B. 1933
C. 1935
D. 1940
Đáp án: B

Câu 2: Đất Đỏ - quê hương của nữ anh hùng Võ Thị Sáu thuộc tỉnh nào ngày nay?
A. Đồng Nai
B. Bình Dương
C. Bà Rịa - Vũng Tàu
D. Tây Ninh
Đáp án: C`;

    setManualText(sample);
    const { questions: parsed } = parseFlexibleQuestions(sample);
    setQuestions(parsed);
    setSessionToast('Đã nạp mẫu 2 câu trắc nghiệm chuẩn!');
    setTimeout(() => setSessionToast(null), 3000);
  };

  // Load 10 textbook-standard STEM questions (Math, Physics, Chemistry + all 9 diagram types)
  const handleLoadStemSamples = () => {
    setQuestions(STEM_TEXTBOOK_SAMPLE_QUESTIONS);
    setManualText(formatQuestionsToManualText(STEM_TEXTBOOK_SAMPLE_QUESTIONS));
    setSessionToast(
      `Đã nạp ${STEM_TEXTBOOK_SAMPLE_QUESTIONS.length} câu mẫu Toán - Lý - Hóa chuẩn SGK (đồ thị, bảng biến thiên, bảng xét dấu, bảng thống kê, hình học phẳng/không gian, diện tích & thể tích)!`
    );
    setTimeout(() => setSessionToast(null), 4500);
    if (STEM_TEXTBOOK_SAMPLE_QUESTIONS.length > 0) {
      const first = STEM_TEXTBOOK_SAMPLE_QUESTIONS[0];
      const script = buildMCQuestionScript(0, first.question, first.options);
      prefetchSpeech(script, { genderPreference: voicePref, questionIndex: 0 });
    }
  };

  const handleGenerateQuestions = async () => {
    setIsGenerating(true);
    try {
      const formData = new FormData();
      if (prompt) formData.append('prompt', prompt);
      if (file) formData.append('file', file);

      const res = await fetch('/api/generate-questions', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) throw new Error('Failed to generate');
      const data = await res.json();
      setQuestions(data);
      setManualText(formatQuestionsToManualText(data));
      setQTab('manual');
      setSessionToast(`AI đã tạo thành công ${data.length} câu hỏi chuẩn SGK!`);
      setTimeout(() => setSessionToast(null), 4000);
    } catch (e) {
      setSessionToast('Có lỗi khi tạo câu hỏi qua AI. Thầy cô có thể dùng tab Dán Câu Hỏi Chuẩn bên cạnh.');
      setTimeout(() => setSessionToast(null), 4000);
      console.error(e);
    } finally {
      setIsGenerating(false);
    }
  };

  // Generate class list based on active school's selected grades & class counts
  const buildClasses = (): ClassData[] => {
    return buildClassDataList(gradeConfigs, maxSTT, classNaming);
  };

  // Parse custom named students
  const parseNamedStudents = (): StudentItem[] => {
    const lines = namedStudentsText.split('\n').map(l => l.trim()).filter(l => l);
    const result: StudentItem[] = [];

    lines.forEach((line, idx) => {
      // Formats: "Nguyễn Văn A - 10A1" or "10A1: Nguyễn Văn A"
      if (line.includes('-')) {
        const parts = line.split('-');
        result.push({
          id: String(idx + 1),
          name: parts[0].trim(),
          className: parts[1] ? parts[1].trim() : school.shortCode,
        });
      } else if (line.includes(':')) {
        const parts = line.split(':');
        const cName = parts[0].trim();
        const names = parts[1].split(',').map(n => n.trim()).filter(n => n);
        names.forEach(n => {
          result.push({
            id: String(result.length + 1),
            name: n,
            className: cName,
          });
        });
      } else {
        result.push({
          id: String(idx + 1),
          name: line,
          className: school.isDefaultVTS ? 'THPT VTS' : school.shortCode,
        });
      }
    });

    return result;
  };

  const handleTestVoice = () => {
    if (isTestingVoice) {
      stopSpeaking();
      setIsTestingVoice(false);
      return;
    }

    setIsTestingVoice(true);
    const testText = school.isDefaultVTS
      ? 'Chào mừng toàn thể quý thầy cô cùng các bạn học sinh Trường Trung Học Phổ Thông Võ Thị Sáu đến với buổi sinh hoạt chuyên đề ngày hôm nay! Chúc các bạn sẽ có những giây phút thật hào hứng và trả lời thật xuất sắc nhé!'
      : `${school.welcomeMessage} Chúc các bạn sẽ có những giây phút thật hào hứng và trả lời thật xuất sắc nhé!`;
    speakQuestion(testText, {
      genderPreference: voicePref,
      questionIndex: 0,
      rate: 1.12,
      onStart: () => setIsTestingVoice(true),
      onEnd: () => setIsTestingVoice(false),
      onError: () => setIsTestingVoice(false),
    });
  };

  const handleStart = () => {
    // 1. Ensure latest questions are captured from manualText or state
    let currentQuestions = [...questions];

    if (manualText.trim()) {
      const { questions: freshlyParsed } = parseFlexibleQuestions(manualText);
      if (freshlyParsed.length > 0) {
        currentQuestions = freshlyParsed;
        setQuestions(freshlyParsed);
      }
    }

    if (currentQuestions.length === 0) {
      alert('Chưa có câu hỏi nào trong hệ thống! Thầy cô vui lòng dán nội dung câu hỏi hoặc chuẩn hóa bằng AI trước khi bắt đầu.');
      setIsQuestionsExpanded(true);
      setQTab('manual');
      return;
    }

    // 2. Validate selection mode
    const classesList = buildClasses();
    if (selectionMode === 'class_stt') {
      if (classesList.length === 0) {
        const gradeLabels = gradeConfigs.map((g) => `Khối ${g.grade}`).join(', ');
        alert(`Vui lòng tích chọn ít nhất một khối lớp có số lớp lớn hơn 0 (${gradeLabels}).`);
        return;
      }
    } else {
      const parsedStudents = parseNamedStudents();
      if (parsedStudents.length === 0) {
        alert('Vui lòng nhập ít nhất 1 học sinh trong danh sách tên.');
        return;
      }
    }

    const customStudents = parseNamedStudents();

    // Trigger Fullscreen on direct user click for best projector experience
    if (startInFullScreen && !document.fullscreenElement) {
      try {
        document.documentElement.requestFullscreen().catch(() => {});
      } catch {}
    }

    onStart(
      currentQuestions,
      selectionMode,
      buildClassSelectionConfig(gradeConfigs, maxSTT, classNaming, school.schoolLevel),
      customStudents,
      classesList,
      voicePref
    );
  };

  // Dynamic stats & preview helpers
  const totalClassesCount = gradeConfigs.reduce(
    (sum, g) => sum + (g.enabled ? g.classCount : 0),
    0
  );
  const allGradesSelected =
    gradeConfigs.length > 0 && gradeConfigs.every((g) => g.enabled && g.classCount > 0);
  const stageGroups = groupGradesByLevel(gradeConfigs);
  const sampleFirstGrade =
    gradeConfigs.find((g) => g.enabled && g.classCount > 0)?.grade ??
    gradeConfigs[0]?.grade ??
    10;
  const sampleFirstClass = formatClassName(sampleFirstGrade, 1, classNaming);
  const sampleNamedPlaceholder = buildSampleStudentsText(gradeConfigs, classNaming)
    .split('\n')
    .slice(0, 3)
    .join('\n');

  return (
    <div className="w-full max-w-[1720px] mx-auto p-3 sm:p-6 lg:p-8 py-4 sm:py-6">
      {/* School Header Banner with Fullscreen Toggle Button */}
      <SchoolBanner 
        onToggleFullscreen={toggleFullScreen} 
        isFullScreen={isFullScreen} 
      />

      {/* Visual Style, Font Size & Classroom Effects Studio Bar */}
      <AppearanceToolbar variant="bar" />

      {/* Thematic Assembly Session Selector & Management Bar */}
      <div className={`my-5 rounded-3xl p-4 sm:p-5 transition-all flex flex-col gap-3.5 ${appTheme.cardSurface}`}>
        {/* Top Info & Action Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-red-600 via-rose-600 to-amber-600 text-white flex items-center justify-center font-black shadow-sm shrink-0">
              <BookOpen size={24} className="text-amber-200" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className={`text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border ${
                  appTheme.isDark
                    ? 'bg-amber-400/15 text-amber-300 border-amber-400/35'
                    : 'bg-rose-50 text-red-700 border-rose-200'
                }`}>
                  {school.isDefaultVTS ? 'Chuyên Đề Của Thầy Cô' : `Kho Riêng · ${school.shortCode}`}
                </span>
                <span className={`text-sm font-bold flex items-center gap-1 ${appTheme.textSecondary}`}>
                  · <span className={`font-black ${appTheme.isDark ? 'text-amber-300' : 'text-red-600'}`}>{questions.length}</span> câu hỏi đã nạp
                </span>
              </div>
              <h3 className={`text-lg sm:text-xl font-black truncate mt-0.5 ${appTheme.textPrimary}`}>
                {activeSession ? activeSession.title : 'Chuyên Đề Mới (Đang soạn thảo)'}
              </h3>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              onClick={handleCreateNewSession}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition flex items-center gap-1.5 active:scale-95 shadow-2xs border cursor-pointer ${
                appTheme.isDark
                  ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border-sky-400/35'
                  : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
              }`}
              title="Tạo mới một chuyên đề và đặt tên theo ý muốn"
            >
              <PlusCircle size={16} /> <span>+ Tạo Chuyên Đề Mới</span>
            </button>

            {activeSession && (
              <button
                onClick={handleUpdateCurrentSession}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold transition flex items-center gap-1.5 active:scale-95 border shadow-2xs cursor-pointer ${
                  appTheme.isDark
                    ? 'bg-white/10 hover:bg-white/20 text-slate-100 border-white/20'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                }`}
                title="Lưu các câu hỏi vừa sửa vào chuyên đề này"
              >
                <Save size={16} className="text-emerald-500" /> <span>Lưu Thay Đổi</span>
              </button>
            )}

            <button
              onClick={() => setIsSaveNewModalOpen(true)}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition flex items-center gap-1.5 active:scale-95 border shadow-2xs cursor-pointer ${
                appTheme.isDark
                  ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-rose-400/35'
                  : 'bg-rose-50 hover:bg-rose-100 text-red-700 border-red-200'
              }`}
              title="Lưu bộ câu hỏi hiện tại thành một chuyên đề mới"
            >
              <BookmarkPlus size={16} /> <span>Lưu Chuyên Đề</span>
            </button>

            <button
              onClick={() => setIsSessionModalOpen(true)}
              className="px-4 py-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white rounded-xl text-sm font-black transition flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
              title="Mở danh sách các chuyên đề thầy cô đã lưu"
            >
              <FolderOpen size={16} className="text-amber-300" /> <span>Kho Chuyên Đề ({savedSessions.length})</span>
            </button>

            <button
              onClick={handleQuickCloudSync}
              disabled={isCloudSyncing}
              className="px-4 py-2 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white rounded-xl text-sm font-bold transition flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
              title="Đồng bộ tự động các chuyên đề & câu hỏi qua Đám Mây máy chủ (không cần đăng nhập)"
            >
              <Cloud size={16} className={isCloudSyncing ? "animate-spin text-sky-200" : "text-sky-200"} />
              <span>{isCloudSyncing ? "Đang Đồng Bộ..." : "Đồng Bộ Đám Mây"}</span>
            </button>

            {currentUser ? (
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-2xs border ${
                appTheme.isDark
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-300'
              }`}>
                <span className="max-w-[140px] truncate" title={currentUser.email || ''}>
                  {currentUser.email}
                </span>
                <button
                  onClick={handleGoogleLogout}
                  className="p-1 hover:bg-emerald-500/20 rounded transition cursor-pointer"
                  title="Đăng xuất tài khoản này"
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Quick-Pick Thematic Buttons for Super Fast Switch */}
        <div className={`pt-3 border-t flex items-center gap-2 flex-wrap ${appTheme.borderSubtle}`}>
          <span className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${appTheme.textSecondary}`}>
            <Layers size={14} /> Nhanh:
          </span>
          {savedSessions.length === 0 ? (
            <span className={`text-sm italic ${appTheme.textSecondary}`}>
              Chưa có chuyên đề lưu trữ • Thầy cô tự nạp câu hỏi và bấm &quot;Lưu Chuyên Đề&quot; để lưu trữ lại cho các buổi sau.
            </span>
          ) : (
            savedSessions.slice(0, 5).map((sess, idx) => {
              const isSelected = activeSession?.id === sess.id;
              return (
                <button
                  key={sess.id}
                  onClick={() => loadSession(sess)}
                  className={`px-3 py-1.5 rounded-xl text-sm font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-rose-600 text-white shadow-xs ring-1 ring-red-400'
                      : appTheme.isDark
                      ? 'bg-white/10 hover:bg-white/20 text-slate-200'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <span>{sess.title.split(':')[0] || `Chuyên đề ${idx + 1}`}</span>
                  {isSelected && <CheckCircle2 size={14} className="text-amber-300" />}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Session Toast Notification */}
      {sessionToast && (
        <div className="mb-5 p-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl font-bold text-sm sm:text-base shadow-lg flex items-center gap-2.5">
          <CheckCircle2 size={20} className="text-amber-300 shrink-0" />
          <span>{sessionToast}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Left Column: Question Configuration (7 cols) */}
        <div className={`lg:col-span-7 rounded-3xl overflow-hidden flex flex-col transition-all ${appTheme.cardSurface}`}>
          {/* Clickable Header for Collapsible Question Prep */}
          <div 
            onClick={() => setIsQuestionsExpanded(!isQuestionsExpanded)}
            className={`p-5 flex items-center justify-between gap-4 cursor-pointer transition-colors select-none ${appTheme.cardHeaderBg}`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center font-black shadow-sm shrink-0">
                <BookOpen size={24} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className={`text-lg sm:text-xl font-black flex items-center gap-1.5 ${appTheme.textPrimary}`}>
                    1. Chuẩn Bị Bộ Câu Hỏi
                  </h2>
                  <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-lg border flex items-center gap-1 ${
                    appTheme.isDark
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
                      : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  }`}>
                    <CheckCircle2 size={14} /> {questions.length} câu hỏi sẵn sàng
                  </span>
                </div>
                <p className={`text-sm mt-0.5 truncate ${appTheme.textSecondary}`}>
                  {isQuestionsExpanded 
                    ? 'Bấm để thu gọn lại phần chuẩn bị câu hỏi' 
                    : 'Đang thu gọn • Bấm vào đây để mở rộng soạn thảo hoặc chuẩn hóa bằng AI'}
                </p>
              </div>
            </div>

            {/* Header Right Action & Toggle */}
            <div className="flex items-center gap-2 shrink-0">
              {!isQuestionsExpanded && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQTab('normalize');
                    setIsQuestionsExpanded(true);
                  }}
                  className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-sm font-black rounded-xl shadow-xs hover:from-purple-700 hover:to-indigo-700 transition cursor-pointer"
                >
                  <Sparkles size={15} className="text-amber-300" />
                  <span>AI Chuẩn Hóa</span>
                </button>
              )}

              <button
                type="button"
                className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition flex items-center gap-1 cursor-pointer ${
                  appTheme.isDark
                    ? 'bg-white/10 text-slate-100 border-white/20 hover:bg-white/20'
                    : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50 shadow-2xs'
                }`}
              >
                {isQuestionsExpanded ? (
                  <>
                    <span>Thu gọn</span>
                    <ChevronUp size={16} />
                  </>
                ) : (
                  <>
                    <span>Mở rộng</span>
                    <ChevronDown size={16} />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Expanded Question Configuration Area */}
          {isQuestionsExpanded && (
            <div className="flex flex-col flex-1">
              {/* Question Feature Navigation Tabs */}
              <div className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 ${appTheme.borderSubtle}`}>
                <div className={`flex p-1 rounded-2xl flex-wrap gap-1 ${appTheme.tabTrack}`}>
                  <button
                    onClick={() => setQTab('normalize')}
                    className={`px-4 py-2 rounded-xl text-sm font-black transition flex items-center gap-1.5 cursor-pointer ${
                      qTab === 'normalize'
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-sm'
                        : appTheme.tabInactive
                    }`}
                  >
                    <Sparkles size={15} className={qTab === 'normalize' ? 'text-amber-300' : 'text-purple-500'} />
                    <span>AI Chuẩn Hóa (.doc, PDF, Ảnh)</span>
                  </button>

                  <button
                    onClick={() => setQTab('manual')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition flex items-center gap-1.5 cursor-pointer ${
                      qTab === 'manual'
                        ? appTheme.tabActive
                        : appTheme.tabInactive
                    }`}
                  >
                    <Type size={15} />
                    <span>Dán Câu Hỏi Chuẩn</span>
                  </button>

                  <button
                    onClick={() => setQTab('ai')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition flex items-center gap-1.5 cursor-pointer ${
                      qTab === 'ai'
                        ? appTheme.tabActive
                        : appTheme.tabInactive
                    }`}
                  >
                    <Wand2 size={15} />
                    <span>AI Tạo Đề Mới</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsQuestionsExpanded(false)}
                  className={`text-sm font-semibold flex items-center gap-1 transition cursor-pointer hover:underline ${appTheme.textSecondary}`}
                >
                  <span>Thu gọn phần này</span>
                  <ChevronUp size={15} />
                </button>
              </div>

              {/* Tab Content */}
              <div className="p-5 flex-1 flex flex-col">
                {/* TAB 1: AI Question Normalizer */}
                {qTab === 'normalize' && (
                  <AIQuestionNormalizer
                    onApplyQuestions={handleApplyNormalizedQuestions}
                  />
                )}

                {/* TAB 2: Manual Textarea */}
                {qTab === 'manual' && (
                  <div className="flex flex-col flex-1">
                    <div className="flex items-center justify-between mb-2.5 flex-wrap gap-2">
                      <label className={`text-sm font-extrabold uppercase tracking-wide flex items-center gap-2 ${appTheme.textPrimary}`}>
                        <FileEdit size={16} className={appTheme.isDark ? 'text-amber-300' : 'text-sky-600'} />
                        Danh sách câu hỏi &amp; đáp án
                      </label>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={handleLoadStemSamples}
                          className={`text-sm font-bold px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition cursor-pointer ${
                            appTheme.isDark
                              ? 'bg-indigo-500/25 text-indigo-200 border-indigo-400/40 hover:bg-indigo-500/35'
                              : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                          }`}
                          title="Nạp 10 câu mẫu Toán - Lý - Hóa chuẩn SGK kèm đồ thị, bảng biến thiên, bảng xét dấu, thống kê, hình học và thể tích"
                        >
                          <FlaskConical size={15} /> Mẫu Toán-Lý-Hóa (SGK)
                        </button>
                        <button
                          type="button"
                          onClick={handleLoadSampleQuestions}
                          className={`text-sm font-semibold px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition cursor-pointer ${
                            appTheme.isDark
                              ? 'bg-sky-500/20 text-sky-200 border-sky-400/35 hover:bg-sky-500/30'
                              : 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100'
                          }`}
                        >
                          <RotateCcw size={14} /> Nạp mẫu 2 câu
                        </button>
                        {manualText && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm('Thầy cô có chắc muốn xóa sạch nội dung khung soạn thảo?')) {
                                setManualText('');
                                setQuestions([]);
                              }
                            }}
                            className={`text-sm font-semibold px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition cursor-pointer ${
                              appTheme.isDark
                                ? 'bg-rose-500/20 text-rose-200 border-rose-400/35 hover:bg-rose-500/30'
                                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                            }`}
                          >
                            <Trash2 size={14} /> Xóa khung
                          </button>
                        )}
                      </div>
                    </div>

                    <textarea
                      className={`w-full flex-1 border rounded-2xl p-4 focus:ring-4 outline-none resize-none font-mono text-sm sm:text-base leading-relaxed min-h-[210px] transition ${appTheme.inputSurface}`}
                      value={manualText}
                      onChange={(e) => setManualText(e.target.value)}
                      placeholder="Dán câu hỏi của thầy cô vào đây (Hỗ trợ nhiều kiểu đánh số 1., Câu 1:, A., A/ ...):

Câu 1: Thủ đô của nước Cộng hòa Xã hội Chủ nghĩa Việt Nam là gì?
A. Thành phố Hồ Chí Minh
B. Hà Nội
C. Đà Nẵng
D. Cần Thơ
Đáp án: B"
                    />

                    <div className="mt-3.5 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleConfirmManualQuestions}
                        className="flex-1 bg-gradient-to-r from-sky-500 via-indigo-600 to-purple-600 text-white py-3.5 rounded-2xl font-black hover:from-sky-600 hover:via-indigo-700 hover:to-purple-700 transition shadow-md flex items-center justify-center gap-2 active:scale-98 text-base cursor-pointer"
                      >
                        <CheckCircle2 size={20} className="text-amber-300" />
                        <span>Phân Tích &amp; Xác Nhận Câu Hỏi</span>
                      </button>
                    </div>

                    {/* Live Parsed Question Cards list */}
                    {questions.length > 0 && (
                      <div className={`mt-5 pt-4 border-t ${appTheme.borderSubtle}`}>
                        <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
                          <div className={`text-sm font-extrabold uppercase tracking-wider ${appTheme.textPrimary}`}>
                            Danh sách {questions.length} câu hỏi đã nạp vào máy
                          </div>
                          <span className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${
                            appTheme.isDark
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            Sẵn sàng trình chiếu
                          </span>
                        </div>

                        <div className="max-h-[440px] overflow-y-auto space-y-3.5 pr-1 custom-scrollbar">
                          {questions.map((q, qIndex) => {
                            const letters = ['A', 'B', 'C', 'D'];
                            return (
                              <div
                                key={qIndex}
                                className={`p-4 rounded-2xl transition text-sm relative group ${appTheme.subSurface}`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className={`font-bold leading-relaxed text-sm sm:text-base ${appTheme.textPrimary}`}>
                                    <span className={`inline-block px-2 py-0.5 font-black rounded-lg mr-2 text-xs ${
                                      appTheme.isDark
                                        ? 'bg-amber-400 text-slate-950'
                                        : 'bg-sky-100 text-sky-900'
                                    }`}>
                                      Câu {qIndex + 1}
                                    </span>
                                    <RichMathText text={q.question} inline />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = questions.filter((_, i) => i !== qIndex);
                                      setQuestions(next);
                                      setManualText(formatQuestionsToManualText(next));
                                    }}
                                    className="text-slate-400 hover:text-rose-500 p-1.5 opacity-70 group-hover:opacity-100 transition shrink-0 cursor-pointer"
                                    title="Xóa câu này"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>

                                {q.visual && (
                                  <div className="mt-3">
                                    <MathVisualRenderer visual={q.visual} compact />
                                  </div>
                                )}

                                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {q.options.map((opt, oIndex) => {
                                    const isCorrect = q.correctAnswer === oIndex;
                                    return (
                                      <div
                                        key={oIndex}
                                        className={`px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-2 transition border ${
                                          isCorrect
                                            ? appTheme.isDark
                                              ? 'bg-emerald-500/25 text-emerald-100 border-emerald-400/50 font-bold'
                                              : 'bg-emerald-50 text-emerald-950 border-emerald-300 font-bold'
                                            : appTheme.isDark
                                            ? 'bg-white/5 text-slate-200 border-white/15'
                                            : 'bg-white text-slate-800 border-slate-200'
                                        }`}
                                      >
                                        <span
                                          className={`w-6 h-6 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                                            isCorrect
                                              ? 'bg-emerald-600 text-white'
                                              : appTheme.isDark
                                              ? 'bg-white/15 text-slate-100'
                                              : 'bg-slate-200 text-slate-800'
                                          }`}
                                        >
                                          {letters[oIndex]}
                                        </span>
                                        <span className="break-words leading-snug">
                                          <RichMathText text={opt} inline />
                                        </span>
                                        {isCorrect && <CheckCircle size={15} className="text-emerald-500 ml-auto shrink-0" />}
                                      </div>
                                    );
                                  })}
                                </div>

                                {q.explanation && (
                                  <div className={`mt-2.5 px-3 py-2 rounded-xl text-sm border ${
                                    appTheme.isDark
                                      ? 'bg-sky-500/15 border-sky-400/30 text-sky-100'
                                      : 'bg-sky-50/80 border-sky-200 text-sky-950'
                                  }`}>
                                    <span className="font-extrabold">Lời giải: </span>
                                    <RichMathText text={q.explanation} inline />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: Prompt AI Generator */}
                {qTab === 'ai' && (
                  <div className="flex flex-col flex-1">
                    <div className="mb-4">
                      <label className={`block text-sm font-bold uppercase tracking-wide mb-2 ${appTheme.textPrimary}`}>
                        Tải tài liệu trắc nghiệm (.docx, .pdf, ảnh)
                      </label>
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition ${
                          appTheme.isDark
                            ? 'border-indigo-400/45 bg-indigo-500/10 hover:bg-indigo-500/20'
                            : 'border-indigo-200 bg-indigo-50/35 hover:bg-indigo-50'
                        }`}
                      >
                        {file ? (
                          <div className="flex items-center justify-center gap-2 text-indigo-500 font-bold text-base">
                            <File size={24} />
                            <span>{file.name}</span>
                          </div>
                        ) : (
                          <div className={`flex flex-col items-center ${appTheme.textSecondary}`}>
                            <Upload size={32} className="mb-1.5 text-indigo-400" />
                            <span className={`text-base font-bold ${appTheme.textPrimary}`}>Nhấn để chọn file tài liệu</span>
                            <span className="text-sm">Hỗ trợ giáo án, file đề cương Word, PDF</span>
                          </div>
                        )}
                      </div>
                      <input
                        type="file"
                        className="hidden"
                        ref={fileInputRef}
                        onChange={(e) => {
                          if (e.target.files?.length) setFile(e.target.files[0]);
                        }}
                      />
                    </div>

                    <div className="mb-4 flex-1">
                      <label className={`block text-sm font-bold uppercase tracking-wide mb-1.5 ${appTheme.textPrimary}`}>
                        Yêu cầu tạo đề cho AI (Tùy chọn)
                      </label>
                      <textarea
                        className={`w-full border rounded-2xl p-3.5 h-24 focus:ring-4 outline-none resize-none text-sm sm:text-base transition ${appTheme.inputSurface}`}
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder={`Ví dụ: Tạo 5 câu trắc nghiệm tìm hiểu về truyền thống ${school.fullName} và an toàn giao thông...`}
                      />
                    </div>

                    <button
                      onClick={handleGenerateQuestions}
                      disabled={isGenerating || (!prompt && !file)}
                      className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3.5 rounded-2xl font-extrabold text-base hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 flex items-center justify-center gap-2 transition shadow-md active:scale-98 cursor-pointer"
                    >
                      {isGenerating ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} />}
                      {isGenerating ? 'AI đang tạo câu hỏi...' : 'Tạo Câu Hỏi Bằng AI'}
                    </button>
                  </div>
                )}

                {/* Questions count feedback */}
                {questions.length > 0 && (
                  <div className={`mt-4 p-3.5 rounded-2xl text-sm font-bold border flex items-center justify-between flex-wrap gap-2 ${
                    appTheme.isDark
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}>
                    <span className="flex items-center gap-2">
                      <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />
                      <span>Đã sẵn sàng {questions.length} câu hỏi trắc nghiệm!</span>
                    </span>
                    <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-lg ${
                      appTheme.isDark ? 'bg-emerald-500/25 text-emerald-100' : 'bg-emerald-100 text-emerald-900'
                    }`}>
                      Đầy đủ 4 phương án A-B-C-D
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* AI Voice & Audio Preview Bar */}
          <div className={`p-5 border-t ${appTheme.borderSubtle} ${appTheme.isDark ? 'bg-black/15' : 'bg-slate-50/80'}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div>
                <label className={`text-sm font-extrabold flex items-center gap-2 uppercase tracking-wide ${appTheme.textPrimary}`}>
                  <Volume2 size={18} className={appTheme.isDark ? 'text-amber-300' : 'text-sky-600'} />
                  Giọng Đọc MC Gameshow Toàn Trường
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {[
                    { id: 'aoede' as VoiceGenderPreference, activeCheck: voicePref === 'aoede' || voicePref === 'mc_energetic', label: '🎤 MC Nữ Thanh Thoát', activeCls: 'bg-gradient-to-r from-sky-600 to-blue-600 text-white border-blue-600' },
                    { id: 'puck' as VoiceGenderPreference, activeCheck: voicePref === 'puck' || voicePref === 'male', label: '🚀 MC Nam Hoạt Náo', activeCls: 'bg-gradient-to-r from-amber-500 to-orange-600 text-white border-orange-600' },
                    { id: 'kore' as VoiceGenderPreference, activeCheck: voicePref === 'kore' || voicePref === 'female', label: '👩 MC Nữ Tươi Sáng', activeCls: 'bg-pink-600 text-white border-pink-600' },
                    { id: 'zephyr' as VoiceGenderPreference, activeCheck: voicePref === 'zephyr', label: '⚡ MC Nam Nhanh Nhẹn', activeCls: 'bg-cyan-600 text-white border-cyan-600' },
                    { id: 'alternate' as VoiceGenderPreference, activeCheck: voicePref === 'alternate', label: '🔄 MC Luân Phiên', activeCls: 'bg-indigo-600 text-white border-indigo-600' },
                  ].map((v) => (
                    <button
                      key={v.id}
                      onClick={() => handleSelectVoice(v.id)}
                      className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition cursor-pointer ${
                        v.activeCheck
                          ? `${v.activeCls} shadow-xs`
                          : appTheme.isDark
                          ? 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/20'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                <button
                  onClick={handleTestVoice}
                  className={`px-4 py-2 rounded-xl text-sm font-bold border transition flex items-center gap-1.5 shadow-2xs cursor-pointer ${
                    appTheme.isDark
                      ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border-sky-400/35'
                      : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
                  }`}
                >
                  <Volume2 size={16} />
                  {isTestingVoice ? 'Dừng đọc' : 'Nghe thử giọng MC'}
                </button>
                <button
                  onClick={() => playWinnerFanfare()}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition cursor-pointer ${
                    appTheme.isDark
                      ? 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border-amber-400/35'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                  }`}
                  title="Thử âm thanh kèn chiến thắng"
                >
                  🎺 Fanfare
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Student & Class Picker Modes (5 cols) */}
        <div className={`lg:col-span-5 rounded-3xl p-5 sm:p-6 flex flex-col justify-between ${appTheme.cardSurface}`}>
          <div>
            <div className="flex items-center justify-between mb-5 gap-2">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center font-black shadow-sm shrink-0">
                  <Users size={24} />
                </div>
                <div>
                  <h2 className={`text-lg sm:text-xl font-black ${appTheme.textPrimary}`}>
                    2. Chế Độ Chọn Học Sinh
                  </h2>
                  <p className={`text-sm ${appTheme.textSecondary}`}>Tùy biến phạm vi bốc thăm trên sân cờ</p>
                </div>
              </div>
              <span className={`text-sm font-black px-3 py-1 rounded-xl border whitespace-nowrap tabular-nums ${
                appTheme.isDark
                  ? 'bg-white/10 text-amber-300 border-white/20'
                  : 'bg-slate-100 text-slate-800 border-slate-200'
              }`}>
                {totalClassesCount} lớp
              </span>
            </div>

            {/* Segmented Mode Control */}
            <div className={`grid grid-cols-2 gap-2 p-1.5 rounded-2xl mb-5 ${appTheme.tabTrack}`}>
              <button
                onClick={() => setSelectionMode('class_stt')}
                className={`py-3 px-3 rounded-xl text-sm sm:text-base font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  selectionMode === 'class_stt'
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                    : appTheme.tabInactive
                }`}
              >
                <span>🎲 Lớp + Số Thứ Tự</span>
              </button>
              <button
                onClick={() => setSelectionMode('named_students')}
                className={`py-3 px-3 rounded-xl text-sm sm:text-base font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  selectionMode === 'named_students'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-sm'
                    : appTheme.tabInactive
                }`}
              >
                <span>📋 Danh Sách Họ Tên</span>
              </button>
            </div>

            {/* Mode 1: Class + STT */}
            {selectionMode === 'class_stt' && (
              <div className="space-y-4">
                <div className={`rounded-2xl p-4 border ${appTheme.subSurface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <span className={`text-sm font-black uppercase tracking-wide ${appTheme.textPrimary}`}>
                        Chọn các khối tham gia ({school.schoolLevel}):
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setIsEditingClassCounts((v) => !v)}
                        className={`text-xs font-extrabold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                          isEditingClassCounts
                            ? appTheme.isDark
                              ? 'bg-amber-400 text-slate-950 border-amber-400'
                              : 'bg-slate-900 text-white border-slate-900'
                            : appTheme.isDark
                            ? 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/15'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {isEditingClassCounts ? 'Xong số lớp' : 'Chỉnh số lớp'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setGradeConfigs((prev) =>
                            prev.map((g) => ({
                              ...g,
                              enabled: !allGradesSelected,
                              classCount: !allGradesSelected && g.classCount === 0 ? 1 : g.classCount,
                            }))
                          );
                        }}
                        className={`text-sm font-bold hover:underline cursor-pointer ${
                          appTheme.isDark ? 'text-amber-300' : 'text-amber-700'
                        }`}
                      >
                        {allGradesSelected ? 'Bỏ chọn hết' : `Chọn cả ${gradeConfigs.length} khối`}
                      </button>
                    </div>
                  </div>

                  {/* Optional class naming switcher when editing class counts */}
                  {isEditingClassCounts && (
                    <div className={`mb-3 p-2.5 rounded-xl border flex flex-wrap items-center gap-1.5 ${
                      appTheme.isDark ? 'bg-white/5 border-white/15' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <span className={`text-xs font-bold mr-1 ${appTheme.textSecondary}`}>
                        Kiểu tên lớp:
                      </span>
                      {CLASS_NAMING_OPTIONS.map((opt) => {
                        const active = classNaming === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleClassNamingChange(opt.id)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                              active
                                ? appTheme.isDark
                                  ? 'bg-amber-400 text-slate-950 border-amber-400'
                                  : 'bg-slate-900 text-white border-slate-900'
                                : appTheme.isDark
                                ? 'bg-white/10 text-slate-200 border-white/20'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {opt.example(sampleFirstGrade)}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Dynamic Grade List (grouped by level automatically for 2-level / 3-level schools) */}
                  <div className={`space-y-3 ${gradeConfigs.length > 5 ? 'max-h-[380px] overflow-y-auto pr-1' : ''}`}>
                    {stageGroups.map((group) => {
                      const groupAllOn = group.grades.every((g) => g.enabled && g.classCount > 0);
                      const groupTotal = group.grades.reduce(
                        (s, g) => s + (g.enabled ? g.classCount : 0),
                        0
                      );

                      return (
                        <div key={group.key} className="space-y-2">
                          {stageGroups.length > 1 && (
                            <div className="flex items-center justify-between pt-1">
                              <span
                                className={`text-xs font-black uppercase tracking-wider ${
                                  appTheme.isDark ? 'text-amber-300' : 'text-sky-700'
                                }`}
                              >
                                {group.title} · {groupTotal} lớp
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const groupNums = new Set(group.grades.map((g) => g.grade));
                                  setGradeConfigs((prev) =>
                                    prev.map((g) =>
                                      groupNums.has(g.grade)
                                        ? {
                                            ...g,
                                            enabled: !groupAllOn,
                                            classCount: !groupAllOn && g.classCount === 0 ? 1 : g.classCount,
                                          }
                                        : g
                                    )
                                  );
                                }}
                                className={`text-xs font-bold hover:underline cursor-pointer ${
                                  appTheme.isDark ? 'text-cyan-300' : 'text-sky-700'
                                }`}
                              >
                                {groupAllOn ? `Bỏ ${group.shortTitle}` : `Chọn cả ${group.shortTitle}`}
                              </button>
                            </div>
                          )}

                          <div className="space-y-2">
                            {group.grades.map((item, idx) => {
                              const accent =
                                GRADE_ACCENT_STYLES[idx % GRADE_ACCENT_STYLES.length];
                              const isActive = item.enabled && item.classCount > 0;
                              return (
                                <div
                                  key={item.grade}
                                  className={`flex items-center justify-between gap-2 p-3 sm:p-3.5 rounded-xl border transition select-none ${
                                    isActive
                                      ? appTheme.isDark
                                        ? accent.darkOn
                                        : accent.lightOn
                                      : appTheme.isDark
                                      ? 'bg-white/5 border-white/10 opacity-55'
                                      : 'bg-slate-50/80 border-slate-200 opacity-65'
                                  }`}
                                >
                                  <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={item.enabled}
                                      onChange={(e) =>
                                        toggleGradeEnabled(item.grade, e.target.checked)
                                      }
                                      className={`w-5 h-5 rounded cursor-pointer shrink-0 ${accent.checkbox}`}
                                    />
                                    <div className="min-w-0">
                                      <div className={`font-black text-base ${appTheme.textPrimary}`}>
                                        Khối {item.grade}
                                      </div>
                                      <div className={`text-xs truncate ${appTheme.textSecondary}`}>
                                        {formatGradeRangeLabel(item.grade, item.classCount, classNaming)}
                                      </div>
                                    </div>
                                  </label>

                                  {isEditingClassCounts ? (
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateGradeClassCount(item.grade, item.classCount - 1)
                                        }
                                        className={`w-7 h-7 rounded-lg border font-black text-sm flex items-center justify-center cursor-pointer ${
                                          appTheme.isDark
                                            ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                                            : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
                                        }`}
                                        aria-label={`Giảm số lớp Khối ${item.grade}`}
                                      >
                                        −
                                      </button>
                                      <input
                                        type="number"
                                        min={0}
                                        max={30}
                                        value={item.classCount}
                                        onChange={(e) =>
                                          updateGradeClassCount(
                                            item.grade,
                                            parseInt(e.target.value, 10)
                                          )
                                        }
                                        aria-label={`Số lớp Khối ${item.grade}`}
                                        className={`w-12 py-1 rounded-lg border text-center font-black text-sm tabular-nums ${appTheme.inputSurface}`}
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateGradeClassCount(item.grade, item.classCount + 1)
                                        }
                                        className={`w-7 h-7 rounded-lg border font-black text-sm flex items-center justify-center cursor-pointer ${
                                          appTheme.isDark
                                            ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                                            : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
                                        }`}
                                        aria-label={`Tăng số lớp Khối ${item.grade}`}
                                      >
                                        +
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setIsEditingClassCounts(true)}
                                      title="Bấm để chỉnh sửa số lớp của khối này"
                                      className={`text-sm font-black px-3 py-1 rounded-xl border shrink-0 whitespace-nowrap tabular-nums cursor-pointer transition hover:scale-105 ${
                                        appTheme.isDark ? accent.darkBadge : accent.lightBadge
                                      }`}
                                    >
                                      {item.classCount} lớp
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Sĩ số / STT range */}
                <div className={`p-4 rounded-2xl border ${appTheme.subSurface}`}>
                  <div className="flex items-center justify-between mb-2.5 gap-2">
                    <label className={`text-sm font-bold uppercase tracking-wide ${appTheme.textPrimary}`}>
                      Khoảng STT học sinh trong lớp:
                    </label>
                    <span className={`text-sm font-black px-2.5 py-0.5 rounded-lg border tabular-nums ${
                      appTheme.isDark
                        ? 'bg-indigo-500/25 text-indigo-200 border-indigo-400/40'
                        : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    }`}>
                      STT 1 → {maxSTT}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={20}
                      max={48}
                      value={maxSTT}
                      onChange={(e) => setMaxSTT(parseInt(e.target.value) || 40)}
                      className="w-full accent-indigo-500"
                    />
                    <input
                      type="number"
                      value={maxSTT}
                      onChange={(e) => setMaxSTT(Math.min(50, Math.max(10, parseInt(e.target.value) || 40)))}
                      className={`w-18 p-2 rounded-xl border text-center font-black text-base tabular-nums ${appTheme.inputSurface}`}
                    />
                  </div>
                  <p className={`text-xs mt-2 ${appTheme.textSecondary}`}>
                    * Khuyên dùng: STT 1 đến 40 đảm bảo lớp nào cũng có học sinh tương ứng.
                  </p>
                </div>

                {/* Output Example preview */}
                <div className={`p-4 rounded-2xl border text-sm font-medium flex items-center justify-between ${
                  appTheme.isDark
                    ? 'bg-amber-400/15 border-amber-400/35 text-amber-100'
                    : 'bg-gradient-to-r from-amber-50 via-orange-50 to-yellow-50 border-amber-200/80 text-amber-950'
                }`}>
                  <div>
                    <span className={`text-xs uppercase tracking-wide font-bold ${appTheme.isDark ? 'text-amber-300' : 'text-amber-800'}`}>
                      Mẫu hiển thị khi bốc thăm:
                    </span>
                    <div className="font-black text-base mt-0.5">
                      &quot;Lớp {sampleFirstClass} - Học sinh có STT 12&quot;
                    </div>
                  </div>
                  <span className="text-3xl">🎯</span>
                </div>
              </div>
            )}

            {/* Mode 2: Named Students */}
            {selectionMode === 'named_students' && (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className={`text-sm font-bold uppercase tracking-wide ${appTheme.textPrimary}`}>
                      Dán danh sách học sinh:
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setNamedStudentsText(buildSampleStudentsText(gradeConfigs, classNaming))
                      }
                      className={`text-sm font-bold hover:underline cursor-pointer ${
                        appTheme.isDark ? 'text-cyan-300' : 'text-indigo-600'
                      }`}
                    >
                      Nạp mẫu 10 học sinh
                    </button>
                  </div>
                  <textarea
                    className={`w-full border rounded-2xl p-3.5 h-48 focus:ring-4 outline-none text-sm sm:text-base font-mono leading-relaxed transition ${appTheme.inputSurface}`}
                    value={namedStudentsText}
                    onChange={(e) => setNamedStudentsText(e.target.value)}
                    placeholder={sampleNamedPlaceholder}
                  />
                  <p className={`text-xs mt-1.5 ${appTheme.textSecondary}`}>
                    * Định dạng: <code>Họ và tên - Tên lớp</code> (mỗi học sinh một dòng)
                  </p>
                </div>

                <div className={`p-4 rounded-2xl border text-sm flex items-center justify-between ${
                  appTheme.isDark
                    ? 'bg-indigo-500/20 border-indigo-400/35 text-indigo-100'
                    : 'bg-gradient-to-r from-indigo-50 to-purple-50 border-indigo-200 text-indigo-950'
                }`}>
                  <div>
                    <span className={`text-xs uppercase tracking-wide font-bold ${appTheme.isDark ? 'text-indigo-300' : 'text-indigo-800'}`}>
                      Mẫu hiển thị khi bốc thăm:
                    </span>
                    <div className="font-black text-base mt-0.5">
                      &quot;Lớp {sampleFirstClass} - Nguyễn Hoàng Nam&quot;
                    </div>
                  </div>
                  <span className="text-3xl">🌟</span>
                </div>
              </div>
            )}
          </div>

          {/* Start Presentation Button - Vibrant, Larger & Animated Shimmer */}
          <div className={`mt-6 pt-5 border-t ${appTheme.borderSubtle}`}>
            {/* Fullscreen & AI Voice Options */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mb-4">
              <label className={`inline-flex items-center gap-2 cursor-pointer select-none text-sm font-bold px-3.5 py-2 rounded-xl border transition ${
                appTheme.isDark
                  ? 'bg-purple-500/20 hover:bg-purple-500/30 text-purple-100 border-purple-400/35'
                  : 'bg-purple-50/90 hover:bg-purple-100 text-slate-800 border-purple-200'
              }`}>
                <input
                  type="checkbox"
                  checked={enableAiVoice}
                  onChange={(e) => {
                    setEnableAiVoice(e.target.checked);
                    if (typeof window !== 'undefined') {
                      localStorage.setItem('vts_auto_speak_ai', e.target.checked ? 'true' : 'false');
                    }
                  }}
                  className="w-4 h-4 rounded accent-purple-600 cursor-pointer"
                />
                <span>🎙️ Bật giọng đọc MC AI (Tự động)</span>
              </label>

              <label className={`inline-flex items-center gap-2 cursor-pointer select-none text-sm font-bold px-3.5 py-2 rounded-xl border transition ${
                appTheme.isDark
                  ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 border-sky-400/35'
                  : 'bg-sky-50/90 hover:bg-sky-100 text-slate-800 border-sky-200'
              }`}>
                <input
                  type="checkbox"
                  checked={startInFullScreen}
                  onChange={(e) => setStartInFullScreen(e.target.checked)}
                  className="w-4 h-4 rounded accent-sky-600 cursor-pointer"
                />
                <span>🖥️ Tự động Toàn Màn Hình (F11)</span>
              </label>
            </div>

            <button
              onClick={handleStart}
              className={`vts-cta-shimmer w-full bg-gradient-to-r ${appTheme.primaryCta} text-white py-4.5 sm:py-5 rounded-2xl font-black text-lg sm:text-xl transition-all shadow-xl flex items-center justify-center gap-3 transform hover:scale-[1.015] active:scale-[0.99] cursor-pointer`}
            >
              <Play fill="currentColor" size={24} className="text-amber-200" />
              <span>BẮT ĐẦU TRÌNH CHIẾU SINH HOẠT CHUYÊN ĐỀ</span>
            </button>
            <div className={`flex items-center justify-center gap-3 mt-3 text-xs sm:text-sm font-semibold ${appTheme.textSecondary}`}>
              <span>⚡ 6 Minigame sôi động</span>
              <span>·</span>
              <span>🎙️ Giọng đọc MC AI</span>
              <span>·</span>
              <span>✨ Hiệu ứng sân khấu</span>
            </div>
          </div>

          {/* Footer Developer Credit */}
          <div className={`mt-4 pt-3 border-t text-center text-sm font-semibold tracking-wide select-none ${appTheme.borderSubtle} ${appTheme.textSecondary}`}>
            Được phát triển bởi Thầy Trịnh Tuấn Kiệt
          </div>
        </div>
      </div>

      {/* Saved Sessions Manager Modal */}
      <SavedSessionsModal
        isOpen={isSessionModalOpen}
        onClose={() => {
          setIsSessionModalOpen(false);
          setSavedSessions(getSavedSessions(activeSchoolId));
        }}
        activeSessionId={activeSession?.id}
        onSelectSession={(sess) => loadSession(sess)}
        onSaveCurrentAsNew={() => {
          setIsSessionModalOpen(false);
          setIsSaveNewModalOpen(true);
        }}
      />

      {/* Save Current as New Thematic Session Dialog */}
      <SaveSessionDialog
        isOpen={isSaveNewModalOpen}
        onClose={() => setIsSaveNewModalOpen(false)}
        defaultTitle={activeSession ? `${activeSession.title} (Mới)` : ''}
        onSave={(title, desc) => handleSaveCurrentAsNew(title, desc)}
      />
    </div>
  );
}
