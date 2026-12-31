import React, { useState, useRef } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  ImagePlus,
  RotateCcw,
  School,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ClassNamingStyle,
  GradeConfigItem,
  SchoolProfile,
  SchoolThemeKey,
} from '../types';
import {
  DEFAULT_VTS_PROFILE,
  SCHOOL_THEMES,
  buildDefaultWelcomeMessage,
  buildFullSchoolName,
  buildSchoolId,
  generateShortCode,
  getSchoolTheme,
  loadLastCustomSchool,
} from '../utils/schoolProfile';
import {
  CLASS_NAMING_OPTIONS,
  SCHOOL_LEVEL_OPTIONS,
  formatBannerGradesSummary,
  formatClassName,
  getDefaultGradesForLevel,
  groupGradesByLevel,
  sanitizeGradeConfigs,
} from '../utils/gradeConfig';
import SchoolLogo from './SchoolLogo';
import AppearanceToolbar from './AppearanceToolbar';
import { useAppTheme } from '../context/ThemeContext';
import { speakQuestion, stopSpeaking } from '../utils/speechHelper';

interface SchoolLoginScreenProps {
  initialProfile: SchoolProfile;
  onEnterApp: (profile: SchoolProfile) => void;
}

const THEME_KEYS: SchoolThemeKey[] = ['sky', 'crimson', 'emerald', 'indigo', 'amber'];

