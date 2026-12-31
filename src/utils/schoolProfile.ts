import { ClassNamingStyle, SchoolProfile, SchoolThemeKey } from '../types';
import { DEFAULT_VTS_GRADES, sanitizeGradeConfigs } from './gradeConfig';

export const DEFAULT_VTS_SCHOOL_ID = 'thpt_vo_thi_sau';
export const SCHOOL_PROFILE_STORAGE_KEY = 'vts_active_school_profile_v1';
export const CUSTOM_SCHOOL_HISTORY_KEY = 'vts_custom_school_last_v1';

export const DEFAULT_VTS_PROFILE: SchoolProfile = {
  schoolId: DEFAULT_VTS_SCHOOL_ID,
  isDefaultVTS: true,
  schoolLevel: 'THPT',
  schoolName: 'Võ Thị Sáu',
  fullName: 'Trường THPT Võ Thị Sáu',
  shortCode: 'VTS',
  welcomeMessage:
    'Chào mừng toàn thể quý thầy cô cùng các bạn học sinh Trường THPT Võ Thị Sáu đến với buổi sinh hoạt chuyên đề ngày hôm nay!',
  location: '',
  privateKey: '',
  logoDataUrl: undefined,
  accentTheme: 'sky',
  gradeConfigs: DEFAULT_VTS_GRADES.map((g) => ({ ...g })),
  classNaming: 'A_NUM',
};

export interface SchoolThemeTokens {
  label: string;
  swatch: string;
  bannerGradient: string;
  bannerBorder: string;
  emblemInnerGradient: string;
  emblemOuterGradient: string;
  compactRing: string;
  compactText: string;
  compactSubtext: string;
  compactBorder: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  primaryButton: string;
  ringFocus: string;
}

export const SCHOOL_THEMES: Record<SchoolThemeKey, SchoolThemeTokens> = {
  sky: {
    label: 'Xanh Thiên Thanh',
    swatch: '#0284c7',
    bannerGradient: 'from-sky-500 via-blue-600 to-cyan-600',
    bannerBorder: 'border-sky-200/50',
    emblemInnerGradient: 'from-sky-600 to-blue-800',
    emblemOuterGradient: 'from-cyan-200 via-white to-sky-100',
    compactRing: 'from-sky-500 via-blue-600 to-cyan-400',
    compactText: 'text-sky-900',
    compactSubtext: 'text-sky-600',
    compactBorder: 'border-sky-100',
    badgeBg: 'bg-sky-100',
    badgeText: 'text-sky-800',
    badgeBorder: 'border-sky-200',
    primaryButton: 'bg-sky-600 hover:bg-sky-700',
    ringFocus: 'focus:ring-sky-500/25 focus:border-sky-500',
  },
  crimson: {
    label: 'Đỏ Truyền Thống',
    swatch: '#be123c',
    bannerGradient: 'from-rose-700 via-red-700 to-amber-700',
    bannerBorder: 'border-rose-200/50',
    emblemInnerGradient: 'from-red-700 to-rose-900',
    emblemOuterGradient: 'from-amber-200 via-white to-rose-100',
    compactRing: 'from-rose-600 via-red-600 to-amber-500',
    compactText: 'text-rose-950',
    compactSubtext: 'text-rose-700',
    compactBorder: 'border-rose-100',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-800',
    badgeBorder: 'border-rose-200',
    primaryButton: 'bg-rose-700 hover:bg-rose-800',
    ringFocus: 'focus:ring-rose-500/25 focus:border-rose-500',
  },
  emerald: {
    label: 'Xanh Ngọc Lục',
    swatch: '#047857',
    bannerGradient: 'from-emerald-600 via-teal-600 to-cyan-700',
    bannerBorder: 'border-emerald-200/50',
    emblemInnerGradient: 'from-emerald-700 to-teal-900',
    emblemOuterGradient: 'from-emerald-200 via-white to-teal-100',
    compactRing: 'from-emerald-500 via-teal-600 to-cyan-500',
    compactText: 'text-emerald-950',
    compactSubtext: 'text-emerald-700',
    compactBorder: 'border-emerald-100',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800',
    badgeBorder: 'border-emerald-200',
    primaryButton: 'bg-emerald-700 hover:bg-emerald-800',
    ringFocus: 'focus:ring-emerald-500/25 focus:border-emerald-500',
  },
  indigo: {
    label: 'Xanh Chàm Học Thuật',
    swatch: '#4338ca',
    bannerGradient: 'from-indigo-600 via-blue-700 to-slate-800',
    bannerBorder: 'border-indigo-200/50',
    emblemInnerGradient: 'from-indigo-700 to-slate-900',
    emblemOuterGradient: 'from-indigo-200 via-white to-blue-100',
    compactRing: 'from-indigo-500 via-blue-600 to-slate-600',
    compactText: 'text-indigo-950',
    compactSubtext: 'text-indigo-700',
    compactBorder: 'border-indigo-100',
    badgeBg: 'bg-indigo-100',
    badgeText: 'text-indigo-800',
    badgeBorder: 'border-indigo-200',
    primaryButton: 'bg-indigo-700 hover:bg-indigo-800',
    ringFocus: 'focus:ring-indigo-500/25 focus:border-indigo-500',
  },
  amber: {
    label: 'Vàng Hổ Phách',
    swatch: '#b45309',
    bannerGradient: 'from-amber-600 via-orange-600 to-rose-700',
    bannerBorder: 'border-amber-200/50',
    emblemInnerGradient: 'from-amber-700 to-orange-900',
    emblemOuterGradient: 'from-yellow-200 via-white to-amber-100',
    compactRing: 'from-amber-500 via-orange-600 to-rose-500',
    compactText: 'text-amber-950',
    compactSubtext: 'text-amber-700',
    compactBorder: 'border-amber-100',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-900',
    badgeBorder: 'border-amber-200',
    primaryButton: 'bg-amber-600 hover:bg-amber-700',
    ringFocus: 'focus:ring-amber-500/25 focus:border-amber-500',
  },
};

