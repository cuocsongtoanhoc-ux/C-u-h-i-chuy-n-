import {
  ClassData,
  ClassNamingStyle,
  ClassSelectionConfig,
  GradeConfigItem,
  SchoolProfile,
} from '../types';

export const SCHOOL_LEVEL_OPTIONS = [
  'THPT',
  'THCS',
  'Tiểu học',
  'Tiểu học & THCS',
  'THCS & THPT',
  'Liên cấp (1-12)',
  'Khác',
] as const;

export const CLASS_NAMING_OPTIONS: Array<{
  id: ClassNamingStyle;
  label: string;
  example: (grade: number) => string;
}> = [
  { id: 'A_NUM', label: 'A1, A2...', example: (g) => `${g}A1` },
  { id: 'SLASH_NUM', label: '/1, /2...', example: (g) => `${g}/1` },
  { id: 'LETTER', label: 'A, B, C...', example: (g) => `${g}A` },
  { id: 'DOT_NUM', label: '.1, .2...', example: (g) => `${g}.1` },
];

export const DEFAULT_VTS_GRADES: GradeConfigItem[] = [
  { grade: 10, enabled: true, classCount: 11 },
  { grade: 11, enabled: true, classCount: 11 },
  { grade: 12, enabled: true, classCount: 12 },
];

/**
 * Returns default grade configurations for any Vietnamese school level
 * (Tiểu học, THCS, THPT, Tiểu học & THCS, THCS & THPT, Liên cấp 1-12, Khác).
 */
export function getDefaultGradesForLevel(
  schoolLevel: string,
  isDefaultVTS = false
): GradeConfigItem[] {
  if (isDefaultVTS) {
    return DEFAULT_VTS_GRADES.map((g) => ({ ...g }));
  }

  const normalized = (schoolLevel || '').trim().toLowerCase();

  if (
    normalized === 'tiểu học' ||
    normalized === 'tieu hoc' ||
    normalized === 'th'
  ) {
    return [1, 2, 3, 4, 5].map((grade) => ({
      grade,
      enabled: true,
      classCount: 5,
    }));
  }

  if (normalized === 'thcs') {
    return [6, 7, 8, 9].map((grade) => ({
      grade,
      enabled: true,
      classCount: 6,
    }));
  }

  if (
    normalized === 'tiểu học & thcs' ||
    normalized === 'tieu hoc & thcs' ||
    normalized === 'th & thcs' ||
    normalized === 'th-thcs'
  ) {
    return [
      ...[1, 2, 3, 4, 5].map((grade) => ({ grade, enabled: true, classCount: 4 })),
      ...[6, 7, 8, 9].map((grade) => ({ grade, enabled: true, classCount: 4 })),
    ];
  }

  if (
    normalized === 'thcs & thpt' ||
    normalized === 'thcs-thpt'
  ) {
    return [
      ...[6, 7, 8, 9].map((grade) => ({ grade, enabled: true, classCount: 5 })),
      ...[10, 11, 12].map((grade) => ({ grade, enabled: true, classCount: 6 })),
    ];
  }

  if (
    normalized.includes('1-12') ||
    normalized.includes('liên cấp') ||
    normalized.includes('lien cap') ||
    normalized.includes('3 cấp')
  ) {
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((grade) => ({
      grade,
      enabled: true,
      classCount: 4,
    }));
  }

  // Default THPT or Khác
  return [
    { grade: 10, enabled: true, classCount: 10 },
    { grade: 11, enabled: true, classCount: 10 },
    { grade: 12, enabled: true, classCount: 10 },
  ];
}

/**
 * Normalizes a list of GradeConfigItem ensuring valid grade numbers (1..12) and class counts (0..30).
 */
export function sanitizeGradeConfigs(
  grades: GradeConfigItem[] | undefined,
  schoolLevel: string,
  isDefaultVTS = false
): GradeConfigItem[] {
  if (!Array.isArray(grades) || grades.length === 0) {
    return getDefaultGradesForLevel(schoolLevel, isDefaultVTS);
  }
  const seen = new Set<number>();
  const cleaned: GradeConfigItem[] = [];
  for (const item of grades) {
    const gradeNum = Number(item?.grade);
    if (!Number.isInteger(gradeNum) || gradeNum < 1 || gradeNum > 12 || seen.has(gradeNum)) {
      continue;
    }
    seen.add(gradeNum);
    const rawCount = Number(item?.classCount);
    const classCount = Number.isFinite(rawCount)
      ? Math.max(0, Math.min(30, Math.round(rawCount)))
      : 5;
    cleaned.push({
      grade: gradeNum,
      enabled: typeof item.enabled === 'boolean' ? item.enabled : classCount > 0,
      classCount,
    });
  }
  if (cleaned.length === 0) {
    return getDefaultGradesForLevel(schoolLevel, isDefaultVTS);
  }
  return cleaned.sort((a, b) => a.grade - b.grade);
}

