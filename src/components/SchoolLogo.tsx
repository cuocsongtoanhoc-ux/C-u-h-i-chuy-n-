import { useEffect, useState } from 'react';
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

  // Compact header emblem (used in PresentationScreen top bar)
  if (size === 'compact') {
    return (
      <div className={`w-10 h-10 rounded-full bg-gradient-to-tr ${theme.compactRing} p-[2px] shadow-sm shrink-0`}>
        <div className="w-full h-full bg-white rounded-full flex items-center justify-center overflow-hidden">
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
    <div className="relative inline-flex items-center justify-center shrink-0">
      <div
        className={`${outerSizeClass} rounded-full bg-gradient-to-tr ${theme.emblemOuterGradient} p-1 shadow-xl flex items-center justify-center shrink-0`}
      >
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
