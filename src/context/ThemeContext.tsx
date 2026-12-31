import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppStyleId, FontScaleId, MotionLevel } from '../types';

export interface AppThemeConfig {
  id: AppStyleId;
  name: string;
  shortName: string;
  tagline: string;
  icon: string;
  isDark: boolean;
  /** Preview swatch palette for the theme picker tile */
  previewGradient: string;
  previewAccent: string;
  previewCard: string;
  /** Main page canvas classes */
  pageCanvas: string;
  /** Presentation stage canvas classes */
  stageCanvas: string;
  /** Primary card container (Setup panels, Session bar, Modals) */
  cardSurface: string;
  /** Subtle inner surface (sub-cards, voice bar, STT box) */
  subSurface: string;
  /** Collapsible section header surface */
  cardHeaderBg: string;
  /** Hairline border token */
  borderSubtle: string;
  /** Primary body text */
  textPrimary: string;
  /** Secondary muted text */
  textSecondary: string;
  /** Textarea / Input styling */
  inputSurface: string;
  /** Segmented tab container */
  tabTrack: string;
  /** Inactive tab button */
  tabInactive: string;
  /** Active tab button (standard) */
  tabActive: string;
  /** Presentation top header bar */
  stageHeader: string;
  /** Presentation IDLE card */
  stageIdleCard: string;
  /** Presentation Question card */
  questionCard: string;
  /** Presentation Option card idle state */
  optionIdle: string;
  /** Presentation Option badge idle state */
  optionBadgeIdle: string;
  /** Presentation Explanation box */
  explanationBox: string;
  /** Presentation bottom action bar */
  stageActionBar: string;
  /** Presentation footer */
  stageFooter: string;
  /** Accent highlight gradient for headings */
  headingGradient: string;
  /** Primary CTA button classes */
  primaryCta: string;
  /** Question counter pill */
  counterBadge: string;
}

