import { Question } from '../types';

/**
 * Bộ câu hỏi mẫu chuẩn sách giáo khoa Toán - Lý - Hóa - Sinh
 * Minh họa đầy đủ công thức KaTeX/mhchem và toàn bộ 9 dạng hình vẽ/bảng biểu SGK.
 */
export const STEM_TEXTBOOK_SAMPLE_QUESTIONS: Question[] = [
  {
    question:
      'Cho hàm số $y = x^3 - 3x^2 + 2$ có đồ thị như hình vẽ bên dưới. Tọa độ điểm cực tiểu và tâm đối xứng $I$ của đồ thị hàm số lần lượt là:',
    options: [
      '$(2; -2)$ và $I(1; 0)$',
      '$(0; 2)$ và $I(1; 0)$',
      '$(2; -2)$ và $I(0; 2)$',
      '$(-1; 0)$ và $I(2; -2)$',
    ],
    correctAnswer: 0,
    explanation:
      'Dựa vào đồ thị hàm số $y = x^3 - 3x^2 + 2$: điểm cực đại $(0; 2)$, điểm cực tiểu $(2; -2)$ và tâm đối xứng $I(1; 0)$.',
    visual: {
      type: 'graph',
      title: 'Đồ thị hàm số $y = x^3 - 3x^2 + 2$',
      xRange: [-2.2, 4.2],
      yRange: [-3.2, 4.4],
      xTicks: [
        { value: -1, label: '-1' },
        { value: 1, label: '1' },
        { value: 2, label: '2', side: 'opposite' },
      ],
      yTicks: [
        { value: 2, label: '2' },
        { value: -2, label: '-2' },
      ],
      functions: [{ expr: 'x^3 - 3*x^2 + 2', label: 'y = x^3 - 3x^2 + 2', color: '#dc2626' }],
      points: [
        { x: 0, y: 2, projectAxes: false, hideDot: true },
        { x: 2, y: -2, projectAxes: true },
        { x: 1, y: 0, label: 'I', isCenter: true, labelOffset: [7, -10] },
      ],
    },
  },
  {
    question:
      'Cho hàm số $y = \\dfrac{-x + 2}{2x + 3}$ có bảng biến thiên chuẩn sách giáo khoa như sau. Đường tiệm cận đứng và tiệm cận ngang của đồ thị hàm số lần lượt là:',
    options: [
      '$x = -\\dfrac{3}{2}$ và $y = -\\dfrac{1}{2}$',
      '$x = \\dfrac{3}{2}$ và $y = -\\dfrac{1}{2}$',
      '$x = -\\dfrac{3}{2}$ và $y = \\dfrac{1}{2}$',
      '$x = -\\dfrac{1}{2}$ và $y = -\\dfrac{3}{2}$',
    ],
    correctAnswer: 0,
    explanation:
      'Từ bảng biến thiên: $\\lim_{x \\to (-\\frac{3}{2})^-} y = -\\infty$, $\\lim_{x \\to (-\\frac{3}{2})^+} y = +\\infty \\Rightarrow$ tiệm cận đứng $x = -\\dfrac{3}{2}$; $\\lim_{x \\to \\pm\\infty} y = -\\dfrac{1}{2} \\Rightarrow$ tiệm cận ngang $y = -\\dfrac{1}{2}$.',
    visual: {
      type: 'variation_table',
      title: 'Bảng biến thiên của hàm số $y = \\dfrac{-x + 2}{2x + 3}$',
      xValues: ['-\\infty', '-\\dfrac{3}{2}', '+\\infty'],
      derivativeLabel: "y'",
      derivativeCells: ['', '-', '||', '-', ''],
      functionLabel: 'y',
      variationNodes: [
        { value: '-\\dfrac{1}{2}', pos: 'high' },
        {
          value: '',
          pos: 'mid',
          isAsymptote: true,
          leftValue: '-\\infty',
          leftPos: 'low',
          rightValue: '+\\infty',
          rightPos: 'high',
        },
        { value: '-\\dfrac{1}{2}', pos: 'low' },
      ],
    },
  },
  {
    question:
      'Đồ thị ở Hình 3 biểu diễn hàm số $y = \\dfrac{2x - 1}{x + 1}$. Tâm đối xứng $I$ của đồ thị hàm số là điểm nào?',
    options: ['$I(-1; 2)$', '$I(1; 2)$', '$I(2; -1)$', '$I(-1; -2)$'],
    correctAnswer: 0,
    explanation:
      'Đồ thị có tiệm cận đứng $x = -1$ và tiệm cận ngang $y = 2$, nên tâm đối xứng là giao điểm của hai đường tiệm cận $I(-1; 2)$.',
    visual: {
      type: 'graph',
      title: 'Đồ thị hàm số $y = \\dfrac{2x - 1}{x + 1}$',
      figureLabel: 'Hình 3',
      xRange: [-6.5, 5.5],
      yRange: [-3.2, 5.2],
      xTicks: [
        { value: -1, label: '-1' },
        { value: 0.5, label: '\\dfrac{1}{2}' },
      ],
      yTicks: [
        { value: -1, label: '-1' },
        { value: 1, label: '1' },
        { value: 2, label: '2' },
      ],
      asymptotes: [
        { type: 'vertical', value: -1, label: 'x = -1', labelSide: 'left', labelAt: -2.1 },
        { type: 'horizontal', value: 2, label: 'y = 2', labelSide: 'top', labelAt: 3.1 },
      ],
      functions: [{ expr: '(2*x - 1)/(x + 1)', label: 'y = \\dfrac{2x - 1}{x + 1}', color: '#dc2626' }],
      points: [
        { x: -1, y: 2, label: 'I', isCenter: true, labelOffset: [-11, 11] },
      ],
    },
  },
  {
    question:
      'Cho hàm số $y = f(x)$ có bảng biến thiên như sau. Hàm số nghịch biến trên khoảng nào dưới đây?',
    options: ['$(0; 2)$', '$(-\\infty; 0)$', '$(2; +\\infty)$', '$(-2; 2)$'],
    correctAnswer: 0,
    explanation:
      'Dựa vào bảng biến thiên, trên khoảng $(0; 2)$ ta có $y\' < 0$ (mũi tên đi xuống từ $2$ đến $-2$) nên hàm số nghịch biến trên $(0; 2)$.',
    visual: {
      type: 'variation_table',
      title: 'Bảng biến thiên của hàm số $y = x^3 - 3x^2 + 2$',
      xValues: ['-\\infty', '0', '2', '+\\infty'],
      derivativeLabel: "y'",
      derivativeCells: ['', '+', '0', '-', '0', '+', ''],
      functionLabel: 'y',
      variationNodes: [
        { value: '-\\infty', pos: 'low' },
        { value: '2', pos: 'high' },
        { value: '-2', pos: 'low' },
        { value: '+\\infty', pos: 'high' },
      ],
    },
  },
  {
    question:
      'Dựa vào bảng xét dấu của đạo hàm $f\'(x)$ dưới đây, hàm số $y = f(x)$ đồng biến trên khoảng nào?',
    options: [
      '$(-1; 2)$',
      '$(-\\infty; -1)$ và $(2; +\\infty)$',
      '$(-\\infty; 2)$',
      '$(-1; +\\infty)$',
    ],
    correctAnswer: 1,
    explanation:
      'Vì $f\'(x) > 0$ trên các khoảng $(-\\infty; -1)$ và $(2; +\\infty)$ nên hàm số đồng biến trên từng khoảng đó.',
    visual: {
      type: 'sign_table',
      title: 'Bảng xét dấu của $f\'(x) = 3x^2 - 3x - 6$',
      xValues: ['-\\infty', '-1', '2', '+\\infty'],
      rows: [
        {
          label: "f'(x)",
          cells: ['', '+', '0', '-', '0', '+', ''],
        },
      ],
    },
  },
  {
    question:
      'Bảng thống kê ghép nhóm dưới đây ghi lại điểm kiểm tra Toán của lớp 12A1. Nhóm chứa trung vị là nhóm nào?',
    options: ['$[5; 6)$', '$[6; 7)$', '$[7; 8)$', '$[8; 9)$'],
    correctAnswer: 2,
    explanation:
      'Tổng số học sinh $n = 40$. Vị trí trung vị ở khoảng thứ $20,5$. Tần số tích lũy đến hết nhóm $[6; 7)$ là $4 + 10 = 14 < 20,5$ và đến hết $[7; 8)$ là $14 + 16 = 30 \\ge 20,5$ nên nhóm chứa trung vị là $[7; 8)$.',
    visual: {
      type: 'stats_table',
      title: 'Bảng phân bố tần số ghép nhóm điểm Toán lớp 12A1',
      headers: ['Nhóm điểm', '$[5; 6)$', '$[6; 7)$', '$[7; 8)$', '$[8; 9)$', '$[9; 10]$'],
      tableRows: [
        ['Số học sinh ($n_i$)', '4', '10', '16', '7', '3'],
        ['Tần số tích lũy', '4', '14', '30', '37', '40'],
      ],
      showBarChart: true,
    },
  },
  {
    question:
      'Cho tam giác $ABC$ vuông tại $A$, đường cao $AH$ có $AB = 6\\text{ cm}$, $AC = 8\\text{ cm}$. Độ dài đường cao $AH$ bằng:',
    options: ['$4,8\\text{ cm}$', '$5,0\\text{ cm}$', '$4,5\\text{ cm}$', '$3,6\\text{ cm}$'],
    correctAnswer: 0,
    explanation:
      'Ta có $BC = \\sqrt{AB^2 + AC^2} = 10\\text{ cm}$ và $AH = \\dfrac{AB \\cdot AC}{BC} = \\dfrac{6 \\cdot 8}{10} = 4,8\\text{ cm}$.',
    visual: {
      type: 'plane_geometry',
      title: 'Tam giác vuông $ABC$ và đường cao $AH$',
      vertices: [
        { id: 'A', x: 0, y: 4.8, labelOffset: [-4, -10] },
        { id: 'B', x: -3.6, y: 0, labelOffset: [-16, 6] },
        { id: 'C', x: 6.4, y: 0, labelOffset: [8, 6] },
        { id: 'H', x: 0, y: 0, labelOffset: [-4, 18] },
      ],
      segments: [
        { from: 'A', to: 'B', label: '6' },
        { from: 'A', to: 'C', label: '8' },
        { from: 'B', to: 'C' },
        { from: 'A', to: 'H', dashed: true, color: '#0369a1', label: 'h' },
      ],
      rightAngles: [
        { vertex: 'A', p1: 'B', p2: 'C' },
        { vertex: 'H', p1: 'A', p2: 'C' },
      ],
      shadedPolygons: [{ vertices: ['A', 'B', 'C'], color: 'rgba(14,165,233,0.08)' }],
    },
  },
  {
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông cạnh $a$, cạnh bên $SA \\perp (ABCD)$ và $SA = a\\sqrt{3}$. Thể tích khối chóp $S.ABCD$ bằng:',
    options: [
      '$V = \\dfrac{a^3\\sqrt{3}}{3}$',
      '$V = a^3\\sqrt{3}$',
      '$V = \\dfrac{a^3\\sqrt{3}}{6}$',
      '$V = \\dfrac{a^3\\sqrt{3}}{2}$',
    ],
    correctAnswer: 0,
    explanation:
      'Diện tích đáy $S_{ABCD} = a^2$, chiều cao $h = SA = a\\sqrt{3}$. Do đó $V = \\dfrac{1}{3} S_{ABCD} \\cdot SA = \\dfrac{a^3\\sqrt{3}}{3}$.',
    visual: {
      type: 'solid_geometry',
      preset: 'pyramid_SABCD',
      title: 'Hình chóp $S.ABCD$ có $SA \\perp (ABCD)$',
      edgeLabels: [
        { from: 'S', to: 'A', label: 'a√3' },
        { from: 'D', to: 'C', label: 'a' },
      ],
      shadedFaces: [{ vertices: ['A', 'B', 'C', 'D'], color: 'rgba(14,165,233,0.12)' }],
    },
  },
  {
    question:
      'Diện tích hình phẳng $(H)$ giới hạn bởi đồ thị hàm số $y = -x^2 + 4x$ và trục hoành $Ox$ (phần gạch chéo trong hình vẽ) bằng:',
    options: [
      '$S = \\dfrac{32}{3}$',
      '$S = \\dfrac{16}{3}$',
      '$S = 8$',
      '$S = \\dfrac{64}{3}$',
    ],
    correctAnswer: 0,
    explanation:
      'Ta có $S = \\int_0^4 (-x^2 + 4x)\\,dx = \\left.\\left(-\\dfrac{x^3}{3} + 2x^2\\right)\\right|_0^4 = \\dfrac{32}{3}$.',
    visual: {
      type: 'plane_region',
      title: 'Hình phẳng $(H)$ giới hạn bởi $y = -x^2 + 4x$ và trục $Ox$',
      upperExpr: '-x^2 + 4*x',
      lowerExpr: '0',
      upperLabel: 'y = -x^2 + 4x',
      interval: [0, 4],
      intervalLabels: ['0', '4'],
      xRange: [-1, 5],
      yRange: [-1, 5],
      areaFormula: 'S = \\int_0^4 (-x^2 + 4x)\\,dx',
    },
  },
  {
    question:
      'Tính thể tích $V$ của vật thể nằm giữa hai mặt phẳng $x = 0$ và $x = 2$, biết thiết diện cắt bởi mặt phẳng vuông góc với trục $Ox$ tại điểm có hoành độ $x$ là hình vuông cạnh $\\sqrt{4 - x^2}$.',
    options: [
      '$V = \\dfrac{16}{3}$',
      '$V = \\dfrac{8}{3}$',
      '$V = 4\\pi$',
      '$V = \\dfrac{16\\pi}{3}$',
    ],
    correctAnswer: 0,
    explanation:
      'Diện tích thiết diện $S(x) = (\\sqrt{4 - x^2})^2 = 4 - x^2$. Thể tích $V = \\int_0^2 (4 - x^2)\\,dx = \\left.\\left(4x - \\dfrac{x^3}{3}\\right)\\right|_0^2 = \\dfrac{16}{3}$.',
    visual: {
      type: 'solid_volume',
      title: 'Vật thể có thiết diện $S(x)$ vuông góc trục $Ox$',
      intervalLabels: ['0', '2'],
      crossSectionShape: 'square',
      crossSectionLabel: 'S(x) = 4 - x^2',
      volumeFormula: 'V = \\int_0^2 S(x)\\,dx',
    },
  },
  {
    question:
      'Cho hình phẳng giới hạn bởi $y = \\sqrt{x}$, trục $Ox$ và đường thẳng $x = 4$ quay quanh trục $Ox$. Thể tích khối tròn xoay tạo thành bằng:',
    options: ['$V = 8\\pi$', '$V = 4\\pi$', '$V = 16\\pi$', '$V = \\dfrac{16\\pi}{3}$'],
    correctAnswer: 0,
    explanation:
      'Áp dụng công thức thể tích khối tròn xoay: $V = \\pi \\int_0^4 (\\sqrt{x})^2\\,dx = \\pi \\int_0^4 x\\,dx = \\left.\\pi\\dfrac{x^2}{2}\\right|_0^4 = 8\\pi$.',
    visual: {
      type: 'revolution_volume',
      title: 'Khối tròn xoay khi quay $y = \\sqrt{x}$ quanh trục $Ox$ trên $[0; 4]$',
      profileExpr: 'sqrt(x)',
      profileLabel: 'y = \\sqrt{x}',
      interval: [0, 4],
      intervalLabels: ['0', '4'],
      volumeFormula: 'V = \\pi \\int_0^4 (\\sqrt{x})^2\\,dx',
    },
  },
  {
    question:
      'Hóa học & Vật lý: Phản ứng giữa sắt(III) oxit và axit clohiđric được biểu diễn bằng phương trình $\\ce{Fe2O3 + 6HCl -> 2FeCl3 + 3H2O}$. Hệ số cân bằng của $\\ce{HCl}$ và công thức định luật Ôm toàn mạch $I = \\dfrac{\\mathcal{E}}{R + r}$ tương ứng là:',
    options: [
      'Hệ số $6$ và $I = \\dfrac{\\mathcal{E}}{R + r}$',
      'Hệ số $3$ và $I = \\dfrac{U}{R}$',
      'Hệ số $2$ và $I = \\mathcal{E}(R + r)$',
      'Hệ số $6$ và $I = \\dfrac{R + r}{\\mathcal{E}}$',
    ],
    correctAnswer: 0,
    explanation:
      'Theo phương trình $\\ce{Fe2O3 + 6HCl -> 2FeCl3 + 3H2O}$, hệ số của $\\ce{HCl}$ là $6$ và cường độ dòng điện toàn mạch là $I = \\dfrac{\\mathcal{E}}{R + r}$.',
  },
];