export default function SchoolLoginScreen({
  initialProfile,
  onEnterApp,
}: SchoolLoginScreenProps) {
  const { theme: appTheme } = useAppTheme();
  const savedCustom = loadLastCustomSchool();

  // Default tab is ALWAYS Trường THPT Võ Thị Sáu as requested
  const [activeTab, setActiveTab] = useState<'vts' | 'other'>('vts');

  // Custom school form state (pre-populated if user previously saved a custom school)
  const [schoolLevel, setSchoolLevel] = useState<string>(
    !initialProfile.isDefaultVTS
      ? initialProfile.schoolLevel
      : savedCustom?.schoolLevel || 'THPT'
  );
  const [schoolName, setSchoolName] = useState<string>(
    !initialProfile.isDefaultVTS
      ? initialProfile.schoolName
      : savedCustom?.schoolName || ''
  );
  const [shortCode, setShortCode] = useState<string>(
    !initialProfile.isDefaultVTS
      ? initialProfile.shortCode
      : savedCustom?.shortCode || ''
  );
  const [isShortCodeEdited, setIsShortCodeEdited] = useState<boolean>(false);
  const [location, setLocation] = useState<string>(
    !initialProfile.isDefaultVTS
      ? initialProfile.location || ''
      : savedCustom?.location || ''
  );
  const [privateKey, setPrivateKey] = useState<string>(
    !initialProfile.isDefaultVTS
      ? initialProfile.privateKey || ''
      : savedCustom?.privateKey || ''
  );
  const [welcomeMessage, setWelcomeMessage] = useState<string>(
    !initialProfile.isDefaultVTS
      ? initialProfile.welcomeMessage
      : savedCustom?.welcomeMessage || ''
  );
  const [isWelcomeEdited, setIsWelcomeEdited] = useState<boolean>(false);
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(
    !initialProfile.isDefaultVTS
      ? initialProfile.logoDataUrl
      : savedCustom?.logoDataUrl
  );
  const [accentTheme, setAccentTheme] = useState<SchoolThemeKey>(
    !initialProfile.isDefaultVTS
      ? initialProfile.accentTheme
      : savedCustom?.accentTheme || 'crimson'
  );
  const [gradeConfigs, setGradeConfigs] = useState<GradeConfigItem[]>(() => {
    if (!initialProfile.isDefaultVTS) {
      return sanitizeGradeConfigs(initialProfile.gradeConfigs, initialProfile.schoolLevel, false);
    }
    if (savedCustom) {
      return sanitizeGradeConfigs(savedCustom.gradeConfigs, savedCustom.schoolLevel, false);
    }
    return getDefaultGradesForLevel('THPT', false);
  });
  const [classNaming, setClassNaming] = useState<ClassNamingStyle>(
    !initialProfile.isDefaultVTS
      ? initialProfile.classNaming || 'A_NUM'
      : savedCustom?.classNaming || 'A_NUM'
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isPreviewSpeaking, setIsPreviewSpeaking] = useState(false);

  const logoFileInputRef = useRef<HTMLInputElement>(null);

  // Compute live custom profile for preview & submission
  const computedFullName = schoolName.trim()
    ? buildFullSchoolName(schoolLevel, schoolName)
    : `Trường ${schoolLevel === 'Khác' ? 'Của Thầy Cô' : `${schoolLevel} ...`}`;

  const computedShortCode =
    shortCode.trim().toUpperCase() ||
    (schoolName.trim() ? generateShortCode(schoolName, schoolLevel) : 'EDU');

  const computedWelcome =
    welcomeMessage.trim() || buildDefaultWelcomeMessage(computedFullName);

  const computedSchoolId = buildSchoolId(
    schoolLevel,
    schoolName.trim() || 'truong_moi',
    location,
    privateKey
  );

  const customPreviewProfile: SchoolProfile = {
    schoolId: computedSchoolId,
    isDefaultVTS: false,
    schoolLevel,
    schoolName: schoolName.trim() || 'Tên Trường Mới',
    fullName: computedFullName,
    shortCode: computedShortCode,
    welcomeMessage: computedWelcome,
    location: location.trim() || undefined,
    privateKey: privateKey.trim() || undefined,
    logoDataUrl,
    accentTheme,
    gradeConfigs,
    classNaming,
  };

  const activePreviewProfile =
    activeTab === 'vts' ? DEFAULT_VTS_PROFILE : customPreviewProfile;
  const activeTheme = getSchoolTheme(activePreviewProfile.accentTheme);

  const handleSchoolNameChange = (value: string) => {
    setSchoolName(value);
    setFormError(null);

    if (!isShortCodeEdited) {
      setShortCode(value.trim() ? generateShortCode(value, schoolLevel) : '');
    }
    if (!isWelcomeEdited) {
      const nextFull = value.trim()
        ? buildFullSchoolName(schoolLevel, value)
        : '';
      setWelcomeMessage(nextFull ? buildDefaultWelcomeMessage(nextFull) : '');
    }
  };

  const handleSchoolLevelChange = (nextLevel: string) => {
    setSchoolLevel(nextLevel);
    setGradeConfigs(getDefaultGradesForLevel(nextLevel, false));
    if (!isShortCodeEdited && schoolName.trim()) {
      setShortCode(generateShortCode(schoolName, nextLevel));
    }
    if (!isWelcomeEdited && schoolName.trim()) {
      const nextFull = buildFullSchoolName(nextLevel, schoolName);
      setWelcomeMessage(buildDefaultWelcomeMessage(nextFull));
    }
  };

  const handleGradeCountChange = (gradeNum: number, rawCount: number) => {
    const safeCount = Math.max(0, Math.min(30, Number.isFinite(rawCount) ? Math.round(rawCount) : 0));
    setGradeConfigs((prev) =>
      prev.map((g) =>
        g.grade === gradeNum
          ? { ...g, classCount: safeCount, enabled: safeCount > 0 }
          : g
      )
    );
  };

  const toggleCustomStageForOther = (stage: 'primary' | 'secondary' | 'high') => {
    const stageGrades =
      stage === 'primary'
        ? [1, 2, 3, 4, 5]
        : stage === 'secondary'
        ? [6, 7, 8, 9]
        : [10, 11, 12];
    const defaultCount = stage === 'primary' ? 5 : stage === 'secondary' ? 6 : 8;

    setGradeConfigs((prev) => {
      const hasStage = stageGrades.some((n) => prev.some((g) => g.grade === n));
      if (hasStage) {
        const remaining = prev.filter((g) => !stageGrades.includes(g.grade));
        return remaining.length > 0 ? remaining : prev; // always keep at least one stage
      }
      const added = stageGrades.map((grade) => ({
        grade,
        enabled: true,
        classCount: defaultCount,
      }));
      return [...prev, ...added].sort((a, b) => a.grade - b.grade);
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFormError('Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP hoặc SVG).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Resize large raster images onto a 256x256 canvas so localStorage stays lightweight
      if (file.type === 'image/svg+xml' || file.size < 90 * 1024) {
        setLogoDataUrl(result);
        setFormError(null);
        return;
      }

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 256;
        const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setLogoDataUrl(canvas.toDataURL('image/png', 0.9));
        } else {
          setLogoDataUrl(result);
        }
        setFormError(null);
      };
      img.onerror = () => {
        setLogoDataUrl(result);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePreviewVoice = () => {
    if (isPreviewSpeaking) {
      stopSpeaking();
      setIsPreviewSpeaking(false);
      return;
    }
    setIsPreviewSpeaking(true);
    speakQuestion(activePreviewProfile.welcomeMessage, {
      genderPreference: 'aoede',
      questionIndex: 0,
      rate: 1.08,
      onStart: () => setIsPreviewSpeaking(true),
      onEnd: () => setIsPreviewSpeaking(false),
      onError: () => setIsPreviewSpeaking(false),
    });
  };

  const handleEnterDefaultVTS = () => {
    stopSpeaking();
    onEnterApp(DEFAULT_VTS_PROFILE);
  };

  const handleSubmitCustomSchool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim()) {
      setFormError('Thầy cô vui lòng nhập tên trường để tạo logo và câu chào mừng.');
      return;
    }

    stopSpeaking();
    const finalFullName = buildFullSchoolName(schoolLevel, schoolName);
    const finalShortCode =
      shortCode.trim().toUpperCase() || generateShortCode(schoolName, schoolLevel);
    const finalWelcome =
      welcomeMessage.trim() || buildDefaultWelcomeMessage(finalFullName);

    const finalSchoolId = buildSchoolId(schoolLevel, schoolName, location, privateKey);
    const cleanedGrades = sanitizeGradeConfigs(gradeConfigs, schoolLevel, false);
    const totalConfiguredClasses = cleanedGrades.reduce((sum, g) => sum + g.classCount, 0);
    if (totalConfiguredClasses <= 0) {
      setFormError('Vui lòng nhập số lớp lớn hơn 0 cho ít nhất một khối.');
      return;
    }

    onEnterApp({
      schoolId: finalSchoolId,
      isDefaultVTS: false,
      schoolLevel,
      schoolName: schoolName.trim(),
      fullName: finalFullName,
      shortCode: finalShortCode,
      welcomeMessage: finalWelcome,
      location: location.trim() || undefined,
      privateKey: privateKey.trim() || undefined,
      logoDataUrl,
      accentTheme,
      gradeConfigs: cleanedGrades,
      classNaming,
    });
  };

  return (
    <div className={`min-h-dvh flex flex-col justify-between overflow-x-clip ${appTheme.textPrimary}`}>
      {/* Minimal Top Bar */}
      <header className={`w-full sticky top-0 z-30 ${appTheme.stageHeader}`}>
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <School className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 ${appTheme.isDark ? 'text-amber-300' : 'text-sky-700'}`} aria-hidden="true" />
            <span className="text-sm sm:text-lg font-extrabold tracking-tight truncate">
              Hệ Thống Trình Chiếu Sinh Hoạt Chuyên Đề
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className={`hidden lg:flex items-center gap-2 text-xs xl:text-sm whitespace-nowrap ${appTheme.textSecondary}`}>
              <span>Trình chiếu tương tác</span>
              <span aria-hidden="true">·</span>
              <span>6 Minigame chọn học sinh</span>
              <span aria-hidden="true">·</span>
              <span>Giọng đọc MC AI</span>
            </div>
            <AppearanceToolbar variant="popover" />
          </div>
        </div>
      </header>

      {/* Main Centered 2-Column Portal */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-5 lg:py-7">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">
          {/* LEFT COLUMN: Live School Branding Preview */}
          <section className="lg:col-span-5 flex flex-col">
            <div
              className={`relative flex-1 rounded-3xl bg-gradient-to-br ${activeTheme.bannerGradient} text-white p-6 sm:p-7 shadow-lg overflow-hidden flex flex-col justify-between transition-colors duration-300`}
            >
              {/* Soft atmospheric glow */}
              <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/15 blur-3xl pointer-events-none" />
              <div className="absolute -left-10 -bottom-14 w-64 h-64 rounded-full bg-black/15 blur-3xl pointer-events-none" />

              <div className="relative z-10">
                <p className="text-xs font-semibold text-white/80 tracking-wide">
                  Xem trước giao diện trình chiếu
                </p>

                {/* Dynamic School Logo + Title */}
                <div className="mt-7 flex flex-col items-center text-center">
                  <SchoolLogo
                    school={activePreviewProfile}
                    size="preview"
                    showRibbon={true}
                  />

                  <h1 className="vts-rise mt-7 text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-snug [text-wrap:balance]">
                    {activePreviewProfile.fullName}
                  </h1>

                  {activePreviewProfile.location && (
                    <p className="mt-1 text-sm text-white/85 font-medium">
                      {activePreviewProfile.location}
                    </p>
                  )}

                  <div className="mt-2.5 flex items-center justify-center flex-wrap gap-2 text-xs text-white/90 font-medium">
                    <span>Mã logo: {activePreviewProfile.shortCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatBannerGradesSummary(activePreviewProfile)}</span>
                  </div>
                </div>

                {/* Live Welcome Message Preview */}
                <div className="mt-8 rounded-2xl bg-black/18 backdrop-blur-sm border border-white/20 p-5">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="text-xs font-semibold text-white/85">
                      Câu chào mừng hiển thị &amp; giọng đọc MC
                    </span>
                    <button
                      type="button"
                      onClick={handlePreviewVoice}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      title="Nghe thử giọng MC đọc câu chào mừng"
                    >
                      {isPreviewSpeaking ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" />
                          <span>Dừng đọc</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Nghe thử</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-white font-medium">
                    “{activePreviewProfile.welcomeMessage}”
                  </p>
                </div>
              </div>

              {/* Bottom quiet summary */}
              <div className="relative z-10 mt-8 pt-5 border-t border-white/20 flex items-center justify-between gap-2 text-xs text-white/85">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Dữ liệu mỗi trường được tách biệt &amp; bảo mật riêng</span>
                </span>
                <span className="font-semibold text-white whitespace-nowrap shrink-0">
                  {SCHOOL_THEMES[activePreviewProfile.accentTheme].label}
                </span>
              </div>
            </div>
          </section>

          {/* RIGHT COLUMN: School Selection Tabs & Form */}
          <section className="lg:col-span-7 flex flex-col">
            <div className={`flex-1 rounded-3xl p-6 sm:p-9 flex flex-col justify-between ${appTheme.cardSurface}`}>
              <div>
                <div className="mb-6">
                  <h2 className={`vts-rise text-2xl sm:text-3xl font-extrabold tracking-tight [text-wrap:balance] ${appTheme.textPrimary}`}>
                    Đăng nhập cổng trường học
                  </h2>
                  <p className={`mt-2 text-sm sm:text-base leading-relaxed ${appTheme.textSecondary}`}>
                    Chọn trường mặc định để vào thẳng giao diện hiện có, hoặc nhập thông tin trường mới để tự động đổi logo và câu chào mừng.
                  </p>
                </div>

                {/* Segmented School Tabs */}
                <div
                  role="tablist"
                  aria-label="Chọn đơn vị trường học"
                  className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl mb-7 ${appTheme.tabTrack}`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'vts'}
                    onClick={() => {
                      setActiveTab('vts');
                      setFormError(null);
                    }}
                    className={`flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-sm sm:text-base font-bold transition-all whitespace-nowrap cursor-pointer ${
                      activeTab === 'vts'
                        ? appTheme.tabActive
                        : appTheme.tabInactive
                    }`}
                  >
                    <School className="w-5 h-5 shrink-0" />
                    <span className="truncate">Trường THPT Võ Thị Sáu</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'other'}
                    onClick={() => {
                      setActiveTab('other');
                      setFormError(null);
                    }}
                    className={`flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-sm sm:text-base font-bold transition-all whitespace-nowrap cursor-pointer ${
                      activeTab === 'other'
                        ? appTheme.tabActive
                        : appTheme.tabInactive
                    }`}
                  >
                    <Building2 className="w-5 h-5 shrink-0" />
                    <span className="truncate">Giáo viên trường khác</span>
                  </button>
                </div>

                {/* TAB 1: DEFAULT THPT VÕ THỊ SÁU */}
                {activeTab === 'vts' && (
                  <div className="space-y-6">
                    <div className={`rounded-2xl p-5 sm:p-6 ${appTheme.subSurface}`}>
                      <div className="flex items-start gap-4">
                        <SchoolLogo
                          school={DEFAULT_VTS_PROFILE}
                          size="compact"
                          showRibbon={false}
                        />
                        <div className="min-w-0 flex-1">
                          <h3 className={`text-lg sm:text-xl font-extrabold ${appTheme.textPrimary}`}>
                            Trường THPT Võ Thị Sáu (Mặc định)
                          </h3>
                          <p className={`mt-1.5 text-sm sm:text-base leading-relaxed ${appTheme.textSecondary}`}>
                            Giữ nguyên toàn bộ giao diện, logo VTS, câu chào mừng, kho chuyên đề đám mây và cấu hình các khối lớp 10, 11, 12 đang sử dụng.
                          </p>
                        </div>
                      </div>

                      <div className={`mt-5 pt-4 border-t grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm ${appTheme.borderSubtle} ${appTheme.textSecondary}`}>
                        <div className="flex items-center gap-2">
                          <Check className={`w-4 h-4 shrink-0 ${appTheme.isDark ? 'text-amber-300' : 'text-sky-600'}`} />
                          <span>Logo THPT Võ Thị Sáu</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check className={`w-4 h-4 shrink-0 ${appTheme.isDark ? 'text-amber-300' : 'text-sky-600'}`} />
                          <span>Đồng bộ đám mây tự động</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check className={`w-4 h-4 shrink-0 ${appTheme.isDark ? 'text-amber-300' : 'text-sky-600'}`} />
                          <span>Vào ngay không cần đăng nhập</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleEnterDefaultVTS}
                      className="vts-cta-shimmer w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 active:scale-[0.99] text-white font-extrabold text-base sm:text-lg shadow-lg shadow-sky-600/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer"
                    >
                      <span>Vào Ứng Dụng — Trường THPT Võ Thị Sáu</span>
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>
                )}

                {/* TAB 2: CUSTOM SCHOOL FOR OTHER TEACHERS */}
                {activeTab === 'other' && (
                  <form onSubmit={handleSubmitCustomSchool} className="space-y-5">
                    {/* School Level Selector */}
                    <div>
                      <label className={`block text-sm font-bold mb-2 ${appTheme.textPrimary}`}>
                        Cấp học (tự động cập nhật danh sách khối lớp)
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {SCHOOL_LEVEL_OPTIONS.map((lvl) => {
                          const active = schoolLevel === lvl;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => handleSchoolLevelChange(lvl)}
                              className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition-colors whitespace-nowrap cursor-pointer ${
                                active
                                  ? appTheme.isDark
                                    ? 'bg-amber-400 text-slate-950 border-amber-400'
                                    : 'bg-slate-900 text-white border-slate-900'
                                  : appTheme.isDark
                                  ? 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/15'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Dynamic Grades & Class Count Configuration per School Level */}
                    {(() => {
                      const stageGroups = groupGradesByLevel(gradeConfigs);
                      const totalClasses = gradeConfigs.reduce((sum, g) => sum + g.classCount, 0);
                      const sampleGrade = gradeConfigs.find((g) => g.classCount > 0)?.grade ?? gradeConfigs[0]?.grade ?? 10;
                      const hasPrimary = gradeConfigs.some((g) => g.grade <= 5);
                      const hasSecondary = gradeConfigs.some((g) => g.grade >= 6 && g.grade <= 9);
                      const hasHigh = gradeConfigs.some((g) => g.grade >= 10);

                      return (
                        <div className={`rounded-2xl p-4 border space-y-3 ${appTheme.subSurface}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className={`text-sm font-extrabold ${appTheme.textPrimary}`}>
                                Số lớp theo từng khối ({schoolLevel})
                              </span>
                              <p className={`text-xs ${appTheme.textSecondary}`}>
                                Nhập số lớp của mỗi khối — ví dụ: {formatClassName(sampleGrade, 1, classNaming)}
                              </p>
                            </div>
                            <span
                              className={`text-xs font-black px-2.5 py-1 rounded-lg border tabular-nums ${
                                appTheme.isDark
                                  ? 'bg-amber-400/20 text-amber-200 border-amber-400/40'
                                  : 'bg-sky-100 text-sky-900 border-sky-200'
                              }`}
                            >
                              {gradeConfigs.length} khối · {totalClasses} lớp
                            </span>
                          </div>

                          {/* Custom stage picker when "Khác" is selected */}
                          {schoolLevel === 'Khác' && (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`text-xs font-bold ${appTheme.textSecondary}`}>Chọn cấp có trong trường:</span>
                              {[
                                { id: 'primary' as const, label: 'Tiểu học (K1–5)', active: hasPrimary },
                                { id: 'secondary' as const, label: 'THCS (K6–9)', active: hasSecondary },
                                { id: 'high' as const, label: 'THPT (K10–12)', active: hasHigh },
                              ].map((st) => (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => toggleCustomStageForOther(st.id)}
                                  className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                    st.active
                                      ? appTheme.isDark
                                        ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                                        : 'bg-emerald-600 text-white border-emerald-600'
                                      : appTheme.isDark
                                      ? 'bg-white/5 text-slate-300 border-white/15'
                                      : 'bg-white text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {st.active ? '✓ ' : '+ '}{st.label}
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Grouped Grade Inputs (clearly separates 2-level / 3-level schools) */}
                          <div className="space-y-3">
                            {stageGroups.map((group) => (
                              <div key={group.key}>
                                {stageGroups.length > 1 && (
                                  <div className={`text-xs font-black uppercase tracking-wider mb-1.5 ${
                                    appTheme.isDark ? 'text-amber-300' : 'text-sky-700'
                                  }`}>
                                    {group.title}
                                  </div>
                                )}
                                <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-2">
                                  {group.grades.map((item) => (
                                    <div
                                      key={item.grade}
                                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border min-w-0 ${
                                        appTheme.isDark
                                          ? 'bg-white/8 border-white/15'
                                          : 'bg-white border-slate-200'
                                      }`}
                                    >
                                      <span className={`text-sm font-extrabold whitespace-nowrap shrink-0 ${appTheme.textPrimary}`}>
                                        Khối {item.grade}
                                      </span>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <input
                                          type="number"
                                          min={0}
                                          max={30}
                                          value={item.classCount}
                                          onChange={(e) =>
                                            handleGradeCountChange(item.grade, parseInt(e.target.value, 10))
                                          }
                                          aria-label={`Số lớp Khối ${item.grade}`}
                                          className={`w-14 py-1 px-1.5 rounded-lg border text-center text-sm font-black tabular-nums outline-none focus:ring-2 ${appTheme.inputSurface}`}
                                        />
                                        <span className={`text-xs font-semibold whitespace-nowrap ${appTheme.textSecondary}`}>lớp</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Class Naming Format Selector */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className={`text-xs font-bold mr-1 ${appTheme.textSecondary}`}>
                              Kiểu tên lớp:
                            </span>
                            {CLASS_NAMING_OPTIONS.map((opt) => {
                              const active = classNaming === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setClassNaming(opt.id)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                    active
                                      ? appTheme.isDark
                                        ? 'bg-amber-400 text-slate-950 border-amber-400'
                                        : 'bg-slate-900 text-white border-slate-900'
                                      : appTheme.isDark
                                      ? 'bg-white/8 text-slate-200 border-white/15 hover:bg-white/15'
                                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                  }`}
                                >
                                  {opt.example(sampleGrade)}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* School Name & Short Code */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                      <div className="sm:col-span-8">
                        <label
                          htmlFor="custom-school-name"
                          className={`block text-sm font-bold mb-1.5 ${appTheme.textPrimary}`}
                        >
                          Tên trường <span className="text-rose-500">*</span>
                        </label>
                        <input
                          id="custom-school-name"
                          type="text"
                          value={schoolName}
                          onChange={(e) => handleSchoolNameChange(e.target.value)}
                          placeholder="Ví dụ: Nguyễn Trãi, Lê Quý Đôn, Chu Văn An..."
                          autoFocus
                          className={`w-full px-4 py-3 rounded-xl border text-base font-semibold outline-none focus:ring-4 transition ${appTheme.inputSurface}`}
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label
                          htmlFor="custom-short-code"
                          className={`block text-sm font-bold mb-1.5 ${appTheme.textPrimary}`}
                        >
                          Viết tắt trên logo
                        </label>
                        <input
                          id="custom-short-code"
                          type="text"
                          maxLength={6}
                          value={shortCode}
                          onChange={(e) => {
                            setShortCode(e.target.value.toUpperCase());
                            setIsShortCodeEdited(true);
                          }}
                          placeholder="VD: NT, LQD"
                          className={`w-full px-3.5 py-3 rounded-xl border text-base font-bold uppercase tracking-wider outline-none focus:ring-4 transition ${appTheme.inputSurface}`}
                        />
                      </div>
                    </div>

                    {/* Optional Location, Private Key & Logo Upload */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                      <div className="sm:col-span-4">
                        <label
                          htmlFor="custom-school-location"
                          className={`block text-sm font-bold mb-1.5 ${appTheme.textPrimary}`}
                        >
                          Tỉnh / Thành phố
                        </label>
                        <input
                          id="custom-school-location"
                          type="text"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="VD: An Giang, TP.HCM"
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-sm sm:text-base outline-none focus:ring-4 transition ${appTheme.inputSurface}`}
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label
                          htmlFor="custom-school-private-key"
                          className={`block text-sm font-bold mb-1.5 ${appTheme.textPrimary}`}
                        >
                          Mã riêng tư tổ/trường
                        </label>
                        <input
                          id="custom-school-private-key"
                          type="text"
                          value={privateKey}
                          onChange={(e) => setPrivateKey(e.target.value)}
                          placeholder="VD: toan2026 (tùy chọn)"
                          title="Nhập mã bí mật riêng để tách kho đề của riêng tổ/trường mình và đồng bộ trên nhiều máy cùng nhập mã này"
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-sm sm:text-base outline-none focus:ring-4 transition ${appTheme.inputSurface}`}
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label className={`block text-sm font-bold mb-1.5 ${appTheme.textPrimary}`}>
                          Ảnh logo trường
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            ref={logoFileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleLogoUpload}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => logoFileInputRef.current?.click()}
                            className={`flex-1 py-2.5 px-3 rounded-xl border text-sm font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                              appTheme.isDark
                                ? 'border-white/20 bg-white/10 hover:bg-white/15 text-white'
                                : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700'
                            }`}
                          >
                            <ImagePlus className="w-4 h-4 shrink-0" />
                            <span>{logoDataUrl ? 'Đổi ảnh' : 'Tải logo'}</span>
                          </button>
                          {logoDataUrl && (
                            <button
                              type="button"
                              onClick={() => setLogoDataUrl(undefined)}
                              className="p-2.5 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 transition cursor-pointer"
                              title="Xóa ảnh để dùng huy hiệu tên trường tự động"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Theme Swatch Picker */}
                    <div>
                      <label className={`block text-sm font-bold mb-2 ${appTheme.textPrimary}`}>
                        Màu sắc nhận diện của trường
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        {THEME_KEYS.map((key) => {
                          const t = SCHOOL_THEMES[key];
                          const isSelected = accentTheme === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setAccentTheme(key)}
                              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold border transition cursor-pointer whitespace-nowrap ${
                                isSelected
                                  ? appTheme.isDark
                                    ? 'border-amber-400 bg-amber-400 text-slate-950'
                                    : 'border-slate-900 bg-slate-900 text-white'
                                  : appTheme.isDark
                                  ? 'border-white/20 bg-white/10 text-slate-200 hover:bg-white/15'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/60"
                                style={{ backgroundColor: t.swatch }}
                              />
                              <span>{t.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Welcome Message Editor */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor="custom-welcome-msg"
                          className={`text-sm font-bold ${appTheme.textPrimary}`}
                        >
                          Câu chào mừng (tự động cập nhật theo tên trường)
                        </label>
                        {isWelcomeEdited && schoolName.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsWelcomeEdited(false);
                              setWelcomeMessage(
                                buildDefaultWelcomeMessage(
                                  buildFullSchoolName(schoolLevel, schoolName)
                                )
                              );
                            }}
                            className={`inline-flex items-center gap-1 text-sm font-semibold cursor-pointer ${appTheme.textSecondary} hover:underline`}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Khôi phục mẫu</span>
                          </button>
                        )}
                      </div>
                      <textarea
                        id="custom-welcome-msg"
                        rows={2}
                        value={welcomeMessage}
                        onChange={(e) => {
                          setWelcomeMessage(e.target.value);
                          setIsWelcomeEdited(true);
                        }}
                        placeholder={buildDefaultWelcomeMessage(computedFullName)}
                        className={`w-full px-4 py-3 rounded-xl border text-sm sm:text-base outline-none focus:ring-4 transition resize-none ${appTheme.inputSurface}`}
                      />
                    </div>

                    {formError && (
                      <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-sm font-semibold">
                        {formError}
                      </div>
                    )}

                    <button
                      type="submit"
                      className={`vts-cta-shimmer w-full py-4 px-6 rounded-2xl ${activeTheme.primaryButton} active:scale-[0.99] text-white font-extrabold text-base sm:text-lg shadow-md transition-all flex items-center justify-center gap-2.5 cursor-pointer`}
                    >
                      <span>Vào Ứng Dụng Với Giao Diện Trường Mới</span>
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </form>
                )}
              </div>

              {/* Subtle Footer Note */}
              <div className={`mt-6 pt-4 border-t text-sm flex items-center justify-between gap-4 flex-wrap ${appTheme.borderSubtle} ${appTheme.textSecondary}`}>
                <span>Thầy cô có thể quay lại đổi trường bất cứ lúc nào từ thanh tiêu đề.</span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
