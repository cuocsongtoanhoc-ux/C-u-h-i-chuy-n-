import { useEffect, useState, type PointerEvent } from 'react';
import { SchoolProfile } from '../types';
import { extractCoreSchoolName, getSchoolTheme } from '../utils/schoolProfile';

interface SchoolLogoProps {
  school: SchoolProfile;
  size?: 'compact' | 'banner' | 'preview';
  showRibbon?: boolean;
}

export default function SchoolLogo({
  school,
  size = 'banner',
  showRibbon = true,
}: SchoolLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [school.logoDataUrl]);

  const theme = getSchoolTheme(school.accentTheme);
  const coreName = extractCoreSchoolName(school.schoolName, school.schoolLevel);
  const rawLevel = school.schoolLevel || '';
  const levelLabel =
    rawLevel === 'Tiểu học & THCS'
      ? 'TH & THCS'
      : rawLevel === 'Liên cấp (1-12)'
      ? 'LIÊN CẤP'
      : rawLevel && rawLevel !== 'Khác'
      ? rawLevel
      : 'TRƯỜNG';

  // Nhãn nổi bật phía dưới logo: mặc định hiển thị "VTS" thật ấn tượng
  const ribbonText = school.isDefaultVTS ? 'VTS' : school.shortCode;
  const hasValidImage = Boolean(school.logoDataUrl && !imgFailed);

  // Nghiêng 3D mượt theo con trỏ chuột
  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty('--vts-ry', `${(x * 30).toFixed(1)}deg`);
    e.currentTarget.style.setProperty('--vts-rx', `${(-y * 30).toFixed(1)}deg`);
  };
  const untilt = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty('--vts-ry', '0deg');
    e.currentTarget.style.setProperty('--vts-rx', '0deg');
  };

  // Huy hiệu 3D thu gọn trên thanh tiêu đề trình chiếu
  if (size === 'compact') {
    return (
      <div className="vts-logo3d shrink-0" onPointerMove={tilt} onPointerLeave={untilt}>
        <div className="vts-logo3d-body vts-logo3d-float relative w-11 h-11 rounded-full vts-logo3d-bevel p-[3px] shadow-[0_6px_14px_rgba(245,158,11,0.45),0_2px_6px_rgba(0,0,0,0.35),inset_0_1px_2px_rgba(255,255,255,0.95)]">
          <div className="relative w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-rose-700 via-red-700 to-amber-700 shadow-[inset_0_-3px_6px_rgba(0,0,0,0.45)]">
            {hasValidImage ? (
              <img
                src={school.logoDataUrl}
                alt={`Logo ${school.fullName}`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover rounded-full bg-white"
              />
            ) : (
              <span
                className={`font-black text-amber-200 drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.75)] ${
                  ribbonText.length > 3 ? 'text-[10px]' : 'text-xs'
                } tracking-wider`}
              >
                {ribbonText}
              </span>
            )}
            <span
              className="pointer-events-none absolute inset-x-1 top-0.5 h-1/2 rounded-full bg-gradient-to-b from-white/65 to-transparent"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    );
  }

  const outerSizeClass =
    size === 'preview'
      ? 'w-28 h-28 sm:w-32 sm:h-32'
      : 'w-24 h-24 sm:w-28 sm:h-28';

  const coreFontSize =
    coreName.length > 16
      ? 'text-[9px] sm:text-[10px]'
      : coreName.length > 11
      ? 'text-[10px] sm:text-xs'
      : 'text-xs sm:text-sm';

  return (
    <div
      className="vts-logo3d relative inline-flex items-center justify-center shrink-0 pb-2"
      onPointerMove={tilt}
      onPointerLeave={untilt}
    >
      {/* Vầng hào quang vàng dịu sau huy hiệu */}
      <span
        className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-tr from-amber-400/45 via-rose-400/35 to-sky-400/45 blur-xl scale-110"
        aria-hidden="true"
      />

      {/* Bóng đổ 3D dưới đế huy hiệu */}
      <span
        className="pointer-events-none absolute -bottom-2 left-1/2 h-3.5 w-4/5 -translate-x-1/2 rounded-[50%] bg-black/40 blur-md"
        aria-hidden="true"
      />

      {/* Thân huy hiệu 3D nhiều lớp */}
      <div
        className={`vts-logo3d-body vts-logo3d-float relative ${outerSizeClass} rounded-full vts-logo3d-bevel p-[5px] shadow-[0_14px_28px_rgba(0,0,0,0.45),0_0_24px_rgba(251,191,36,0.45),inset_0_2px_4px_rgba(255,255,255,0.95),inset_0_-4px_6px_rgba(120,65,0,0.65)] flex items-center justify-center shrink-0`}
      >
        {/* Viền khắc chỉ vàng tinh xảo bên trong */}
        <div className="relative w-full h-full rounded-full p-[2.5px] bg-gradient-to-b from-amber-100 via-yellow-500 to-amber-800 shadow-inner">
          <div className="relative w-full h-full rounded-full overflow-hidden vts-logo3d-shine shadow-[inset_0_6px_14px_rgba(0,0,0,0.45),inset_0_-6px_10px_rgba(255,255,255,0.22)] flex items-center justify-center">
            {hasValidImage ? (
              <div className="w-full h-full rounded-full bg-white overflow-hidden flex items-center justify-center">
                <img
                  src={school.logoDataUrl}
                  alt={`Logo ${school.fullName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div
                className={`relative w-full h-full rounded-full bg-gradient-to-b ${
                  school.isDefaultVTS
                    ? 'from-sky-600 via-indigo-700 to-rose-800'
                    : theme.emblemInnerGradient
                } flex flex-col items-center justify-center text-center px-2`}
              >
                {/* Tia sáng tỏa từ tâm huy hiệu */}
                <svg
                  viewBox="0 0 120 120"
                  className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient id="vts-crest-glow" cx="50%" cy="38%" r="55%">
                      <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
                      <stop offset="60%" stopColor="#f59e0b" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="vts-gold-wreath" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#fef9c3" />
                      <stop offset="50%" stopColor="#fbbf24" />
                      <stop offset="100%" stopColor="#d97706" />
                    </linearGradient>
                  </defs>
                  <circle cx="60" cy="60" r="56" fill="url(#vts-crest-glow)" />
                  {/* Vòng nguyệt quế vàng ôm hai bên huy hiệu */}
                  <path
                    d="M24 88 C11 72, 11 45, 25 28 M96 88 C109 72, 109 45, 95 28"
                    fill="none"
                    stroke="url(#vts-gold-wreath)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeDasharray="4 4"
                  />
                  {/* Trang sách tri thức mở nhẹ ở nền dưới */}
                  <path
                    d="M34 84 Q47 78 60 85 Q73 78 86 84 L86 92 Q73 86 60 93 Q47 86 34 92 Z"
                    fill="url(#vts-gold-wreath)"
                    opacity="0.7"
                  />
                </svg>

                {/* Ngôi sao 3D vàng trên đỉnh */}
                <svg
                  viewBox="0 0 24 24"
                  className="relative z-10 w-4 h-4 sm:w-5 sm:h-5 text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] mb-0.5 shrink-0"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 1.8l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 16.7 6.1 19.9l1.2-6.6-4.8-4.6 6.6-.9L12 1.8z" />
                </svg>

                {/* Chữ dập nổi 3D */}
                <span className="relative z-10 text-amber-200 text-[10px] sm:text-[11px] font-black tracking-[0.16em] uppercase leading-none drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.85)]">
                  {levelLabel}
                </span>
                <span
                  className={`relative z-10 text-white ${coreFontSize} font-black tracking-tight uppercase leading-tight mt-0.5 line-clamp-2 break-words drop-shadow-[0_2px_3px_rgba(0,0,0,0.85)]`}
                >
                  {coreName}
                </span>
              </div>
            )}

            {/* Lớp phản quang kính cầu 3D */}
            <span
              className="pointer-events-none absolute inset-x-2 top-1 h-[44%] rounded-full bg-gradient-to-b from-white/55 via-white/15 to-transparent"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {/* Nhãn VTS 3D nổi bật phía dưới logo */}
      {showRibbon && (
        <div
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 z-20 px-4 py-0.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 text-rose-950 text-xs sm:text-sm font-black tracking-[0.2em] uppercase whitespace-nowrap border-2 border-white shadow-[0_6px_16px_rgba(245,158,11,0.65),0_2px_6px_rgba(0,0,0,0.35),inset_0_1px_2px_rgba(255,255,255,0.95)] max-w-[130px] truncate"
        >
          {ribbonText}
        </div>
      )}
    </div>
  );
}
