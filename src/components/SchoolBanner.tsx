import { useState, useEffect } from 'react';
import { ArrowLeftRight, Maximize2, Minimize2, Link2, Check, Wifi, WifiOff } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useAppTheme } from '../context/ThemeContext';
import { getSchoolTheme, buildShareableSchoolUrl } from '../utils/schoolProfile';
import { formatBannerGradesSummary } from '../utils/gradeConfig';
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
  const [copiedLink, setCopiedLink] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleCopySchoolLink = async () => {
    const link = buildShareableSchoolUrl(school);
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      window.prompt('Sao chép đường dẫn riêng của trường:', link);
    }
  };

  if (compact) {
    return (
      <div
        className={`flex items-center gap-2.5 backdrop-blur-md px-3 py-1.5 rounded-2xl shadow-sm border min-w-0 ${
          appTheme.isDark
            ? 'bg-white/10 border-white/20 text-white'
            : `bg-white/95 ${schoolTheme.compactBorder}`
        }`}
      >
        <SchoolLogo school={school} size="compact" showRibbon={false} />
        <div className="min-w-0">
          <h2
            className={`text-xs sm:text-sm font-black uppercase tracking-wide leading-tight truncate max-w-[200px] sm:max-w-[260px] ${
              appTheme.isDark ? 'text-white' : schoolTheme.compactText
            }`}
          >
            {school.fullName}
          </h2>
          <p
            className={`text-[11px] font-semibold leading-tight truncate max-w-[200px] sm:max-w-[260px] ${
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
      className={`relative overflow-hidden rounded-[2rem] bg-gradient-to-r ${schoolTheme.bannerGradient} text-white shadow-xl border-4 ${schoolTheme.bannerBorder} p-5 sm:p-6 mb-4 w-full`}
    >
      {/* Decorative background rays & lights */}
      <div className="vts-animate-float-slow absolute -right-10 -bottom-10 w-72 h-72 bg-white/15 rounded-full blur-2xl pointer-events-none" />
      <div className="vts-animate-float-reverse absolute left-1/4 -top-10 w-60 h-60 bg-white/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        {/* Left: School Emblem & Info */}
        <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left flex-1 min-w-0">
          <SchoolLogo school={school} size="banner" showRibbon={true} />

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap mb-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-extrabold tracking-wider uppercase border border-white/30 max-w-full">
                <span className="shrink-0">🏫</span>
                <span className="truncate">
                  {school.fullName}
                  {school.location ? ` · ${school.location}` : ''}
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  isOnline
                    ? 'bg-emerald-500/25 border-emerald-200/40 text-emerald-50'
                    : 'bg-amber-500/35 border-amber-200/60 text-amber-50'
                }`}
                title={
                  isOnline
                    ? 'Đang trực tuyến — hỗ trợ đồng bộ đám mây & giọng đọc MC AI'
                    : 'Đang chạy Ngoại tuyến (Offline) — sử dụng dữ liệu & âm thanh đã tải sẵn trên máy'
                }
              >
                {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                <span>{isOnline ? 'Trực tuyến · Sẵn sàng Offline' : 'Chế độ Ngoại tuyến'}</span>
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl 2xl:text-3xl font-black text-white tracking-wide uppercase drop-shadow-md leading-tight [text-wrap:balance]">
              HỆ THỐNG TRÌNH CHIẾU SINH HOẠT CHUYÊN ĐỀ
            </h1>
            <div className="vts-rainbow-bar mt-2 w-40 max-w-full" aria-hidden="true" />
            {school.isDefaultVTS ? (
              <p className="text-sky-100 text-xs sm:text-sm font-semibold mt-1.5 leading-snug">
                9 Minigame Chọn Học Sinh • Toán-Lý-Hóa Chuẩn SGK • Đố Vui Sân Khấu Sôi Động
              </p>
            ) : (
              <p className="text-white/95 text-xs sm:text-sm font-semibold mt-1.5 leading-snug max-w-2xl">
                {school.welcomeMessage}
              </p>
            )}
          </div>
        </div>

        {/* Right: Architectural Badge, Share Link, Switch School & Fullscreen Toggle */}
        <div className="flex items-center gap-2 flex-wrap justify-center xl:justify-end shrink-0">
          <div className="flex items-center gap-2.5 bg-white/15 backdrop-blur-md px-3.5 py-2.5 rounded-2xl border border-white/25 text-left shrink-0">
            <div className="text-2xl leading-none">🏫</div>
            <div>
              <div className="text-[11px] text-white/85 font-bold uppercase tracking-wider">Mô Hình</div>
              <div className="text-sm font-black text-white whitespace-nowrap">Toàn Trường &amp; Từng Khối</div>
              <div className="text-[11px] text-white/90 whitespace-nowrap font-medium">
                {formatBannerGradesSummary(school)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopySchoolLink}
            className="px-3.5 py-2.5 bg-white/15 hover:bg-white/25 text-white font-bold rounded-2xl text-xs sm:text-sm transition flex items-center gap-1.5 border border-white/30 backdrop-blur-md active:scale-95 whitespace-nowrap cursor-pointer"
            title="Sao chép đường dẫn riêng để mở thẳng cấu hình trường này trên máy chiếu khác"
          >
            {copiedLink ? <Check size={16} className="text-emerald-300" /> : <Link2 size={16} />}
            <span>{copiedLink ? 'Đã chép link!' : 'Link Trường'}</span>
          </button>

          <button
            type="button"
            onClick={onReturnToPortal}
            className="px-3.5 py-2.5 bg-white/15 hover:bg-white/25 text-white font-bold rounded-2xl text-xs sm:text-sm transition flex items-center gap-1.5 border border-white/30 backdrop-blur-md active:scale-95 whitespace-nowrap cursor-pointer"
            title="Quay lại màn hình chọn trường để đổi tên trường hoặc logo"
          >
            <ArrowLeftRight size={16} />
            <span>Đổi Trường</span>
          </button>

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="px-3.5 py-2.5 bg-amber-400 hover:bg-amber-300 text-amber-950 font-black rounded-2xl text-xs sm:text-sm transition flex items-center gap-1.5 shadow-lg shadow-amber-900/30 active:scale-95 whitespace-nowrap cursor-pointer"
              title={isFullScreen ? 'Thu nhỏ cửa sổ (F11)' : 'Bật Toàn Màn Hình để hình ảnh tràn đầy toàn bộ máy chiếu / màn hình'}
            >
              {isFullScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              <span>{isFullScreen ? 'Thu Nhỏ' : 'Toàn Màn Hình (F11)'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