/**
 * Formats a class name cleanly according to Vietnamese school conventions.
 */
export function formatClassName(
  grade: number,
  index1Based: number,
  namingStyle: ClassNamingStyle = 'A_NUM'
): string {
  switch (namingStyle) {
    case 'SLASH_NUM':
      return `${grade}/${index1Based}`;
    case 'DOT_NUM':
      return `${grade}.${index1Based}`;
    case 'LETTER': {
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      if (index1Based >= 1 && index1Based <= letters.length) {
        return `${grade}${letters[index1Based - 1]}`;
      }
      return `${grade}A${index1Based}`;
    }
    case 'A_NUM':
    default:
      return `${grade}A${index1Based}`;
  }
}

export function formatGradeRangeLabel(
  grade: number,
  classCount: number,
  namingStyle: ClassNamingStyle = 'A_NUM'
): string {
  if (classCount <= 0) return 'Chưa có lớp';
  if (classCount === 1) return `Lớp ${formatClassName(grade, 1, namingStyle)}`;
  return `Từ ${formatClassName(grade, 1, namingStyle)} đến ${formatClassName(grade, classCount, namingStyle)}`;
}

/**
 * Resolves the effective GradeConfigItem[] for a given school profile,
 * optionally applying a saved session's classConfig.
 */
export function resolveGradesForSchool(
  school: SchoolProfile,
  sessionConfig?: ClassSelectionConfig
): GradeConfigItem[] {
  if (sessionConfig?.grades && sessionConfig.grades.length > 0) {
    return sanitizeGradeConfigs(sessionConfig.grades, school.schoolLevel, school.isDefaultVTS);
  }

  const baseGrades = sanitizeGradeConfigs(
    school.gradeConfigs,
    school.schoolLevel,
    school.isDefaultVTS
  );

  // Legacy THPT session compatibility (only had grade10/11/12 booleans)
  if (
    sessionConfig &&
    baseGrades.every((g) => g.grade >= 10 && g.grade <= 12)
  ) {
    return baseGrades.map((g) => {
      if (g.grade === 10 && typeof sessionConfig.grade10 === 'boolean') {
        return { ...g, enabled: sessionConfig.grade10 };
      }
      if (g.grade === 11 && typeof sessionConfig.grade11 === 'boolean') {
        return { ...g, enabled: sessionConfig.grade11 };
      }
      if (g.grade === 12 && typeof sessionConfig.grade12 === 'boolean') {
        return { ...g, enabled: sessionConfig.grade12 };
      }
      return g;
    });
  }

  return baseGrades;
}

/**
 * Builds the flat list of class names (e.g. ["6A1", "6A2", ...]) from a ClassSelectionConfig & school.
 */
export function buildClassNamesFromConfig(
  classConfig: ClassSelectionConfig,
  school?: SchoolProfile
): string[] {
  const naming: ClassNamingStyle =
    classConfig.classNaming || school?.classNaming || 'A_NUM';

  let grades: GradeConfigItem[];
  if (classConfig.grades && classConfig.grades.length > 0) {
    grades = classConfig.grades;
  } else if (school && (!school.isDefaultVTS || school.gradeConfigs?.length)) {
    grades = resolveGradesForSchool(school, classConfig);
  } else {
    grades = [
      { grade: 10, enabled: classConfig.grade10 ?? true, classCount: 11 },
      { grade: 11, enabled: classConfig.grade11 ?? true, classCount: 11 },
      { grade: 12, enabled: classConfig.grade12 ?? true, classCount: 12 },
    ];
  }

  const list: string[] = [];
  for (const g of grades) {
    if (!g.enabled || g.classCount <= 0) continue;
    for (let i = 1; i <= g.classCount; i++) {
      list.push(formatClassName(g.grade, i, naming));
    }
  }
  return list;
}

/**
 * Builds ClassData[] with participant STT slots for SetupScreen -> PresentationScreen.
 */
export function buildClassDataList(
  grades: GradeConfigItem[],
  maxSTT: number,
  namingStyle: ClassNamingStyle = 'A_NUM'
): ClassData[] {
  const list: ClassData[] = [];
  let id = 1;
  for (const g of grades) {
    if (!g.enabled || g.classCount <= 0) continue;
    for (let i = 1; i <= g.classCount; i++) {
      list.push({
        id: String(id++),
        name: formatClassName(g.grade, i, namingStyle),
        participants: Array.from({ length: maxSTT }, (_, idx) => `STT ${idx + 1}`),
      });
    }
  }
  return list;
}

/**
 * Creates a backwards-compatible ClassSelectionConfig object from dynamic grades.
 */