export function getSchoolTheme(themeKey?: SchoolThemeKey): SchoolThemeTokens {
  return SCHOOL_THEMES[themeKey || 'sky'] || SCHOOL_THEMES.sky;
}

function stripDiacritics(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/**
 * Generates a strict, URL/Firestore-safe unique schoolId isolating each school's private workspace.
 * Never collides with DEFAULT_VTS_SCHOOL_ID ('thpt_vo_thi_sau').
 */
export function buildSchoolId(
  schoolLevel: string,
  schoolName: string,
  location = '',
  privateKey = ''
): string {
  const full = buildFullSchoolName(schoolLevel, schoolName);
  const baseSlug = stripDiacritics(full)
    .toLowerCase()
    .replace(/^truong\s+/, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);

  const locSlug = location.trim()
    ? '_' +
      stripDiacritics(location)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 20)
    : '';

  const keySlug = privateKey.trim()
    ? '__' +
      stripDiacritics(privateKey)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 24)
    : '';

  let id = `school_${baseSlug || 'custom'}${locSlug}${keySlug}`;
  id = id.replace(/_+/g, '_').replace(/^_+|_+$/g, '').slice(0, 96);

  if (!id || id === DEFAULT_VTS_SCHOOL_ID) {
    id = 'school_custom_other';
  }
  return id;
}

/**
 * Cleanly extracts a short monogram (2-5 chars) from a Vietnamese school name.
 * e.g. "Nguyễn Thị Minh Khai" -> "NTMK", "Lê Quý Đôn" -> "LQD", "Trần Phú" -> "TP"
 */
