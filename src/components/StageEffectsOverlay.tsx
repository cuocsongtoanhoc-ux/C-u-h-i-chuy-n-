import React, { useEffect, useState } from 'react';
import { useAppTheme } from '../context/ThemeContext';

const STAR_SEEDS = Array.from({ length: 34 }, (_, i) => ({
  id: i,
  left: ((i * 37 + 11) % 96) + 2,
  top: ((i * 53 + 7) % 92) + 3,
  size: (i % 3) + 2,
  delay: (i * 0.37) % 4.5,
  dur: 2.6 + (i % 5) * 0.7,
}));

const SPARKLE_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: ((i * 29 + 5) % 92) + 4,
  size: 6 + (i % 4) * 3,
  delay: (i * 0.75) % 9,
  dur: 9 + (i % 5) * 2.2,
}));

const PETAL_SEEDS = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: ((i * 31 + 8) % 90) + 4,
  size: 10 + (i % 4) * 3,
  delay: (i * 1.1) % 11,
  dur: 12 + (i % 4) * 2.5,
}));

const CHALK_SYMBOLS = ['π', '∑', '∞', 'Δ', '√x', '★', '∫', 'α', 'β', 'H₂O', 'E=mc²', 'sin x'];

const SHOWER_STARS = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: ((i * 19 + 3) % 94) + 3,
  delay: (i % 9) * 0.14,
  dur: 2.1 + (i % 5) * 0.35,
  drift: ((i % 2 === 0 ? 1 : -1) * (25 + (i % 5) * 18)),
  size: 20 + (i % 4) * 8,
  glyph: i % 4 === 0 ? '⭐' : i % 4 === 1 ? '✨' : i % 4 === 2 ? '🌟' : '💫',
}));

interface StageEffectsOverlayProps {
  enableInteractiveBursts?: boolean;
}