export const APP_THEMES: Record<AppStyleId, AppThemeConfig> = {
  campus: {
    id: 'campus',
    name: 'Học Đường Sáng Tạo',
    shortName: 'Học Đường',
    tagline: 'Tươi sáng, sắc nét, chuẩn giảng đường hiện đại',
    icon: '☀️',
    isDark: false,
    previewGradient: 'linear-gradient(135deg, #e0f2fe 0%, #f8fafc 55%, #dbeafe 100%)',
    previewAccent: '#0284c7',
    previewCard: '#ffffff',
    pageCanvas: 'bg-gradient-to-br from-sky-50 via-slate-50 to-indigo-50/70 text-slate-900',
    stageCanvas: 'bg-gradient-to-br from-sky-50 via-blue-50/50 to-indigo-100/60 text-slate-900',
    cardSurface: 'bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-lg shadow-slate-200/50',
    subSurface: 'bg-slate-50/90 border border-slate-200/80',
    cardHeaderBg: 'bg-gradient-to-r from-sky-50/90 via-indigo-50/50 to-blue-50/70 border-b border-slate-200/70',
    borderSubtle: 'border-slate-200',
    textPrimary: 'text-slate-900',
    textSecondary: 'text-slate-600',
    inputSurface: 'bg-slate-50/70 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:ring-sky-500/30 focus:border-sky-500',
    tabTrack: 'bg-slate-200/85',
    tabInactive: 'text-slate-600 hover:text-slate-900',
    tabActive: 'bg-white text-sky-800 shadow-sm',
    stageHeader: 'bg-white/90 backdrop-blur-xl border-b border-sky-200/80 text-slate-900 shadow-sm',
    stageIdleCard: 'bg-white/94 backdrop-blur-2xl border-2 border-sky-200/80 shadow-2xl text-slate-900',
    questionCard: 'bg-white/96 backdrop-blur-xl border-4 border-sky-300 shadow-2xl text-slate-900',
    optionIdle: 'bg-white border-2 border-sky-200/90 text-slate-900 hover:border-sky-500 hover:bg-sky-50/50 hover:shadow-xl',
    optionBadgeIdle: 'bg-sky-100 text-sky-900',
    explanationBox: 'bg-sky-50/95 border-2 border-sky-200 text-slate-900',
    stageActionBar: 'bg-white/90 backdrop-blur-md border border-sky-200/80 text-slate-800 shadow-md',
    stageFooter: 'bg-white/60 border-t border-sky-200/60 text-slate-600',
    headingGradient: 'from-sky-700 via-blue-700 to-indigo-700',
    primaryCta: 'from-rose-600 via-red-600 to-amber-500 hover:from-rose-700 hover:via-red-700 hover:to-amber-600 shadow-rose-300/60',
    counterBadge: 'from-sky-600 to-blue-700 text-white',
  },

  gala: {
    id: 'gala',
    name: 'Sân Khấu Gameshow',
    shortName: 'Sân Khấu',
    tagline: 'Ánh đèn spotlight vàng rực rỡ như trường quay truyền hình',
    icon: '🎭',
    isDark: true,
    previewGradient: 'linear-gradient(135deg, #07122b 0%, #172554 55%, #3b1d5e 100%)',
    previewAccent: '#f59e0b',
    previewCard: '#111d3a',
    pageCanvas: 'bg-gradient-to-br from-[#060d20] via-[#0d1b3e] to-[#1a1338] text-slate-100',
    stageCanvas: 'bg-gradient-to-b from-[#050b1c] via-[#0c1a3d] to-[#191038] text-slate-100',
    cardSurface: 'bg-[#0f1c38]/92 backdrop-blur-xl border border-amber-400/25 shadow-2xl shadow-black/40',
    subSurface: 'bg-[#16274b]/80 border border-slate-700/80',
    cardHeaderBg: 'bg-gradient-to-r from-[#16284f] via-[#1c2b56] to-[#241e4d] border-b border-amber-400/20',
    borderSubtle: 'border-slate-700/80',
    textPrimary: 'text-slate-50',
    textSecondary: 'text-slate-300',
    inputSurface: 'bg-[#091329] border-slate-600 text-slate-100 placeholder:text-slate-400 focus:ring-amber-400/35 focus:border-amber-400',
    tabTrack: 'bg-[#091329]/90 border border-slate-700/80',
    tabInactive: 'text-slate-300 hover:text-white',
    tabActive: 'bg-amber-400 text-slate-950 shadow-md',
    stageHeader: 'bg-[#091329]/90 backdrop-blur-xl border-b border-amber-400/25 text-slate-100 shadow-lg',
    stageIdleCard: 'bg-[#0e1b38]/90 backdrop-blur-2xl border-2 border-amber-400/35 shadow-[0_0_60px_rgba(245,158,11,0.18)] text-slate-50',
    questionCard: 'bg-[#0f1d3d]/95 backdrop-blur-xl border-4 border-amber-400/75 shadow-[0_0_55px_rgba(251,191,36,0.22)] text-white',
    optionIdle: 'bg-[#15274e]/95 border-2 border-blue-400/35 text-white hover:border-amber-400 hover:bg-[#1b3262] hover:shadow-[0_0_25px_rgba(251,191,36,0.28)]',
    optionBadgeIdle: 'bg-amber-400 text-slate-950',
    explanationBox: 'bg-[#132548]/95 border-2 border-amber-400/40 text-slate-100',
    stageActionBar: 'bg-[#0c1833]/92 backdrop-blur-xl border border-amber-400/25 text-slate-100 shadow-xl',
    stageFooter: 'bg-[#060d20]/70 border-t border-amber-400/20 text-slate-300',
    headingGradient: 'from-amber-300 via-yellow-200 to-orange-400',
    primaryCta: 'from-amber-500 via-orange-500 to-rose-600 hover:from-amber-400 hover:via-orange-500 hover:to-rose-500 shadow-amber-500/35',
    counterBadge: 'from-amber-400 to-orange-500 text-slate-950',
  },

  galaxy: {
    id: 'galaxy',
    name: 'Vũ Trụ Khám Phá',
    shortName: 'Vũ Trụ',
    tagline: 'Ngân hà lấp lánh, sao băng và cực quang huyền ảo',
    icon: '🌌',
    isDark: true,
    previewGradient: 'linear-gradient(135deg, #090720 0%, #1e1145 50%, #0e3854 100%)',
    previewAccent: '#22d3ee',
    previewCard: '#141133',
    pageCanvas: 'bg-gradient-to-br from-[#070518] via-[#130d35] to-[#08243a] text-slate-100',
    stageCanvas: 'bg-gradient-to-b from-[#050314] via-[#120b34] to-[#07223a] text-slate-100',
    cardSurface: 'bg-[#120f2e]/90 backdrop-blur-xl border border-cyan-400/25 shadow-2xl shadow-indigo-950/50',
    subSurface: 'bg-[#1a1642]/80 border border-indigo-400/25',
    cardHeaderBg: 'bg-gradient-to-r from-[#1a1444] via-[#221754] to-[#11314d] border-b border-cyan-400/20',
    borderSubtle: 'border-indigo-500/30',
    textPrimary: 'text-slate-50',
    textSecondary: 'text-indigo-200',
    inputSurface: 'bg-[#0b0820] border-indigo-500/45 text-slate-100 placeholder:text-indigo-300/60 focus:ring-cyan-400/35 focus:border-cyan-400',
    tabTrack: 'bg-[#0a071e]/90 border border-indigo-500/35',
    tabInactive: 'text-indigo-200 hover:text-white',
    tabActive: 'bg-cyan-400 text-slate-950 shadow-md',
    stageHeader: 'bg-[#0b0822]/90 backdrop-blur-xl border-b border-cyan-400/25 text-slate-100 shadow-lg',
    stageIdleCard: 'bg-[#120e30]/88 backdrop-blur-2xl border-2 border-cyan-400/35 shadow-[0_0_65px_rgba(34,211,238,0.2)] text-slate-50',
    questionCard: 'bg-[#141038]/94 backdrop-blur-xl border-4 border-cyan-400/70 shadow-[0_0_55px_rgba(34,211,238,0.24)] text-white',
    optionIdle: 'bg-[#1b1648]/92 border-2 border-indigo-400/40 text-white hover:border-cyan-400 hover:bg-[#231d5c] hover:shadow-[0_0_26px_rgba(34,211,238,0.3)]',
    optionBadgeIdle: 'bg-cyan-400 text-slate-950',
    explanationBox: 'bg-[#171342]/95 border-2 border-cyan-400/40 text-slate-100',
    stageActionBar: 'bg-[#0e0b29]/92 backdrop-blur-xl border border-cyan-400/25 text-slate-100 shadow-xl',
    stageFooter: 'bg-[#070518]/75 border-t border-cyan-400/20 text-indigo-200',
    headingGradient: 'from-cyan-300 via-sky-200 to-fuchsia-300',
    primaryCta: 'from-cyan-500 via-indigo-600 to-fuchsia-600 hover:from-cyan-400 hover:via-indigo-500 hover:to-fuchsia-500 shadow-cyan-500/35',
    counterBadge: 'from-cyan-400 to-indigo-500 text-slate-950',
  },

  botanical: {
    id: 'botanical',
    name: 'Thiên Nhiên Xanh Mát',
    shortName: 'Thiên Nhiên',
    tagline: 'Sắc xanh dịu mắt, ánh nắng trong lành, giảm mỏi mắt',
    icon: '🌿',
    isDark: false,
    previewGradient: 'linear-gradient(135deg, #d1fae5 0%, #f0fdf4 55%, #ccfbf1 100%)',
    previewAccent: '#059669',
    previewCard: '#ffffff',
    pageCanvas: 'bg-gradient-to-br from-emerald-50 via-teal-50/70 to-lime-50/70 text-slate-900',
    stageCanvas: 'bg-gradient-to-br from-emerald-50 via-teal-50/70 to-cyan-50/80 text-slate-900',
    cardSurface: 'bg-white/95 backdrop-blur-md border border-emerald-200/90 shadow-lg shadow-emerald-200/40',
    subSurface: 'bg-emerald-50/60 border border-emerald-200/75',
    cardHeaderBg: 'bg-gradient-to-r from-emerald-50 via-teal-50/80 to-lime-50/70 border-b border-emerald-200/70',
    borderSubtle: 'border-emerald-200',
    textPrimary: 'text-slate-900',
    textSecondary: 'text-emerald-900/75',
    inputSurface: 'bg-white border-emerald-300 text-slate-900 placeholder:text-slate-400 focus:ring-emerald-500/30 focus:border-emerald-600',
    tabTrack: 'bg-emerald-100/90',
    tabInactive: 'text-emerald-900/75 hover:text-emerald-950',
    tabActive: 'bg-white text-emerald-800 shadow-sm',
    stageHeader: 'bg-white/90 backdrop-blur-xl border-b border-emerald-200 text-slate-900 shadow-sm',
    stageIdleCard: 'bg-white/94 backdrop-blur-2xl border-2 border-emerald-200 shadow-2xl text-slate-900',
    questionCard: 'bg-white/96 backdrop-blur-xl border-4 border-emerald-400 shadow-2xl text-slate-900',
    optionIdle: 'bg-white border-2 border-emerald-200 text-slate-900 hover:border-emerald-500 hover:bg-emerald-50/50 hover:shadow-xl',
    optionBadgeIdle: 'bg-emerald-100 text-emerald-900',
    explanationBox: 'bg-emerald-50/95 border-2 border-emerald-200 text-slate-900',
    stageActionBar: 'bg-white/90 backdrop-blur-md border border-emerald-200 text-slate-800 shadow-md',
    stageFooter: 'bg-white/65 border-t border-emerald-200/70 text-emerald-900/75',
    headingGradient: 'from-emerald-700 via-teal-700 to-cyan-700',
    primaryCta: 'from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-700 hover:via-teal-700 hover:to-cyan-700 shadow-emerald-300/60',
    counterBadge: 'from-emerald-600 to-teal-600 text-white',
  },

  sunset: {
    id: 'sunset',
    name: 'Lễ Hội Hoàng Hôn',
    shortName: 'Lễ Hội',
    tagline: 'Rực rỡ, ấm áp cho các ngày hội 20/11, 20/10, 26/3',
    icon: '🎉',
    isDark: false,
    previewGradient: 'linear-gradient(135deg, #ffedd5 0%, #fff1f2 52%, #fef3c7 100%)',
    previewAccent: '#e11d48',
    previewCard: '#ffffff',
    pageCanvas: 'bg-gradient-to-br from-orange-50 via-rose-50/80 to-amber-50 text-slate-900',
    stageCanvas: 'bg-gradient-to-br from-amber-50 via-rose-50/85 to-orange-100/70 text-slate-900',
    cardSurface: 'bg-white/95 backdrop-blur-md border border-rose-200/90 shadow-lg shadow-orange-200/40',
    subSurface: 'bg-orange-50/60 border border-amber-200/80',
    cardHeaderBg: 'bg-gradient-to-r from-amber-50 via-orange-50/80 to-rose-50/80 border-b border-rose-200/70',
    borderSubtle: 'border-rose-200',
    textPrimary: 'text-slate-900',
    textSecondary: 'text-rose-950/75',
    inputSurface: 'bg-white border-rose-200 text-slate-900 placeholder:text-slate-400 focus:ring-rose-500/30 focus:border-rose-500',
    tabTrack: 'bg-rose-100/85',
    tabInactive: 'text-rose-900/75 hover:text-rose-950',
    tabActive: 'bg-white text-rose-700 shadow-sm',
    stageHeader: 'bg-white/90 backdrop-blur-xl border-b border-rose-200 text-slate-900 shadow-sm',
    stageIdleCard: 'bg-white/94 backdrop-blur-2xl border-2 border-amber-300/80 shadow-2xl text-slate-900',
    questionCard: 'bg-white/96 backdrop-blur-xl border-4 border-rose-300 shadow-2xl text-slate-900',
    optionIdle: 'bg-white border-2 border-amber-200 text-slate-900 hover:border-rose-500 hover:bg-rose-50/40 hover:shadow-xl',
    optionBadgeIdle: 'bg-rose-100 text-rose-900',
    explanationBox: 'bg-amber-50/95 border-2 border-amber-200 text-slate-900',
    stageActionBar: 'bg-white/90 backdrop-blur-md border border-rose-200 text-slate-800 shadow-md',
    stageFooter: 'bg-white/65 border-t border-rose-200/70 text-rose-900/75',
    headingGradient: 'from-rose-600 via-orange-600 to-amber-600',
    primaryCta: 'from-rose-600 via-orange-500 to-amber-500 hover:from-rose-700 hover:via-orange-600 hover:to-amber-600 shadow-orange-300/60',
    counterBadge: 'from-rose-600 to-orange-500 text-white',
  },

  chalkboard: {
    id: 'chalkboard',
    name: 'Bảng Phấn Cổ Điển',
    shortName: 'Bảng Phấn',
    tagline: 'Bảng xanh lớp học cổ điển, chữ phấn trắng tương phản cao',
    icon: '🖍️',
    isDark: true,
    previewGradient: 'linear-gradient(135deg, #0d261f 0%, #14382d 55%, #1d4a3b 100%)',
    previewAccent: '#fde047',
    previewCard: '#15372d',
    pageCanvas: 'bg-gradient-to-br from-[#0b211b] via-[#123329] to-[#0f2b23] text-stone-100',
    stageCanvas: 'bg-gradient-to-b from-[#0a1f19] via-[#13382c] to-[#0d2820] text-stone-100',
    cardSurface: 'bg-[#14352b]/92 backdrop-blur-xl border-2 border-[#3b6e5c]/60 shadow-2xl shadow-black/40',
    subSurface: 'bg-[#1a4337]/80 border border-[#3b6e5c]/55',
    cardHeaderBg: 'bg-gradient-to-r from-[#194236] via-[#1e4d3f] to-[#163c31] border-b border-[#3b6e5c]/50',
    borderSubtle: 'border-[#3b6e5c]/55',
    textPrimary: 'text-stone-50',
    textSecondary: 'text-emerald-100/80',
    inputSurface: 'bg-[#0d241d] border-[#3b6e5c] text-stone-50 placeholder:text-emerald-200/50 focus:ring-yellow-300/35 focus:border-yellow-300',
    tabTrack: 'bg-[#0d241d]/90 border border-[#3b6e5c]/60',
    tabInactive: 'text-emerald-100/80 hover:text-white',
    tabActive: 'bg-yellow-300 text-stone-950 shadow-md',
    stageHeader: 'bg-[#0d241d]/92 backdrop-blur-xl border-b border-[#3b6e5c]/60 text-stone-50 shadow-lg',
    stageIdleCard: 'bg-[#13352a]/92 backdrop-blur-2xl border-4 border-[#c9975b]/70 shadow-2xl text-stone-50',
    questionCard: 'bg-[#153a2e]/95 backdrop-blur-xl border-4 border-[#d4a36a]/85 shadow-2xl text-stone-50',
    optionIdle: 'bg-[#1b4638]/92 border-2 border-emerald-300/35 text-stone-50 hover:border-yellow-300 hover:bg-[#225544] hover:shadow-xl',
    optionBadgeIdle: 'bg-yellow-300 text-stone-950',
    explanationBox: 'bg-[#184033]/95 border-2 border-yellow-300/45 text-stone-100',
    stageActionBar: 'bg-[#0f2921]/92 backdrop-blur-xl border border-[#3b6e5c]/60 text-stone-100 shadow-xl',
    stageFooter: 'bg-[#0a1f19]/75 border-t border-[#3b6e5c]/50 text-emerald-100/75',
    headingGradient: 'from-yellow-200 via-amber-200 to-lime-200',
    primaryCta: 'from-amber-500 via-yellow-500 to-orange-500 hover:from-amber-400 hover:via-yellow-400 hover:to-orange-400 shadow-amber-500/30',
    counterBadge: 'from-yellow-300 to-amber-400 text-stone-950',
  },
};