export function generateShortCode(schoolName: string, schoolLevel = ''): string {
  const cleaned = schoolName
    .replace(
      /^(?:trường\s+)?(?:thpt|thcs|tiểu\s+học\s*&\s*thcs|tiểu\s+học|th\s*&\s*thcs|thcs\s*&\s*thpt|liên\s+cấp(?:\s*\(1-12\))?|ptdtnt|chuyên)\s+/i,
      ''
    )
    .trim();

  if (!cleaned) {
    return schoolLevel ? schoolLevel.slice(0, 4).toUpperCase() : 'EDU';
  }

  const words = cleaned
    .split(/[\s\-–]+/)
    .map((w) => w.replace(/[^a-zA-ZÀ-ỹ0-9]/g, ''))
    .filter(Boolean);

  if (words.length === 0) return 'EDU';
  if (words.length === 1) {
    return stripDiacritics(words[0]).slice(0, 4).toUpperCase();
  }

  const initials = words
    .map((w) => stripDiacritics(w[0] || ''))
    .join('')
    .toUpperCase();

  return initials.slice(0, 5) || 'EDU';
}

/**
 * Strips redundant prefix words ("Trường", "THPT", "THCS"...) for clean display inside circular emblems.
 */
export function extractCoreSchoolName(schoolName: string, schoolLevel = ''): string {
  let core = schoolName.trim();
  core = core.replace(/^trường\s+/i, '').trim();
  if (schoolLevel) {
    const escapedLevel = schoolLevel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    core = core.replace(new RegExp(`^${escapedLevel}\\s+`, 'i'), '').trim();
  }
  return core || schoolName.trim();
}

/**
 * Builds the formal full name while avoiding duplicated "Trường" or level prefixes.
 */
export function buildFullSchoolName(schoolLevel: string, rawSchoolName: string): string {
  const trimmed = rawSchoolName.trim();
  if (!trimmed) {
    return schoolLevel ? `Trường ${schoolLevel}` : 'Trường Học';
  }

  const lower = trimmed.toLowerCase();
  const hasTruong =
    lower.startsWith('trường ') ||
    lower.startsWith('truong ') ||
    lower.startsWith('trung tâm ');
  if (hasTruong) {
    return trimmed;
  }

  const levelClean = schoolLevel.trim();
  if (!levelClean || levelClean === 'Khác') {
    return `Trường ${trimmed}`;
  }

  if (lower.startsWith(levelClean.toLowerCase() + ' ')) {
    return `Trường ${trimmed}`;
  }

  return `Trường ${levelClean} ${trimmed}`;
}

export function buildDefaultWelcomeMessage(fullName: string): string {
  const cleanName = fullName.trim() || 'Nhà Trường';
  return `Chào mừng toàn thể quý thầy cô cùng các bạn học sinh ${cleanName} đến với buổi sinh hoạt chuyên đề ngày hôm nay!`;
}

function hydrateSchoolProfile(raw: any): SchoolProfile | null {
  if (!raw || typeof raw.fullName !== 'string' || !raw.fullName.trim()) {
    return null;
  }
  if (raw.isDefaultVTS) {
    return {
      ...DEFAULT_VTS_PROFILE,
      gradeConfigs: sanitizeGradeConfigs(raw.gradeConfigs, 'THPT', true),
      classNaming: (raw.classNaming as ClassNamingStyle) || 'A_NUM',
    };
  }
  const schoolLevel = typeof raw.schoolLevel === 'string' ? raw.schoolLevel : 'THPT';
  const schoolName = typeof raw.schoolName === 'string' ? raw.schoolName : raw.fullName;
  const location = typeof raw.location === 'string' ? raw.location : '';
  const privateKey = typeof raw.privateKey === 'string' ? raw.privateKey : '';
  const schoolId =
    typeof raw.schoolId === 'string' && raw.schoolId.trim() && raw.schoolId !== DEFAULT_VTS_SCHOOL_ID
      ? raw.schoolId.trim()
      : buildSchoolId(schoolLevel, schoolName, location, privateKey);
  const gradeConfigs = sanitizeGradeConfigs(raw.gradeConfigs, schoolLevel, false);
  const classNaming: ClassNamingStyle =
    raw.classNaming === 'SLASH_NUM' ||
    raw.classNaming === 'LETTER' ||
    raw.classNaming === 'DOT_NUM'
      ? raw.classNaming
      : 'A_NUM';

  return {
    ...raw,
    schoolId,
    isDefaultVTS: false,
    schoolLevel,
    schoolName,
    location: location || undefined,
    privateKey: privateKey || undefined,
    gradeConfigs,
    classNaming,
  } as SchoolProfile;
}