export default function StageEffectsOverlay({
  enableInteractiveBursts = false,
}: StageEffectsOverlayProps) {
  const { styleId, motionLevel, starBurstTick, attentionWaveTick } = useAppTheme();
  const [showStars, setShowStars] = useState(false);
  const [showWave, setShowWave] = useState(false);

  // Immediately clear transient bursts whenever leaving presentation stage
  useEffect(() => {
    if (!enableInteractiveBursts) {
      setShowStars(false);
      setShowWave(false);
    }
  }, [enableInteractiveBursts]);

  useEffect(() => {
    if (!enableInteractiveBursts || starBurstTick === 0) return;
    setShowStars(true);
    const timer = setTimeout(() => setShowStars(false), 3400);
    return () => clearTimeout(timer);
  }, [starBurstTick, enableInteractiveBursts]);

  useEffect(() => {
    if (!enableInteractiveBursts || attentionWaveTick === 0) return;
    setShowWave(true);
    const timer = setTimeout(() => setShowWave(false), 1450);
    return () => clearTimeout(timer);
  }, [attentionWaveTick, enableInteractiveBursts]);

  const isAmbientEnabled = motionLevel !== 'off';
  const ambientOpacityClass = motionLevel === 'gentle' ? 'opacity-45' : 'opacity-100';

  return (
    <>
      {/* Ambient Theme-Specific Animated Background Layer */}
      {isAmbientEnabled && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 pointer-events-none overflow-hidden z-0 transition-opacity duration-500 ${ambientOpacityClass}`}
        >
          {/* 1. CAMPUS: Luminous soft floating sky orbs */}
          {styleId === 'campus' && (
            <>
              <div className="vts-animate-float-slow absolute -top-24 -left-20 w-[440px] h-[440px] rounded-full bg-sky-300/25 blur-3xl" />
              <div className="vts-animate-float-reverse absolute top-1/3 -right-24 w-[480px] h-[480px] rounded-full bg-indigo-300/20 blur-3xl" />
              <div className="vts-animate-float-slow absolute -bottom-24 left-1/3 w-[380px] h-[380px] rounded-full bg-amber-200/25 blur-3xl" />
            </>
          )}

          {/* 2. GALA: Sweeping Golden Studio Spotlights + Rising Gold Sparkles */}
          {styleId === 'gala' && (
            <>
              <div
                className="vts-animate-spotlight-left absolute -top-12 left-[14%] w-[280px] h-[85vh]"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(251,191,36,0.34) 0%, rgba(251,191,36,0.08) 60%, rgba(251,191,36,0) 100%)',
                  clipPath: 'polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)',
                }}
              />
              <div
                className="vts-animate-spotlight-right absolute -top-12 right-[14%] w-[280px] h-[85vh]"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(56,189,248,0.28) 0%, rgba(168,85,247,0.08) 60%, rgba(168,85,247,0) 100%)',
                  clipPath: 'polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)',
                }}
              />
              <div className="vts-animate-float-slow absolute top-1/4 left-1/4 w-[420px] h-[420px] rounded-full bg-amber-500/12 blur-3xl" />
              <div className="vts-animate-float-reverse absolute bottom-0 right-1/4 w-[460px] h-[460px] rounded-full bg-indigo-500/18 blur-3xl" />
              {motionLevel === 'vivid' &&
                SPARKLE_SEEDS.map((s) => (
                  <span
                    key={s.id}
                    className="vts-animate-rise absolute bottom-[-24px] rounded-full bg-amber-300/80 shadow-[0_0_10px_rgba(251,191,36,0.8)]"
                    style={
                      {
                        left: `${s.left}%`,
                        width: `${s.size}px`,
                        height: `${s.size}px`,
                        animationDelay: `${s.delay}s`,
                        '--rise-dur': `${s.dur}s`,
                      } as React.CSSProperties
                    }
                  />
                ))}
            </>
          )}

          {/* 3. GALAXY: Twinkling Stars + Aurora Nebula + Shooting Stars */}
          {styleId === 'galaxy' && (
            <>
              <div className="vts-animate-float-slow absolute -top-20 left-[15%] w-[520px] h-[360px] rounded-full bg-fuchsia-600/16 blur-3xl" />
              <div className="vts-animate-float-reverse absolute top-[35%] right-[8%] w-[520px] h-[420px] rounded-full bg-cyan-500/16 blur-3xl" />
              <div className="vts-animate-float-slow absolute -bottom-24 left-[30%] w-[480px] h-[360px] rounded-full bg-indigo-600/20 blur-3xl" />

              {STAR_SEEDS.map((star) => (
                <span
                  key={star.id}
                  className="vts-animate-twinkle absolute rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
                  style={
                    {
                      left: `${star.left}%`,
                      top: `${star.top}%`,
                      width: `${star.size}px`,
                      height: `${star.size}px`,
                      animationDelay: `${star.delay}s`,
                      '--twinkle-dur': `${star.dur}s`,
                    } as React.CSSProperties
                  }
                />
              ))}

              {motionLevel === 'vivid' && (
                <>
                  <span
                    className="vts-animate-shooting-star absolute top-[14%] right-[12%] h-[2px] w-[140px] rounded-full bg-gradient-to-l from-white via-cyan-300 to-transparent"
                    style={
                      {
                        animationDelay: '1.2s',
                        '--shoot-dur': '7.5s',
                      } as React.CSSProperties
                    }
                  />
                  <span
                    className="vts-animate-shooting-star absolute top-[28%] right-[35%] h-[2px] w-[110px] rounded-full bg-gradient-to-l from-white via-fuchsia-300 to-transparent"
                    style={
                      {
                        animationDelay: '4.8s',
                        '--shoot-dur': '9.2s',
                      } as React.CSSProperties
                    }
                  />
                </>
              )}
            </>
          )}

          {/* 4. BOTANICAL: Sunlit Emerald Bokeh + Gentle Drifting Leaves */}
          {styleId === 'botanical' && (
            <>
              <div className="vts-animate-float-slow absolute -top-24 right-[10%] w-[460px] h-[460px] rounded-full bg-emerald-300/25 blur-3xl" />
              <div className="vts-animate-float-reverse absolute bottom-[-80px] left-[8%] w-[440px] h-[440px] rounded-full bg-teal-300/25 blur-3xl" />
              {motionLevel === 'vivid' &&
                PETAL_SEEDS.map((p) => (
                  <span
                    key={p.id}
                    className="vts-animate-petal absolute top-[-20px] rounded-tl-full rounded-br-full bg-emerald-400/35 border border-emerald-500/20"
                    style={
                      {
                        left: `${p.left}%`,
                        width: `${p.size}px`,
                        height: `${Math.round(p.size * 0.62)}px`,
                        animationDelay: `${p.delay}s`,
                        '--petal-dur': `${p.dur}s`,
                      } as React.CSSProperties
                    }
                  />
                ))}
            </>
          )}

          {/* 5. SUNSET: Warm Festive Golden Glow & Rising Celebration Motes */}
          {styleId === 'sunset' && (
            <>
              <div className="vts-animate-float-slow absolute -top-20 -left-16 w-[460px] h-[460px] rounded-full bg-orange-300/30 blur-3xl" />
              <div className="vts-animate-float-reverse absolute top-[25%] -right-20 w-[480px] h-[480px] rounded-full bg-rose-300/25 blur-3xl" />
              <div className="vts-animate-float-slow absolute -bottom-24 left-[35%] w-[420px] h-[420px] rounded-full bg-amber-300/30 blur-3xl" />
              {motionLevel === 'vivid' &&
                SPARKLE_SEEDS.slice(0, 14).map((s) => (
                  <span
                    key={s.id}
                    className="vts-animate-rise absolute bottom-[-20px] rounded-full"
                    style={
                      {
                        left: `${s.left}%`,
                        width: `${s.size}px`,
                        height: `${s.size}px`,
                        backgroundColor:
                          s.id % 3 === 0
                            ? 'rgba(244,63,94,0.45)'
                            : s.id % 3 === 1
                            ? 'rgba(245,158,11,0.5)'
                            : 'rgba(251,146,60,0.45)',
                        animationDelay: `${s.delay}s`,
                        '--rise-dur': `${s.dur}s`,
                      } as React.CSSProperties
                    }
                  />
                ))}
            </>
          )}

          {/* 6. CHALKBOARD: Floating Classroom Chalk Doodles */}
          {styleId === 'chalkboard' && (
            <>
              <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_25%_25%,rgba(255,255,255,0.12),transparent_48%),radial-gradient(circle_at_80%_75%,rgba(253,224,71,0.08),transparent_45%)]" />
              {CHALK_SYMBOLS.map((sym, idx) => (
                <span
                  key={sym}
                  className="vts-animate-chalk absolute font-serif italic font-bold text-stone-100 select-none"
                  style={
                    {
                      left: `${((idx * 23 + 6) % 90) + 4}%`,
                      top: `${((idx * 31 + 10) % 84) + 6}%`,
                      fontSize: `${24 + (idx % 4) * 10}px`,
                      animationDelay: `${idx * 0.65}s`,
                      '--chalk-dur': `${8 + (idx % 4) * 2}s`,
                    } as React.CSSProperties
                  }
                >
                  {sym}
                </span>
              ))}
            </>
          )}
        </div>
      )}

      {/* Interactive On-Demand Attention Pulse Wave */}
      {enableInteractiveBursts && showWave && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center overflow-hidden"
        >
          <div className="vts-attention-ripple w-56 h-56 rounded-full border-[6px] border-amber-400 shadow-[0_0_50px_rgba(251,191,36,0.85)]" />
          <div
            className="vts-attention-ripple absolute w-40 h-40 rounded-full border-[5px] border-sky-400 shadow-[0_0_40px_rgba(56,189,248,0.85)]"
            style={{ animationDelay: '0.18s' }}
          />
        </div>
      )}

      {/* Interactive On-Demand Golden Star Shower (SVG — zero emoji pollution in DOM text) */}
      {enableInteractiveBursts && showStars && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-50 overflow-hidden"
        >
          {SHOWER_STARS.map((item) => (
            <svg
              key={`${starBurstTick}-${item.id}`}
              aria-hidden="true"
              viewBox="0 0 24 24"
              width={item.size}
              height={item.size}
              className="vts-star-shower-item absolute top-[-40px] select-none drop-shadow-[0_4px_12px_rgba(251,191,36,0.75)]"
              style={
                {
                  left: `${item.left}%`,
                  animationDelay: `${item.delay}s`,
                  '--fall-dur': `${item.dur}s`,
                  '--star-drift': `${item.drift}px`,
                } as React.CSSProperties
              }
            >
              <path
                d="M12 2l2.9 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14 2 9.27l7.1-1.01L12 2z"
                fill={item.id % 2 === 0 ? '#facc15' : '#fde047'}
                stroke="#f59e0b"
                strokeWidth="1"
              />
            </svg>
          ))}
        </div>
      )}
    </>
  );
}
