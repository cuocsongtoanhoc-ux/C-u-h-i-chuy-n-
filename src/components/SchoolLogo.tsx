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
  const ribbonText = school.isDefaultVTS
    ? 'THPT VTS'
    : rawLevel && rawLevel !== 'Khác' && rawLevel.length <= 6
      ? `${rawLevel} ${school.shortCode}`
      : school.shortCode;

  const hasValidImage = Boolean(school.logoDataUrl && !imgFailed);

  // Nghiêng 3D theo con trỏ chuột
  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty('--vts-ry', `${(x * 28).toFixed(1)}deg`);
    e.currentTarget.style.setProperty('--vts-rx', `${(-y * 28).toFixed(1)}deg`);
  };
  const untilt = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty('--vts-ry', '0deg');
    e.currentTarget.style.setProperty('--vts-rx', '0deg');
  };

  // Compact header emblem (used in PresentationScreen top bar)
  if (size === 'compact') {
    return (
      <div className="vts-logo3d shrink-0" onPointerMove={tilt} onPointerLeave={untilt}>
      <div className="vts-logo3d-body vts-logo3d-float relative w-10 h-10 rounded-full vts-logo3d-bevel p-[2.5px] shadow-[0_4px_8px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.9)]">
        <div className="relative w-full h-full bg-white rounded-full flex items-center justify-center overflow-hidden shadow-[inset_0_-3px_5px_rgba(0,0,0,0.25)]">
          {hasValidImage ? (
            <img
              src={school.logoDataUrl}
              alt={`Logo ${school.fullName}`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover rounded-full"
            />
          ) : (
            <span className={`font-extrabold ${theme.compactText} ${school.shortCode.length > 3 ? 'text-[10px]' : 'text-xs'} tracking-tight`}>
              {school.shortCode}
            </span>
          )}
          <span className="pointer-events-none absolute inset-x-1 top-0.5 h-1/2 rounded-full bg-gradient-to-b from-white/70 to-transparent" aria-hidden="true" />
        </div>
      </div>
      </div>
    );
  }

  // Sizing for Banner vs Login Preview
  const outerSizeClass =
    size === 'preview'
      ? 'w-24 h-24 sm:w-28 sm:h-28'
      : 'w-20 h-20 sm:w-24 sm:h-24';

  const coreFontSize =
    coreName.length > 16
      ? 'text-[9px] sm:text-[10px]'
      : coreName.length > 11
        ? 'text-[10px] sm:text-xs'
        : 'text-xs sm:text-sm';

  return (
    <div
      className="vts-logo3d relative inline-flex items-center justify-center shrink-0"
      onPointerMove={tilt}
      onPointerLeave={untilt}
    >
      {/* bóng đổ dưới đế huy hiệu */}
      <span
        className="pointer-events-none absolute -bottom-3 left-1/2 h-3 w-4/5 -translate-x-1/2 rounded-[50%] bg-black/30 blur-md"
        aria-hidden="true"
      />
      <div
        className={`vts-logo3d-body vts-logo3d-float relative ${outerSizeClass} rounded-full vts-logo3d-bevel p-[5px] shadow-[0_10px_22px_rgba(0,0,0,0.4),inset_0_2px_3px_rgba(255,255,255,0.95),inset_0_-3px_5px_rgba(120,70,0,0.55)] flex items-center justify-center shrink-0`}
      >
        <div className="relative w-full h-full rounded-full overflow-hidden vts-logo3d-shine shadow-[inset_0_4px_10px_rgba(0,0,0,0.35),inset_0_-4px_8px_rgba(255,255,255,0.25)] flex items-center justify-center">
        {hasValidImage ? (
          <div className="w-full h-full rounded-full bg-white overflow-hidden border-2 border-white/80 flex items-center justify-center">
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
            className={`w-full h-full rounded-full bg-gradient-to-b ${theme.emblemInnerGradient} flex flex-col items-center justify-center text-center border-2 border-white/60 px-1.5`}
          >
            {/* Minimal crest accent star for custom schools */}
            {!school.isDefaultVTS && (
              <svg
                viewBox="0 0 24 24"
                className="w-3 h-3 text-amber-300 mb-0.5 shrink-0"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2l2.6 5.6 6.1.8-4.5 4.2 1.1 6.1L12 15.8 6.7 18.7l1.1-6.1-4.5-4.2 6.1-.8L12 2z" />
              </svg>
            )}
            <span className="text-white/95 text-[10px] sm:text-xs font-extrabold tracking-widest uppercase leading-none">
              {levelLabel}
            </span>
            <span
              className={`text-white ${coreFontSize} font-extrabold tracking-tight uppercase leading-tight mt-0.5 line-clamp-2 break-words`}
            >
              {coreName}
            </span>
          </div>
        )}
          <span className="pointer-events-none absolute inset-x-2 top-1 h-[45%] rounded-full bg-gradient-to-b from-white/55 to-transparent" aria-hidden="true" />
        </div>
      </div>

      {showRibbon && (
        <div
          className={`absolute -bottom-2 left-1/2 -translate-x-1/2 bg-white ${theme.compactText} text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shadow-md whitespace-nowrap border ${theme.compactBorder} max-w-[116px] truncate`}
        >
          {ribbonText}
        </div>
      )}
    </div>
  );
}
