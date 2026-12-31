export type StemVisualType =
  | 'graph'
  | 'sign_table'
  | 'variation_table'
  | 'stats_table'
  | 'plane_geometry'
  | 'solid_geometry'
  | 'plane_region'
  | 'solid_volume'
  | 'revolution_volume';

export interface GraphFunctionSpec {
  expr: string; // e.g. "x^3 - 3*x + 1", "(2*x - 1)/(x - 1)", "sin(x)"
  label?: string; // LaTeX label e.g. "y = x^3 - 3x + 1"
  color?: string;
  dashed?: boolean;
  domain?: [number, number];
}

export interface GraphTickSpec {
  value: number;
  label?: string; // LaTeX string e.g. "\\dfrac{1}{2}", "-\\dfrac{3}{2}"
  side?: 'default' | 'opposite'; // avoid overlapping curves/asymptotes
}

export interface GraphPointSpec {
  x: number;
  y: number;
  label?: string; // LaTeX label e.g. "I", "A(-1; 3)"
  projectAxes?: boolean; // draw textbook dashed lines to Ox, Oy
  xLabel?: string; // LaTeX label shown on Ox at x
  yLabel?: string; // LaTeX label shown on Oy at y
  isCenter?: boolean; // symmetry center I (subtle textbook styling)
  hideDot?: boolean;
  labelOffset?: [number, number];
}

export interface GraphAsymptoteSpec {
  type: 'vertical' | 'horizontal' | 'oblique';
  value?: number; // for x = value or y = value
  slope?: number; // for y = slope*x + intercept
  intercept?: number;
  label?: string; // LaTeX label placed directly on graph e.g. "x = -\\dfrac{3}{2}", "y = 2"
  dashed?: boolean; // default false (solid blue textbook asymptote as in SGK)
  color?: string;
  labelSide?: 'left' | 'right' | 'top' | 'bottom';
  labelAt?: number; // coordinate along the asymptote where label is placed
}

export interface SignTableRow {
  label: string; // LaTeX e.g. "f'(x)" or "x^2 - 4"
  /**
   * Length should be 2*xValues.length - 1:
   * even indices = under xValues (e.g. "", "0", "||", "|")
   * odd indices = interval between xValues (e.g. "+", "-")
   */
  cells: string[];
}

export interface VariationNode {
  value: string; // LaTeX e.g. "-\\infty", "2", "1", "+\\infty"
  pos: 'high' | 'mid' | 'low';
  leftValue?: string; // For double bar asymptote limit on left
  leftPos?: 'high' | 'mid' | 'low';
  rightValue?: string; // For double bar asymptote limit on right
  rightPos?: 'high' | 'mid' | 'low';
  isAsymptote?: boolean;
}

export interface PlaneGeometryVertex {
  id: string;
  x: number;
  y: number;
  label?: string;
  labelOffset?: [number, number];
}

export interface PlaneGeometrySegment {
  from: string;
  to: string;
  dashed?: boolean;
  label?: string;
  color?: string;
  tickCount?: number;
}

export interface PlaneGeometryCircle {
  center: string;
  radius: number;
  dashed?: boolean;
  color?: string;
}

export interface SolidGeometryVertex3D {
  id: string;
  x: number;
  y: number;
  z: number;
  label?: string;
  labelOffset?: [number, number];
}

export interface QuestionVisual {
  type: StemVisualType;
  title?: string;
  caption?: string; // LaTeX caption shown under figure
  figureLabel?: string; // e.g. "Hình 3", "Hình 4"

  // 1. Graph (Đồ thị hàm số)
  xRange?: [number, number];
  yRange?: [number, number];
  functions?: GraphFunctionSpec[];
  points?: GraphPointSpec[];
  asymptotes?: GraphAsymptoteSpec[];
  xTicks?: Array<number | GraphTickSpec>;
  yTicks?: Array<number | GraphTickSpec>;
  showGrid?: boolean;

  // 2. Sign Table (Bảng xét dấu) & 3. Variation Table (Bảng biến thiên)
  xValues?: string[]; // LaTeX strings e.g. ["-\\infty", "-1", "1", "+\\infty"]
  rows?: SignTableRow[];
  derivativeLabel?: string; // e.g. "y'" or "f'(x)"
  derivativeCells?: string[]; // cells for variation_table row 2
  functionLabel?: string; // e.g. "y" or "f(x)"
  variationNodes?: VariationNode[]; // one per xValues entry

  // 4. Statistics Table (Bảng thống kê)
  headers?: string[];
  tableRows?: string[][];
  showBarChart?: boolean;
  chartLabelCol?: number;
  chartValueCol?: number;

  // 5. Plane Geometry (Hình học phẳng)
  vertices?: PlaneGeometryVertex[];
  segments?: PlaneGeometrySegment[];
  circles?: PlaneGeometryCircle[];
  rightAngles?: Array<{ vertex: string; p1: string; p2: string }>;
  shadedPolygons?: Array<{ vertices: string[]; color?: string }>;

  // 6. Solid Geometry (Hình học không gian)
  preset?: 'pyramid_SABCD' | 'tetrahedron_SABC' | 'prism_ABCA1B1C1' | 'cube' | 'cylinder' | 'cone' | 'sphere';
  vertices3D?: SolidGeometryVertex3D[];
  solidEdges?: Array<[string, string]>;
  dashedEdges?: Array<[string, string]>;
  edgeLabels?: Array<{ from: string; to: string; label: string }>;
  shadedFaces?: Array<{ vertices: string[]; color?: string }>;
  heightMarker?: { foot: string; top: string; baseEdgePoint?: string };
  dimensionLabels?: Record<string, string>; // e.g. { h: "a\\sqrt{3}", r: "R", a: "a" }

