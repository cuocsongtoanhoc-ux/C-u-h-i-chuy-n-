import { ArrowLeftRight, Maximize2, Minimize2 } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useAppTheme } from '../context/ThemeContext';
import { getSchoolTheme } from '../utils/schoolProfile';
import SchoolLogo from './SchoolLogo';

interface SchoolBannerProps {
  compact?: boolean;
  onToggleFullscreen?: () => void;
  isFullScreen?: boolean;
}

export default function SchoolBanner({
  compact = false,
  onToggleFullscreen,
  isFullScreen = false,
}: SchoolBannerProps) {
  const { school, onReturnToPortal } = useSchool();
  const { theme: appTheme } = useAppTheme();
  const schoolTheme = getSchoolTheme(school.accentTheme);

  if (compact) {
    return (
      <div
        className={`flex items-center gap-3 backdrop-blur-md px-4 py-2 rounded-2xl shadow-sm border ${
          appTheme.isDark
            ? 'bg-white/10 border-white/20 text-white'
            : `bg-white/95 ${schoolTheme.compactBorder}`
        }`}
      >
        <SchoolLogo school={school} size="compact" showRibbon={false} />
        <div className="min-w-0">
          <h2
            className={`text-sm sm:text-base font-black uppercase tracking-wide leading-tight truncate max-w-[280px] ${
              appTheme.isDark ? 'text-white' : schoolTheme.compactText
            }`}
          >
            {school.fullName}
          </h2>
          <p
            className={`text-xs font-semibold leading-tight truncate max-w-[280px] ${
              appTheme.isDark ? 'text-amber-200/90' : schoolTheme.compactSubtext
            }`}
          >
            Sinh Hoạt Chuyên Đề &amp; Trình Chiếu Tương Tác
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-[2rem] bg-gradient-to-r ${schoolTheme.bannerGradient} text-white shadow-xl border-4 ${schoolTheme.bannerBorder} p-5 sm:p-7 mb-5 w-full`}
    >
      {/* Decorative background rays & lights */}
      <div className="vts-animate-float-slow absolute -right-10 -bottom-10 w-72 h-72 bg-white/15 rounded-full blur-2xl pointer-events-none" />
      <div className="vts-animate-float-reverse absolute left-1/4 -top-10 w-60 h-60 bg-white/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        {/* Left: School Emblem & Info */}
        <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left flex-1 min-w-0">
          <SchoolLogo school={school} size="banner" showRibbon={true} />

          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-xs sm:text-sm font-extrabold tracking-wider uppercase mb-2 border border-white/30 max-w-full">
              <span className="shrink-0">🏫</span>
              <span className="truncate">
                {school.fullName}
                {school.location ? ` · ${school.location}` : ''}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl 2xl:text-4xl font-black text-white tracking-wide uppercase drop-shadow-md leading-tight [text-wrap:balance]">
              HỆ THỐNG TRÌNH CHIẾU SINH HOẠT CHUYÊN ĐỀ
            </h1>
            {school.isDefaultVTS ? (
              <p className="text-sky-100 text-sm sm:text-base font-semibold mt-2 leading-snug">
                Vòng Quay May Mắn • Quả Cầu VTS • Đố Vui Có Thưởng • Sôi Động &amp; Hào Hứng
              </p>
            ) : (
              <p className="text-white/95 text-sm sm:text-base font-semibold mt-2 leading-snug max-w-2xl">
                {school.welcomeMessage}
              </p>
            )}
          </div>
        </div>

        {/* Right: Architectural Badge, Switch School & Fullscreen Toggle */}
        <div className="flex items-center gap-2.5 flex-wrap justify-center xl:justify-end shrink-0">
          <div className="flex items-center gap-3 bg-white/15 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/25 text-left shrink-0">
            <div className="text-3xl leading-none">🏫</div>
            <div>
              <div className="text-xs text-white/85 font-bold uppercase tracking-wider">Mô Hình Hoạt Động</div>
              <div className="text-sm sm:text-base font-black text-white whitespace-nowrap">Toàn Trường &amp; Từng Khối</div>
              <div className="text-xs text-white/90 whitespace-nowrap font-medium">
                {school.isDefaultVTS
                  ? 'Khối 10 • Khối 11 • Khối 12'
                  : `Kho riêng: ${school.shortCode}`}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onReturnToPortal}
            className="px-4 py-3 bg-white/15 hover:bg-white/25 text-white font-bold rounded-2xl text-sm transition flex items-center gap-2 border border-white/30 backdrop-blur-md active:scale-95 whitespace-nowrap cursor-pointer"
            title="Quay lại màn hình chọn trường để đổi tên trường hoặc logo"
          >
            <ArrowLeftRight size={17} />
            <span>Đổi Trường</span>
          </button>

          {onToggleFullscreen && (
            <button
              onClick={onToggleFullscreen}
              className="px-4 py-3 bg-amber-400 hover:bg-amber-300 text-amber-950 font-black rounded-2xl text-sm transition flex items-center gap-2 shadow-lg shadow-amber-900/30 active:scale-95 whitespace-nowrap cursor-pointer"
              title={isFullScreen ? 'Thu nhỏ cửa sổ (F11)' : 'Bật Toàn Màn Hình để hình ảnh tràn đầy toàn bộ máy chiếu / màn hình'}
            >
              {isFullScreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              <span>{isFullScreen ? 'Thu Nhỏ' : 'Toàn Màn Hình (F11)'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
