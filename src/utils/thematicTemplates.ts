import { Question } from '../types';

export interface ThematicTemplatePack {
  id: string;
  title: string;
  badge: string;
  description: string;
  questions: Question[];
}

export const THEMATIC_TEMPLATE_PACKS: ThematicTemplatePack[] = [
  {
    id: 'vui_hoc_tra_loi_ngan',
    title: 'Vui học – Trả lời ngắn',
    badge: 'Trả lời ngắn · 5 câu',
    description: 'Bộ câu hỏi không có phương án A–D: học sinh tự nghĩ và nói/viết đáp án ngắn',
    questions: [
      {
        question: 'Thủ đô của nước Việt Nam là thành phố nào?',
        options: [],
        correctAnswer: 0,
        questionType: 'short_answer',
        answerText: 'Hà Nội',
        acceptedAnswers: ['Ha Noi', 'Thủ đô Hà Nội'],
        explanation: 'Hà Nội là thủ đô của nước Cộng hòa Xã hội Chủ nghĩa Việt Nam.',
      },
      {
        question: 'Kết quả của phép tính 12 × 12 là bao nhiêu?',
        options: [],
        correctAnswer: 0,
        questionType: 'short_answer',
        answerText: '144',
        explanation: '12 × 12 = 144.',
      },
      {
        question: 'Hành tinh nào gần Mặt Trời nhất trong Hệ Mặt Trời?',
        options: [],
        correctAnswer: 0,
        questionType: 'short_answer',
        answerText: 'Sao Thủy',
        acceptedAnswers: ['Thủy tinh', 'Sao Thuy'],
        explanation: 'Sao Thủy là hành tinh gần Mặt Trời nhất.',
      },
      {
        question: 'Con vật nào được mệnh danh là "chúa sơn lâm"?',
        options: [],
        correctAnswer: 0,
        questionType: 'short_answer',
        answerText: 'Hổ',
        acceptedAnswers: ['Con hổ', 'Cọp', 'Hùm'],
        explanation: 'Hổ (cọp) được gọi là chúa sơn lâm – vua của rừng xanh.',
      },
      {
        question: 'Nước sôi ở bao nhiêu độ C trong điều kiện áp suất thường?',
        options: [],
        correctAnswer: 0,
        questionType: 'short_answer',
        answerText: '100',
        acceptedAnswers: ['100 độ', '100 độ C', '100°C'],
        explanation: 'Ở áp suất khí quyển tiêu chuẩn, nước sôi ở 100°C.',
      },
    ],
  },
  {
    id: 'atgt_hoc_duong',
    title: 'An toàn giao thông học đường',
    badge: 'ATGT · 5 câu',
    description: 'Kiến thức Luật Trật tự, an toàn giao thông đường bộ dành cho học sinh phổ thông',
    questions: [
      {
        question: 'Người điều khiển xe đạp điện, xe máy điện khi tham gia giao thông có bắt buộc phải đội mũ bảo hiểm không?',
        options: [
          'Không bắt buộc vì tốc độ xe chậm',
          'Chỉ bắt buộc khi đi trên quốc lộ',
          'Bắt buộc đội mũ bảo hiểm và cài quai đúng quy cách',
          'Chỉ bắt buộc đối với người trên 18 tuổi',
        ],
        correctAnswer: 2,
        explanation: 'Người điều khiển và người ngồi trên xe mô tô, xe gắn máy, xe đạp máy (kể cả xe đạp điện) đều phải đội mũ bảo hiểm cài quai đúng quy cách.',
      },
      {
        question: 'Học sinh đủ bao nhiêu tuổi thì được phép điều khiển xe gắn máy có dung tích xi-lanh dưới 50 cm³ (hoặc xe máy điện công suất đến 4 kW)?',
        options: ['Đủ 14 tuổi trở lên', 'Đủ 16 tuổi trở lên', 'Đủ 18 tuổi trở lên', 'Đủ 15 tuổi trở lên'],
        correctAnswer: 1,
        explanation: 'Theo quy định pháp luật giao thông đường bộ, người đủ 16 tuổi trở lên mới được điều khiển xe gắn máy dưới 50 cm³ hoặc xe máy điện tương đương.',
      },
      {
        question: 'Khi gặp đèn tín hiệu giao thông chuyển sang màu vàng nhấp nháy tại ngã tư, người tham gia giao thông cần làm gì?',
        options: [
          'Tăng tốc vượt nhanh qua giao lộ',
          'Dừng hẳn lại chờ đèn xanh',
          'Giảm tốc độ, chú ý quan sát và nhường đường cho người đi bộ',
          'Bấm còi liên tục rồi đi thẳng',
        ],
        correctAnswer: 2,
        explanation: 'Đèn vàng nhấp nháy báo hiệu được đi nhưng phải giảm tốc độ, chú ý quan sát, nhường đường cho người đi bộ qua đường hoặc các phương tiện khác theo quy định.',
      },
      {
        question: 'Hành vi đi xe đạp dàn hàng ngang từ 3 xe trở lên trên đường bộ là đúng hay sai quy định pháp luật?',
        questionType: 'true_false',
        options: ['Đúng', 'Sai'],
        correctAnswer: 1,
        explanation: 'Sai! Người đi xe đạp không được đi xe dàn hàng ngang, không sử dụng ô/dù, không dùng điện thoại hoặc thiết bị âm thanh (trừ thiết bị trợ thính).',
      },
      {
        question: 'Biển báo giao thông hình tròn, viền đỏ, nền trắng, hình vẽ màu đen thuộc nhóm biển báo nào?',
        options: ['Biển báo nguy hiểm', 'Biển báo cấm', 'Biển hiệu lệnh', 'Biển chỉ dẫn'],
        correctAnswer: 1,
        explanation: 'Biển báo cấm có dạng hình tròn, viền đỏ, nền trắng, trên nền có hình vẽ hoặc chữ số màu đen biểu thị điều cấm.',
      },
    ],
  },
  {
    id: 'phong_chong_blhd',
    title: 'Phòng chống bạo lực học đường & Kỹ năng sống',
    badge: 'Kỹ năng · 5 câu',
    description: 'Nhận diện, ứng xử văn minh và xây dựng tình bạn đẹp trong nhà trường',
    questions: [
      {
        question: 'Hành vi nào sau đây CŨNG được xem là một dạng bạo lực học đường?',
        options: [
          'Góp ý chân thành giúp bạn tiến bộ trong học tập',
          'Cô lập, nói xấu, chế giễu hoặc bôi nhọ bạn trên mạng xã hội',
          'Tranh luận học thuật trong giờ thảo luận nhóm',
          'Nhắc nhở bạn tuân thủ nội quy lớp học',
        ],
        correctAnswer: 1,
        explanation: 'Bạo lực học đường không chỉ là bạo lực thể chất mà còn bao gồm bạo lực tinh thần, lời nói và bắt nạt trên không gian mạng (cyberbullying).',
      },
      {
        question: 'Khi chứng kiến một bạn học sinh bị bắt nạt trong trường, cách xử lý an toàn và đúng đắn nhất là gì?',
        options: [
          'Quay video rồi đăng lên mạng xã hội để câu lượt xem',
          'Im lặng bỏ đi vì sợ liên lụy',
          'Báo ngay cho giáo viên, ban giám hiệu, bảo vệ hoặc người lớn tin cậy để can thiệp kịp thời',
          'Tự mình xông vào đánh trả thay bạn',
        ],
        correctAnswer: 2,
        explanation: 'Thông báo nhanh cho thầy cô hoặc người lớn có trách nhiệm giúp bảo vệ nạn nhân an toàn và ngăn chặn hành vi leo thang.',
      },
      {
        question: 'Tổng đài Quốc gia bảo vệ trẻ em tại Việt Nam hoạt động 24/7 và hoàn toàn miễn phí có số là bao nhiêu?',
        options: ['111', '113', '114', '115'],
        correctAnswer: 0,
        explanation: 'Tổng đài 111 là đường dây nóng Quốc gia bảo vệ trẻ em, tiếp nhận thông tin, tư vấn và hỗ trợ khẩn cấp 24/7 miễn phí.',
      },
      {
        question: 'Chia sẻ lại clip đánh nhau của bạn bè trên nhóm chat lớp là hành vi tiếp tay cho bạo lực học đường.',
        questionType: 'true_false',
        options: ['Đúng', 'Sai'],
        correctAnswer: 0,
        explanation: 'Đúng! Phát tán clip bạo lực gây tổn thương tinh thần nặng nề cho nạn nhân và có thể vi phạm quy định pháp luật về an ninh mạng.',
      },
      {
        question: 'Để hóa giải mâu thuẫn nhỏ giữa bạn bè trong lớp, thái độ nào là hiệu quả nhất?',
        options: [
          'Giữ bình tĩnh, lắng nghe nhau và trao đổi thẳng thắn với sự tôn trọng',
          'Rủ thêm bạn bên ngoài đến giải quyết',
          'Nhắn tin công kích ẩn danh trên mạng',
          'Chiến tranh lạnh và lôi kéo nhóm khác tẩy chay',
        ],
        correctAnswer: 0,
        explanation: 'Giao tiếp tôn trọng, lắng nghe tích cực và nhờ giáo viên chủ nhiệm hòa giải khi cần là chìa khóa xây dựng môi trường học đường hạnh phúc.',
      },
    ],
  },
  {
    id: 'ngay_nha_giao_20_11',
    title: 'Chào mừng Ngày Nhà giáo Việt Nam 20/11',
    badge: '20/11 · 5 câu',
    description: 'Tri ân thầy cô và tìm hiểu lịch sử truyền thống tôn sư trọng đạo',
    questions: [
      {
        question: 'Ngày Nhà giáo Việt Nam 20/11 được chính thức tổ chức lần đầu tiên trên toàn quốc vào năm nào?',
        options: ['Năm 1958', 'Năm 1975', 'Năm 1982', 'Năm 1990'],
        correctAnswer: 2,
        explanation: 'Ngày 28/9/1982, Hội đồng Bộ trưởng ban hành Quyết định số 167-HĐBT lấy ngày 20/11 hằng năm là Ngày Nhà giáo Việt Nam, tổ chức lễ đầu tiên vào 20/11/1982.',
      },
      {
        question: 'Câu tục ngữ nào sau đây thể hiện sâu sắc truyền thống “Tôn sư trọng đạo” của dân tộc Việt Nam?',
        options: [
          'Ăn quả nhớ kẻ trồng cây',
          'Không thầy đố mày làm nên',
          'Đi một ngày đàng, học một sàng khôn',
          'Có công mài sắt, có ngày nên kim',
        ],
        correctAnswer: 1,
        explanation: '“Không thầy đố mày làm nên” khẳng định vai trò dẫn dắt, khai mở tri thức không thể thiếu của người thầy.',
      },
      {
        question: 'Bài hát nổi tiếng “Bụi phấn” gắn liền với bao thế hệ học trò Việt Nam là sáng tác của nhạc sĩ nào?',
        options: [
          'Vũ Hoàng (phổ thơ Lê Văn Lộc)',
          'Nguyễn Văn Chung',
          'Trịnh Công Sơn',
          'Phạm Tuyên',
        ],
        correctAnswer: 0,
        explanation: 'Ca khúc “Bụi phấn” do nhạc sĩ Vũ Hoàng sáng tác năm 1982, phổ theo bài thơ của thầy giáo Lê Văn Lộc.',
      },
      {
        question: 'Danh nhân Chu Văn An được nhân dân tôn vinh là “Vạn thế sư biểu” (Người thầy chuẩn mực của muôn đời).',
        questionType: 'true_false',
        options: ['Đúng', 'Sai'],
        correctAnswer: 0,
        explanation: 'Đúng! Thầy giáo Chu Văn An (thời Trần) nổi tiếng với nhân cách thanh cao, chính trực và cống hiến lớn lao cho nền giáo dục nước nhà.',
      },
      {
        question: 'Món quà ý nghĩa nhất mà học sinh dành tặng thầy cô nhân ngày 20/11 là gì?',
        options: [
          'Những bông hoa điểm tốt, tinh thần học tập chăm ngoan và lối sống lễ phép, nhân ái',
          'Chỉ cần tặng quà thật đắt tiền',
          'Nghỉ học sớm để đi chơi',
          'Không cần gửi lời chúc',
        ],
        correctAnswer: 0,
        explanation: 'Sự tiến bộ, chăm ngoan và lòng biết ơn chân thành của học sinh luôn là niềm hạnh phúc lớn nhất của mỗi thầy cô.',
      },
    ],
  },
  {
    id: 'an_toan_mang_ai',
    title: 'An toàn không gian mạng & Chuyển đổi số',
    badge: 'Số hóa · 5 câu',
    description: 'Bảo vệ tài khoản, phòng tránh lừa đảo trực tuyến và ứng dụng AI văn minh',
    questions: [
      {
        question: 'Khi nhận được đường link lạ báo “trúng thưởng” hoặc yêu cầu nhập mật khẩu + mã OTP ngân hàng, em nên làm gì?',
        options: [
          'Bấm vào thử xem có trúng thật không',
          'Tuyệt đối không bấm link, không cung cấp mã OTP và báo cho người lớn/thầy cô',
          'Chuyển tiếp cho bạn bè cùng kiểm tra',
          'Nhập thử thông tin cá nhân phụ',
        ],
        correctAnswer: 1,
        explanation: 'Mã OTP và mật khẩu là khóa bảo mật tối mật; mọi tin nhắn yêu cầu nhập OTP qua link lạ đều là dấu hiệu lừa đảo chiếm đoạt tài sản.',
      },
      {
        question: 'Mật khẩu nào sau đây có độ an toàn cao nhất khi đặt cho tài khoản học tập trực tuyến?',
        options: ['12345678', 'ngaythangnamsinh', 'HocSinh@2026!Vts', 'qwertyuiop'],
        correctAnswer: 2,
        explanation: 'Mật khẩu mạnh nên dài tối thiểu 12 ký tự, kết hợp chữ hoa, chữ thường, chữ số và ký tự đặc biệt, không dùng chuỗi dễ đoán.',
      },
      {
        question: 'Xác thực hai yếu tố (2FA) giúp tăng cường bảo mật tài khoản ngay cả khi mật khẩu bị lộ.',
        questionType: 'true_false',
        options: ['Đúng', 'Sai'],
        correctAnswer: 0,
        explanation: 'Đúng! 2FA yêu cầu thêm lớp xác nhận thứ hai (mã OTP hoặc ứng dụng xác thực), ngăn chặn truy cập trái phép rất hiệu quả.',
      },
      {
        question: 'Cách sử dụng trí tuệ nhân tạo (AI) văn minh và hiệu quả nhất trong học tập là gì?',
        options: [
          'Sao chép nguyên văn bài làm do AI viết mà không đọc lại',
          'Dùng AI để gợi ý phương pháp, giải thích khái niệm khó, tự kiểm chứng lại kiến thức và tự hoàn thiện bài làm',
          'Nhờ AI làm bài kiểm tra hộ',
          'Tin tuyệt đối 100% mọi thông tin AI đưa ra không cần kiểm tra',
        ],
        correctAnswer: 1,
        explanation: 'AI có thể mắc sai sót (“ảo giác”). Học sinh thông minh dùng AI như gia sư hỗ trợ tư duy và luôn đối chiếu với sách giáo khoa/nguồn tin cậy.',
      },
      {
        question: 'Thông tin nào sau đây KHÔNG nên đăng tải công khai trên mạng xã hội?',
        options: [
          'Ảnh căn cước công dân, địa chỉ nhà riêng, lịch trình vắng nhà và số điện thoại cá nhân',
          'Bài chia sẻ cảm nghĩ về một cuốn sách hay',
          'Ảnh hoạt động phong trào chung được nhà trường cho phép',
          'Lời chúc mừng các ngày lễ lớn',
        ],
        correctAnswer: 0,
        explanation: 'Bảo vệ dữ liệu cá nhân (CCCD, địa chỉ, số điện thoại) giúp tránh bị đánh cắp danh tính và lừa đảo trực tuyến.',
      },
    ],
  },
];

export const VTS_UPDATED_SAMPLE_QUESTIONS: Question[] = [
  {
    question: 'Nữ anh hùng lực lượng vũ trang nhân dân Võ Thị Sáu sinh năm bao nhiêu?',
    options: ['1930', '1933', '1935', '1940'],
    correctAnswer: 1,
    explanation: 'Chị Võ Thị Sáu sinh năm 1933 tại vùng đất Đỏ anh hùng, hy sinh năm 1952 tại Côn Đảo.',
  },
  {
    question: 'Sau đợt sắp xếp, sáp nhập đơn vị hành chính cấp tỉnh năm 2025, vùng đất Đỏ — quê hương nữ anh hùng Võ Thị Sáu thuộc địa phương nào?',
    options: ['Tỉnh Đồng Nai', 'Thành phố Hồ Chí Minh', 'Tỉnh Tây Ninh', 'Tỉnh Lâm Đồng'],
    correctAnswer: 1,
    explanation: 'Từ năm 2025, tỉnh Bà Rịa - Vũng Tàu (gồm quê hương Đất Đỏ của chị Võ Thị Sáu) được sáp nhập vào Thành phố Hồ Chí Minh.',
  },
];