export const APP_THEME_LIST: AppThemeConfig[] = [
  APP_THEMES.campus,
  APP_THEMES.gala,
  APP_THEMES.galaxy,
  APP_THEMES.botanical,
  APP_THEMES.sunset,
  APP_THEMES.chalkboard,
];

export interface FontScaleConfig {
  id: FontScaleId;
  label: string;
  shortLabel: string;
  rootPx: number;
  percentLabel: string;
}

export const FONT_SCALES: Record<FontScaleId, FontScaleConfig> = {
  normal: {
    id: 'normal',
    label: 'Chuẩn · Mặc định (100%)',
    shortLabel: 'Chuẩn',
    rootPx: 16,
    percentLabel: '100%',
  },
  large: {
    id: 'large',
    label: 'Lớn (108%)',
    shortLabel: 'Lớn',
    rootPx: 17.3,
    percentLabel: '108%',
  },
  xlarge: {
    id: 'xlarge',
    label: 'Rất lớn (118%)',
    shortLabel: 'Rất lớn',
    rootPx: 18.9,
    percentLabel: '118%',
  },
  projector: {
    id: 'projector',
    label: 'Siêu lớn · Máy chiếu (128%)',
    shortLabel: 'Máy chiếu',
    rootPx: 20.5,
    percentLabel: '128%',
  },
};