export function loadLastCustomSchool(): SchoolProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CUSTOM_SCHOOL_HISTORY_KEY);
    if (!raw) return null;
    return hydrateSchoolProfile(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveLastCustomSchool(profile: SchoolProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CUSTOM_SCHOOL_HISTORY_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function saveActiveSchoolProfile(profile: SchoolProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SCHOOL_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    if (!profile.isDefaultVTS) {
      saveLastCustomSchool(profile);
    }
  } catch {
    // ignore quota errors
  }
}

export function loadActiveSchoolProfile(): SchoolProfile {
  if (typeof window === 'undefined') return DEFAULT_VTS_PROFILE;
  try {
    const raw = localStorage.getItem(SCHOOL_PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_VTS_PROFILE;
    const hydrated = hydrateSchoolProfile(JSON.parse(raw));
    if (hydrated) return hydrated;
  } catch {
    // ignore parse errors
  }
  return DEFAULT_VTS_PROFILE;
}

/**
 * Generates a direct shareable URL for the current school (?school=vts or encoded params for custom schools).
 */
export function buildShareableSchoolUrl(profile: SchoolProfile): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';

  if (profile.isDefaultVTS) {
    url.searchParams.set('school', 'vts');
    return url.toString();
  }

  url.searchParams.set('school', 'custom');
  url.searchParams.set('lvl', profile.schoolLevel);
  url.searchParams.set('name', profile.schoolName);
  if (profile.shortCode) url.searchParams.set('code', profile.shortCode);
  if (profile.location) url.searchParams.set('loc', profile.location);
  if (profile.privateKey) url.searchParams.set('key', profile.privateKey);
  if (profile.accentTheme) url.searchParams.set('theme', profile.accentTheme);
  if (profile.classNaming) url.searchParams.set('naming', profile.classNaming);
  return url.toString();
}

/**
 * Reads ?school=... query parameters on startup so teachers can open directly into their school workspace.
 */
export function parseSchoolProfileFromUrl(): SchoolProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const schoolParam = params.get('school');
    if (!schoolParam) return null;

    if (schoolParam.toLowerCase() === 'vts' || schoolParam === DEFAULT_VTS_SCHOOL_ID) {
      return DEFAULT_VTS_PROFILE;
    }

    const name = (params.get('name') || '').trim();
    if (!name) return null;

    const lvl = (params.get('lvl') || 'THPT').trim();
    const loc = (params.get('loc') || '').trim();
    const key = (params.get('key') || '').trim();
    const code = (params.get('code') || generateShortCode(name, lvl)).trim().toUpperCase().slice(0, 6);
    const rawTheme = params.get('theme') as SchoolThemeKey | null;
    const accentTheme: SchoolThemeKey = rawTheme && SCHOOL_THEMES[rawTheme] ? rawTheme : 'sky';
    const rawNaming = params.get('naming') as ClassNamingStyle | null;
    const classNaming: ClassNamingStyle =
      rawNaming === 'SLASH_NUM' || rawNaming === 'LETTER' || rawNaming === 'DOT_NUM'
        ? rawNaming
        : 'A_NUM';
    const fullName = buildFullSchoolName(lvl, name);

    return {
      schoolId: buildSchoolId(lvl, name, loc, key),
      isDefaultVTS: false,
      schoolLevel: lvl,
      schoolName: name,
      fullName,
      shortCode: code,
      welcomeMessage: buildDefaultWelcomeMessage(fullName),
      location: loc || undefined,
      privateKey: key || undefined,
      accentTheme,
      gradeConfigs: sanitizeGradeConfigs(undefined, lvl, false),
      classNaming,
    };
  } catch {
    return null;
  }
}