export function buildClassSelectionConfig(
  grades: GradeConfigItem[],
  maxSTT: number,
  classNaming: ClassNamingStyle,
  schoolLevel: string
): ClassSelectionConfig {
  const grade10 = grades.find((g) => g.grade === 10)?.enabled ?? false;
  const grade11 = grades.find((g) => g.grade === 11)?.enabled ?? false;
  const grade12 = grades.find((g) => g.grade === 12)?.enabled ?? false;

  return {
    grade10,
    grade11,
    grade12,
    maxSTT,
    grades: grades.map((g) => ({ ...g })),
    classNaming,
    schoolLevel,
  };
}

/**
 * Groups grades by educational stage so 2-level or 3-level schools display clear stage sections.
 */
export interface GradeLevelGroup {
  key: 'primary' | 'secondary' | 'high';
  title: string;
  shortTitle: string;
  grades: GradeConfigItem[];
}

export function groupGradesByLevel(grades: GradeConfigItem[]): GradeLevelGroup[] {
  const primary = grades.filter((g) => g.grade >= 1 && g.grade <= 5);
  const secondary = grades.filter((g) => g.grade >= 6 && g.grade <= 9);
  const high = grades.filter((g) => g.grade >= 10 && g.grade <= 12);

  const groups: GradeLevelGroup[] = [];
  if (primary.length > 0) {
    groups.push({
      key: 'primary',
      title: 'Cấp Tiểu học (Khối 1 – 5)',
      shortTitle: 'Tiểu học',
      grades: primary,
    });
  }
  if (secondary.length > 0) {
    groups.push({
      key: 'secondary',
      title: 'Cấp THCS (Khối 6 – 9)',
      shortTitle: 'THCS',
      grades: secondary,
    });
  }
  if (high.length > 0) {
    groups.push({
      key: 'high',
      title: 'Cấp THPT (Khối 10 – 12)',
      shortTitle: 'THPT',
      grades: high,
    });
  }
  return groups;
}

/**
 * Short summary string for banners, session cards, and previews.
 */
export function formatGradesSummary(grades: GradeConfigItem[]): string {
  const active = grades.filter((g) => g.enabled && g.classCount > 0);
  if (active.length === 0) return 'Chưa chọn khối';
  if (active.length <= 4) {
    return active.map((g) => `K${g.grade}`).join(' · ');
  }
  const nums = active.map((g) => g.grade);
  const isContiguous = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
  if (isContiguous) {
    return `Khối ${nums[0]} – ${nums[nums.length - 1]}`;
  }
  return `${active.length} khối (${nums.map((n) => `K${n}`).join(', ')})`;
}

export function formatBannerGradesSummary(school: SchoolProfile): string {
  const grades = sanitizeGradeConfigs(school.gradeConfigs, school.schoolLevel, school.isDefaultVTS);
  const totalClasses = grades.reduce((acc, g) => acc + (g.enabled ? g.classCount : 0), 0);
  if (grades.length <= 4) {
    return `${grades.map((g) => `Khối ${g.grade}`).join(' • ')} (${totalClasses} lớp)`;
  }
  const first = grades[0].grade;
  const last = grades[grades.length - 1].grade;
  return `Khối ${first} → ${last} • ${totalClasses} lớp`;
}

export function formatSessionClassSummary(config?: ClassSelectionConfig): string {
  if (!config) return 'Toàn trường';
  if (config.grades && config.grades.length > 0) {
    const active = config.grades.filter((g) => g.enabled && g.classCount > 0);
    const total = active.reduce((s, g) => s + g.classCount, 0);
    return `Toàn trường (${formatGradesSummary(active)} · ${total} lớp)`;
  }
  const parts: string[] = [];
  if (config.grade10) parts.push('K10');
  if (config.grade11) parts.push('K11');
  if (config.grade12) parts.push('K12');
  return parts.length > 0 ? `Toàn trường (${parts.join(' ')})` : 'Toàn trường';
}

/**
 * Generates realistic sample named students matching the school's actual grade levels!
 */
export function buildSampleStudentsText(
  grades: GradeConfigItem[],
  namingStyle: ClassNamingStyle = 'A_NUM'
): string {
  const sampleNames = [
    'Nguyễn Hoàng Nam',
    'Trần Thị Mai Anh',
    'Lê Minh Khang',
    'Phạm Gia Bảo',
    'Đặng Thu Thảo',
    'Bùi Quang Huy',
    'Võ Thị Kim Ngân',
    'Ngô Quốc Anh',
    'Dương Thùy Linh',
    'Trịnh Khánh Toàn',
  ];

  const available = grades.filter((g) => g.classCount > 0);
  const sourceGrades = available.length > 0 ? available : DEFAULT_VTS_GRADES;

  return sampleNames
    .map((name, idx) => {
      const g = sourceGrades[idx % sourceGrades.length];
      const classIdx = (Math.floor(idx / sourceGrades.length) % Math.max(1, g.classCount)) + 1;
      const className = formatClassName(g.grade, classIdx, namingStyle);
      return `${name} - ${className}`;
    })
    .join('\n');
}