export const FONT_SCALE_ORDER: FontScaleId[] = ['normal', 'large', 'xlarge', 'projector'];

const STORAGE_STYLE_KEY = 'vts_app_style_v1';
const STORAGE_FONT_KEY = 'vts_font_scale_v2';
const STORAGE_MOTION_KEY = 'vts_motion_level_v1';

interface ThemeContextValue {
  styleId: AppStyleId;
  setStyleId: (id: AppStyleId) => void;
  theme: AppThemeConfig;
  fontScale: FontScaleId;
  setFontScale: (scale: FontScaleId) => void;
  increaseFontScale: () => void;
  decreaseFontScale: () => void;
  motionLevel: MotionLevel;
  setMotionLevel: (level: MotionLevel) => void;
  /** Incrementing counters to trigger instant classroom visual bursts from anywhere */
  starBurstTick: number;
  attentionWaveTick: number;
  triggerStarBurst: () => void;
  triggerAttentionWave: () => void;
  resetTransientEffects: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [styleId, setStyleIdState] = useState<AppStyleId>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_STYLE_KEY) as AppStyleId | null;
      if (saved && APP_THEMES[saved]) return saved;
    }
    return 'campus';
  });

  const [fontScale, setFontScaleState] = useState<FontScaleId>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_FONT_KEY) as FontScaleId | null;
      if (saved && FONT_SCALES[saved]) return saved;
    }
    return 'normal';
  });

  const [motionLevel, setMotionLevelState] = useState<MotionLevel>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_MOTION_KEY) as MotionLevel | null;
      if (saved === 'vivid' || saved === 'gentle' || saved === 'off') return saved;
    }
    return 'vivid';
  });

  const [starBurstTick, setStarBurstTick] = useState(0);
  const [attentionWaveTick, setAttentionWaveTick] = useState(0);

  const theme = APP_THEMES[styleId] || APP_THEMES.campus;

  const setStyleId = (id: AppStyleId) => {
    setStyleIdState(id);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_STYLE_KEY, id);
    }
  };

  const setFontScale = (scale: FontScaleId) => {
    setFontScaleState(scale);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_FONT_KEY, scale);
    }
  };

  const increaseFontScale = () => {
    const idx = FONT_SCALE_ORDER.indexOf(fontScale);
    if (idx < FONT_SCALE_ORDER.length - 1) {
      setFontScale(FONT_SCALE_ORDER[idx + 1]);
    }
  };

  const decreaseFontScale = () => {
    const idx = FONT_SCALE_ORDER.indexOf(fontScale);
    if (idx > 0) {
      setFontScale(FONT_SCALE_ORDER[idx - 1]);
    }
  };

  const setMotionLevel = (level: MotionLevel) => {
    setMotionLevelState(level);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_MOTION_KEY, level);
    }
  };

  const triggerStarBurst = () => setStarBurstTick((t) => t + 1);
  const triggerAttentionWave = () => setAttentionWaveTick((t) => t + 1);
  const resetTransientEffects = () => {
    setStarBurstTick(0);
    setAttentionWaveTick(0);
  };

  // Sync root CSS variable, dark class, and data-motion attribute to <html>
  useEffect(() => {
    const root = document.documentElement;
    const cfg = FONT_SCALES[fontScale] || FONT_SCALES.normal;
    root.style.setProperty('--app-root-font-size', `${cfg.rootPx}px`);
    root.setAttribute('data-theme', styleId);
    root.setAttribute('data-motion', motionLevel);
    if (theme.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [styleId, fontScale, motionLevel, theme.isDark]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      styleId,
      setStyleId,
      theme,
      fontScale,
      setFontScale,
      increaseFontScale,
      decreaseFontScale,
      motionLevel,
      setMotionLevel,
      starBurstTick,
      attentionWaveTick,
      triggerStarBurst,
      triggerAttentionWave,
      resetTransientEffects,
    }),
    [styleId, theme, fontScale, motionLevel, starBurstTick, attentionWaveTick]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used within ThemeProvider');
  }
  return ctx;
}
