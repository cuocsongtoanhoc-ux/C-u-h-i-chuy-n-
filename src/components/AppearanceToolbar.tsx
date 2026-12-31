import { useState, useRef, useEffect } from 'react';
import { Palette, Sparkles, Check, Minus, Plus, Type, X } from 'lucide-react';
import {
  APP_THEME_LIST,
  FONT_SCALES,
  FONT_SCALE_ORDER,
  useAppTheme,
} from '../context/ThemeContext';
import { MotionLevel } from '../types';

interface AppearanceToolbarProps {
  variant?: 'bar' | 'popover';
}

const MOTION_OPTIONS: Array<{ id: MotionLevel; label: string }> = [
  { id: 'vivid', label: 'Sôi động' },
  { id: 'gentle', label: 'Nhẹ nhàng' },
  { id: 'off', label: 'Tắt' },
];

export default function AppearanceToolbar({ variant = 'bar' }: AppearanceToolbarProps) {
  const {
    styleId,
    setStyleId,
    theme,
    fontScale,
    setFontScale,
    increaseFontScale,
    decreaseFontScale,
    motionLevel,
    setMotionLevel,
  } = useAppTheme();

  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const currentScaleIndex = FONT_SCALE_ORDER.indexOf(fontScale);
  const currentScaleCfg = FONT_SCALES[fontScale];

  // POPOVER VARIANT (Used in PresentationScreen & SchoolLoginScreen top bar)
  if (variant === 'popover') {
    return (
      <div className="relative" ref={popoverRef}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`px-3.5 py-2 rounded-2xl transition flex items-center gap-2 border text-sm font-bold shadow-xs cursor-pointer whitespace-nowrap ${
            theme.isDark
              ? 'bg-white/10 hover:bg-white/20 text-white border-white/25'
              : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
          }`}
          title="Đổi giao diện phong cách, cỡ chữ và hiệu ứng sân khấu"
        >
          <Palette size={17} className={theme.isDark ? 'text-amber-300' : 'text-sky-600'} />
          <span className="hidden md:inline">{theme.icon} {theme.shortName}</span>
          <span className="text-xs opacity-75 hidden lg:inline">· {currentScaleCfg.percentLabel}</span>
        </button>

        {open && (
          <div
            className={`absolute right-0 mt-2.5 w-[min(430px,calc(100vw-1.5rem))] rounded-3xl p-4 sm:p-5 z-50 border shadow-2xl ${
              theme.isDark
                ? 'bg-[#0f1c38]/98 border-slate-600 text-slate-100'
                : 'bg-white/98 border-slate-200 text-slate-900'
            } backdrop-blur-xl`}
          >
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2 font-extrabold text-base">
                <Palette size={18} className={theme.isDark ? 'text-amber-300' : 'text-sky-600'} />
                <span>Giao diện &amp; Cỡ chữ</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={`p-1.5 rounded-xl transition cursor-pointer ${
                  theme.isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-100 text-slate-500'
                }`}
                aria-label="Đóng bảng giao diện"
              >
                <X size={18} />
              </button>
            </div>

            {/* 6 Themes Grid */}
            <div className="mb-4">
              <div className={`text-xs font-bold mb-2 ${theme.textSecondary}`}>
                Chọn phong cách giao diện ({APP_THEME_LIST.length} mẫu)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {APP_THEME_LIST.map((item) => {
                  const active = item.id === styleId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setStyleId(item.id)}
                      className={`p-2.5 rounded-2xl border-2 text-left transition flex items-center gap-2.5 cursor-pointer ${
                        active
                          ? theme.isDark
                            ? 'border-amber-400 bg-white/10 shadow-md'
                            : 'border-sky-600 bg-sky-50/70 shadow-sm'
                          : theme.isDark
                          ? 'border-slate-700 bg-white/5 hover:border-slate-500'
                          : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-xl shrink-0 border border-white/30 shadow-inner flex items-center justify-center text-base"
                        style={{ background: item.previewGradient }}
                      >
                        {item.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold leading-tight">{item.shortName}</div>
                        <div className={`text-[11px] leading-tight mt-0.5 ${theme.textSecondary}`}>
                          {item.isDark ? 'Nền tối nổi bật' : 'Nền sáng rõ nét'}
                        </div>
                      </div>
                      {active && (
                        <Check
                          size={15}
                          className={theme.isDark ? 'text-amber-300 shrink-0' : 'text-sky-600 shrink-0'}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Scale Controls */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-bold flex items-center gap-1.5 ${theme.textSecondary}`}>
                  <Type size={14} /> Cỡ chữ toàn ứng dụng
                </span>
                <span className="text-xs font-extrabold">{currentScaleCfg.percentLabel}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {FONT_SCALE_ORDER.map((id) => {
                  const cfg = FONT_SCALES[id];
                  const active = id === fontScale;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFontScale(id)}
                      className={`py-2 px-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                        active
                          ? theme.isDark
                            ? 'bg-amber-400 text-slate-950 shadow-sm'
                            : 'bg-sky-600 text-white shadow-sm'
                          : theme.isDark
                          ? 'bg-white/10 text-slate-200 hover:bg-white/15'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {cfg.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Motion Controls */}
            <div>
              <div className={`text-xs font-bold mb-2 flex items-center gap-1.5 ${theme.textSecondary}`}>
                <Sparkles size={14} /> Chuyển động &amp; Hiệu ứng sân khấu
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {MOTION_OPTIONS.map((opt) => {
                  const active = opt.id === motionLevel;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMotionLevel(opt.id)}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        active
                          ? theme.isDark
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-indigo-600 text-white'
                          : theme.isDark
                          ? 'bg-white/10 text-slate-200 hover:bg-white/15'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // FULL STUDIO BAR VARIANT (Used right below Banner on SetupScreen)
  return (
    <div className={`my-4 rounded-3xl p-4 sm:p-5 transition-all ${theme.cardSurface}`}>
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        {/* Left: 6 Theme Style Swatches */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-x-2 gap-y-1 mb-2.5 flex-wrap">
            <Palette size={18} className={theme.isDark ? 'text-amber-300 shrink-0' : 'text-sky-600 shrink-0'} />
            <span className={`text-sm font-extrabold ${theme.textPrimary}`}>
              Phong Cách Giao Diện
            </span>
            <span className={`hidden sm:inline text-xs font-medium ${theme.textSecondary}`} aria-hidden="true">·</span>
            <span className={`text-xs font-medium ${theme.textSecondary}`}>
              {theme.name} — {theme.tagline}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6 gap-2">
            {APP_THEME_LIST.map((item) => {
              const active = item.id === styleId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStyleId(item.id)}
                  className={`group relative rounded-2xl p-2.5 border-2 text-left transition-all duration-150 cursor-pointer flex items-center gap-2.5 active:scale-97 min-w-0 ${
                    active
                      ? theme.isDark
                        ? 'border-amber-400 bg-white/12 shadow-md ring-2 ring-amber-400/30'
                        : 'border-sky-600 bg-sky-50/80 shadow-md ring-2 ring-sky-500/20'
                      : theme.isDark
                      ? 'border-white/15 bg-white/5 hover:border-white/35 hover:bg-white/10'
                      : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-white'
                  }`}
                  title={`${item.name}: ${item.tagline}`}
                >
                  <span
                    className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center text-base border border-black/10 shadow-xs transition-transform group-hover:scale-110"
                    style={{ background: item.previewGradient }}
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={`text-xs font-extrabold leading-tight ${theme.textPrimary}`}>
                      {item.shortName}
                    </div>
                    <div className={`text-[11px] leading-tight mt-0.5 ${theme.textSecondary}`}>
                      {item.isDark ? 'Sân khấu tối' : 'Tươi sáng'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Font Scale + Motion Effects Controls */}
        <div
          className={`flex flex-col sm:flex-row xl:flex-col 2xl:flex-row items-stretch sm:items-center gap-3 pt-3 xl:pt-0 xl:pl-5 xl:border-l shrink-0 ${theme.borderSubtle}`}
        >
          {/* Font Size Stepper & Presets */}
          <div className={`rounded-2xl p-2.5 ${theme.subSurface}`}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className={`text-xs font-extrabold flex items-center gap-1.5 ${theme.textPrimary}`}>
                <Type size={14} className={theme.isDark ? 'text-amber-300' : 'text-sky-600'} />
                Cỡ chữ
              </span>
              <span className={`text-xs font-extrabold tabular-nums ${theme.textSecondary}`}>
                {currentScaleCfg.percentLabel}
              </span>
            </div>
            <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
              <button
                type="button"
                onClick={decreaseFontScale}
                disabled={currentScaleIndex <= 0}
                className={`p-1.5 rounded-xl border transition disabled:opacity-35 cursor-pointer shrink-0 ${
                  theme.isDark
                    ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                    : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                }`}
                title="Thu nhỏ cỡ chữ"
              >
                <Minus size={14} />
              </button>
              <div className="grid grid-cols-4 gap-1 flex-1 min-w-0">
                {FONT_SCALE_ORDER.map((id) => {
                  const cfg = FONT_SCALES[id];
                  const active = id === fontScale;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFontScale(id)}
                      className={`px-1.5 sm:px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer whitespace-nowrap text-center ${
                        active
                          ? theme.isDark
                            ? 'bg-amber-400 text-slate-950 shadow-xs'
                            : 'bg-sky-600 text-white shadow-xs'
                          : theme.isDark
                          ? 'text-slate-200 hover:bg-white/10'
                          : 'text-slate-600 hover:bg-slate-200/70'
                      }`}
                    >
                      {cfg.shortLabel}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={increaseFontScale}
                disabled={currentScaleIndex >= FONT_SCALE_ORDER.length - 1}
                className={`p-1.5 rounded-xl border transition disabled:opacity-35 cursor-pointer shrink-0 ${
                  theme.isDark
                    ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                    : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                }`}
                title="Phóng to cỡ chữ"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          {/* Motion & Effects Selector */}
          <div className={`rounded-2xl p-2.5 ${theme.subSurface}`}>
            <div className="flex items-center gap-1.5 mb-1.5">
              <Sparkles size={14} className={theme.isDark ? 'text-cyan-300' : 'text-indigo-600'} />
              <span className={`text-xs font-extrabold ${theme.textPrimary}`}>
                Hiệu ứng động
              </span>
            </div>
            <div className="flex items-center gap-1">
              {MOTION_OPTIONS.map((opt) => {
                const active = opt.id === motionLevel;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMotionLevel(opt.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                      active
                        ? theme.isDark
                          ? 'bg-cyan-400 text-slate-950 shadow-xs'
                          : 'bg-indigo-600 text-white shadow-xs'
                        : theme.isDark
                        ? 'text-slate-200 hover:bg-white/10'
                        : 'text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