  // 7. Plane Region (Hình phẳng giới hạn bởi các đường)
  upperExpr?: string;
  lowerExpr?: string; // default "0"
  upperLabel?: string;
  lowerLabel?: string;
  interval?: [number, number]; // [a, b]
  intervalLabels?: [string, string]; // LaTeX e.g. ["a", "b"] or ["0", "\\pi"]
  areaFormula?: string; // optional LaTeX formula display

  // 8. Solid Volume (Thể tích vật thể có thiết diện S(x))
  crossSectionShape?: 'square' | 'triangle' | 'semicircle' | 'ellipse' | 'rectangle';
  crossSectionLabel?: string; // e.g. "S(x) = x\\sqrt{4-x^2}"
  volumeFormula?: string; // e.g. "V = \\int_a^b S(x)\\,dx"

  // 9. Revolution Volume (Thể tích vật thể tròn xoay)
  profileExpr?: string; // e.g. "sqrt(x)", "0.35*x^2 + 0.5", "sin(x)"
  profileLabel?: string; // e.g. "y = \\sqrt{x}"
  axis?: 'Ox' | 'Oy';
}

export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer';

export interface QuestionMedia {
  type: 'image' | 'audio';
  url: string;
  caption?: string;
}

export interface Question {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
  visual?: QuestionVisual;
  questionType?: QuestionType;
  media?: QuestionMedia;
  /** Câu trả lời ngắn: đáp án chính hiển thị trên sân khấu (options để trống). */
  answerText?: string;
  /** Câu trả lời ngắn: các cách viết khác cũng được chấp nhận (không phân biệt hoa/thường, dấu). */
  acceptedAnswers?: string[];
}

export interface SessionRoundRecord {
  questionIndex: number;
  questionText: string;
  playerDisplay: string;
  className: string;
  selectedOption: number | null;
  correctAnswer: number;
  isCorrect: boolean;
  answeredAt: number;
  /** Câu trả lời ngắn: nội dung giáo viên ghi lại từ học sinh. */
  typedAnswer?: string;
}

export type SelectionMode = 'class_stt' | 'named_students';

export type ClassNamingStyle = 'A_NUM' | 'SLASH_NUM' | 'LETTER' | 'DOT_NUM';

export interface GradeConfigItem {
  grade: number;      // 1..12
  enabled: boolean;   // Có tham gia bốc thăm không
  classCount: number; // Số lớp của khối (VD: 6 -> 6A1..6A6)
}

export interface ClassSelectionConfig {
  grade10: boolean; // Legacy THPT compatibility: 10A1 -> 10A11
  grade11: boolean; // Legacy THPT compatibility: 11A1 -> 11A11
  grade12: boolean; // Legacy THPT compatibility: 12A1 -> 12A12
  maxSTT: number;   // Mặc định 40
  grades?: GradeConfigItem[]; // Dynamic grades for Tiểu học, THCS, THPT, 2 cấp, Liên cấp
  classNaming?: ClassNamingStyle;
  schoolLevel?: string;
}

export interface StudentItem {
  id: string;
  name: string;
  className: string;
  stt?: number;
}

export interface ClassData {
  id: string;
  name: string;
  participants: string[];
}

export interface GameSelectionResult {
  className: string;
  stt?: number;
  studentName?: string;
  displayText: string;
}

export type MinigameType =
  | 'WHEEL'           // 🎡 Vòng Quay Kỳ Diệu
  | 'VTS_BALLS'       // 🔮 Quả Cầu May Mắn VTS
  | 'SLOT'            // 🎰 Máy Bấm Số Jackpot Vegas
  | 'ROCKET'          // 🚀 Tên Lửa Vũ Trụ VTS
  | 'CHEST'           // 🎁 Rương Bí Ẩn Ma Thuật
  | 'FLYING_AVATARS'  // 🛸 Biệt Đội Avatar Bay Lượn
  | 'CHRISTMAS_TREE'  // 🎄 Cây Thông Noel 3D
  | 'RUBIK'           // 🧊 Khối Rubik 3D May Mắn
  | 'LUCKY_MONEY';    // 🧧 Lì Xì Tết Vui Nhộn

export interface SavedSession {
  id: string;
  schoolId?: string;
  title: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  questions: Question[];
  selectionMode: SelectionMode;
  classConfig: ClassSelectionConfig;
  customStudents?: StudentItem[];
  voicePref?: string;
  ownerId?: string;
  ownerEmail?: string;
}

export type SchoolThemeKey = 'sky' | 'crimson' | 'emerald' | 'indigo' | 'amber';

export type AppStyleId =
  | 'campus'      // Học Đường Sáng Tạo (Light crisp academic)
  | 'gala'        // Sân Khấu Gameshow (Dark royal navy & gold spotlight)
  | 'galaxy'      // Vũ Trụ Khám Phá (Deep cosmos, aurora & stars)
  | 'botanical'   // Thiên Nhiên Xanh Mát (Fresh emerald & sunlit leaves)
  | 'sunset'      // Lễ Hội Hoàng Hôn (Warm festive coral, amber & rose)
  | 'chalkboard'; // Bảng Phấn Cổ Điển (Classic classroom chalkboard)

export type FontScaleId = 'normal' | 'large' | 'xlarge' | 'projector';

export type MotionLevel = 'vivid' | 'gentle' | 'off';

export interface SchoolProfile {
  schoolId: string;
  isDefaultVTS: boolean;
  schoolLevel: string;
  schoolName: string;
  fullName: string;
  shortCode: string;
  welcomeMessage: string;
  location?: string;
  privateKey?: string;
  logoDataUrl?: string;
  accentTheme: SchoolThemeKey;
  gradeConfigs?: GradeConfigItem[];
  classNaming?: ClassNamingStyle;
}

