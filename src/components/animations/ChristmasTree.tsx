import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { playHintSparkle, playMagicWhoosh, playTick, playWinnerFanfare } from '../../utils/soundFx';
import { useSchool } from '../../context/SchoolContext';

interface ChristmasTreeProps {
  candidates: string[];
  targetClass: string;
  targetDisplayText: string;
  onComplete: () => void;
}

const NAME_COLORS = [
  '#fef08a',
  '#fda4af',
  '#93c5fd',
  '#86efac',
  '#f0abfc',
  '#fdba74',
  '#67e8f9',
];

const GIFT_BOXES = [
  { bg: 'from-rose-500 to-red-600', ribbon: 'bg-amber-300', left: '36%' },
  { bg: 'from-emerald-500 to-green-600', ribbon: 'bg-yellow-300', left: '44%' },
  { bg: 'from-sky-500 to-blue-600', ribbon: 'bg-pink-300', left: '52%' },
  { bg: 'from-amber-400 to-orange-500', ribbon: 'bg-white', left: '60%' },
  { bg: 'from-fuchsia-500 to-purple-600', ribbon: 'bg-amber-200', left: '48%' },
];

/**
 * Minigame Cây Thông Noel 3D (dựa theo clip cây thông xoắn ốc phát sáng):
 * Tên các học sinh quay vòng 3D quanh thân cây thông với ngôi sao đỉnh phát sáng,
 * sau đó tia sáng chọn đúng học sinh may mắn.
 */
export default function ChristmasTree({
  candidates,
  targetClass,
  targetDisplayText,
  onComplete,
}: ChristmasTreeProps) {
  const { school } = useSchool();
  const [angle, setAngle] = useState(0);
  const [phase, setPhase] = useState<'spinning' | 'locking' | 'revealed'>('spinning');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Xây danh sách 20 tên quay quanh cây thông, đảm bảo có tên học sinh trúng thưởng
  const items = useMemo(() => {
    const pool = candidates.filter((c) => c && c !== targetDisplayText);
    const list: string[] = [];
    for (let i = 0; i < 19; i++) {
      list.push(pool[i % Math.max(1, pool.length)] || `STT ${String(i + 1).padStart(2, '0')}`);
    }
    const winnerPos = 9;
    list.splice(winnerPos, 0, targetDisplayText);
    return { list, winnerPos };
  }, [candidates, targetDisplayText]);

  const snow = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: (i * 37 + 5) % 98,
        size: 3 + (i % 4) * 2,
        dur: 5 + (i % 5) * 1.4,
        delay: -(i * 0.45),
      })),
    []
  );

  // Vòng quay 3D mượt bằng requestAnimationFrame
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const start = last;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const elapsed = (now - start) / 1000;
      const speed = elapsed < 2.8 ? 2.4 : elapsed < 4.5 ? Math.max(0.35, 2.4 - (elapsed - 2.8) * 1.2) : 0.3;
      setAngle((a) => a + dt * speed);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Nhịp âm thanh & chốt người thắng
  useEffect(() => {
    playMagicWhoosh();
    const timers: ReturnType<typeof setTimeout>[] = [];
    let step = 0;
    const chime = setInterval(() => {
      setHighlightIdx(step % items.list.length);
      playTick(680 + (step % 8) * 65);
      step++;
    }, 170);

    timers.push(
      setTimeout(() => {
        clearInterval(chime);
        setPhase('locking');
        setHighlightIdx(items.winnerPos);
        playHintSparkle();

        timers.push(
          setTimeout(() => {
            setPhase('revealed');
            playWinnerFanfare();
            timers.push(setTimeout(() => onCompleteRef.current(), 1900));
          }, 1100)
        );
      }, 3400)
    );

    return () => {
      clearInterval(chime);
      timers.forEach(clearTimeout);
    };
  }, [items.list.length, items.winnerPos]);

  return (
    <div
      className="relative w-full max-w-4xl h-[min(520px,calc(100dvh-170px))] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#070b24] via-[#13113a] to-[#1e1138] rounded-[2.5rem] border-4 border-amber-300/60 shadow-[0_0_60px_rgba(251,191,36,0.28)] select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        dragRef.current = { active: true, lastX: e.clientX };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        dragRef.current.lastX = e.clientX;
        setAngle((a) => a + dx * 0.012);
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
    >
      {/* Tuyết rơi lấp lánh */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {snow.map((s) => (
          <motion.span
            key={s.id}
            className="absolute -top-3 rounded-full bg-white/80 shadow-[0_0_8px_#fff]"
            style={{ left: `${s.left}%`, width: s.size, height: s.size }}
            animate={{ y: ['0%', '540px'], opacity: [0, 0.9, 0.3] }}
            transition={{ duration: s.dur, delay: s.delay, repeat: Infinity, ease: 'linear' }}
          />
        ))}
      </div>

      {/* Nhãn tiêu đề */}
      <div className="absolute top-3.5 left-1/2 -translate-x-1/2 z-30 px-4 py-1 rounded-full bg-amber-950/75 border border-amber-300/60 text-amber-200 font-extrabold text-xs sm:text-sm tracking-wider uppercase backdrop-blur-md whitespace-nowrap">
        🎄 CÂY THÔNG NOEL 3D • {school.shortCode} (Kéo để xoay 360°)
      </div>

      {/* Ngôi sao đỉnh phát sáng mang tên lớp/trường */}
      <motion.div
        className="relative z-30 mt-6 flex flex-col items-center"
        animate={{ scale: [1, 1.08, 1], filter: ['drop-shadow(0 0 18px #fde047)', 'drop-shadow(0 0 34px #f59e0b)', 'drop-shadow(0 0 18px #fde047)'] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="w-full h-full text-amber-300" fill="currentColor" aria-hidden="true">
            <path d="M50 3 L62 36 L97 38 L69 59 L79 93 L50 73 L21 93 L31 59 L3 38 L38 36 Z" />
          </svg>
          <span className="absolute text-[10px] sm:text-xs font-black text-rose-950 text-center leading-none px-1 truncate max-w-[54px]">
            {targetClass || school.shortCode}
          </span>
        </div>
      </motion.div>

      {/* Thân cây thông 3D với các tên học sinh xoắn ốc */}
      <div className="relative w-full flex-1 max-w-2xl -mt-3">
        {/* Dải sáng vàng hình nón sau thân cây */}
        <svg viewBox="0 0 400 320" className="pointer-events-none absolute inset-0 w-full h-full opacity-55" aria-hidden="true">
          <defs>
            <linearGradient id="tree-ribbon" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
          </defs>
          <path
            d="M200 10 C150 45, 250 75, 165 110 C105 135, 305 165, 125 205 C65 230, 345 255, 195 290"
            fill="none"
            stroke="url(#tree-ribbon)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="6 8"
          />
        </svg>

        {items.list.map((label, idx) => {
          const t = idx / (items.list.length - 1); // 0 đỉnh -> 1 đáy
          const radiusX = 36 + t * 215;
          const yPct = 6 + t * 76;
          const theta = angle + idx * 1.15;
          const x = Math.cos(theta) * radiusX;
          const z = Math.sin(theta); // -1 sau, +1 trước
          const scale = 0.68 + (z + 1) * 0.28;
          const opacity = 0.35 + (z + 1) * 0.325;
          const isLit = idx === highlightIdx;
          const isWinner = phase !== 'spinning' && idx === items.winnerPos;
          const color = NAME_COLORS[idx % NAME_COLORS.length];

          return (
            <div
              key={`${idx}-${label}`}
              className="absolute left-1/2 top-0 pointer-events-none whitespace-nowrap transition-shadow duration-150"
              style={{
                top: `${yPct}%`,
                transform: `translate(-50%, -50%) translateX(${x.toFixed(1)}px) scale(${isWinner ? 1.38 : scale.toFixed(2)})`,
                opacity: isWinner ? 1 : opacity,
                zIndex: isWinner ? 50 : Math.round((z + 1) * 20) + 5,
              }}
            >
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-extrabold text-xs sm:text-sm ${
                  isWinner
                    ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 text-rose-950 ring-4 ring-white shadow-[0_0_28px_#fde047]'
                    : isLit
                    ? 'bg-white/25 text-white ring-2 ring-amber-300 shadow-[0_0_16px_#fbbf24]'
                    : 'bg-slate-950/45 border border-white/15'
                }`}
                style={isWinner || isLit ? undefined : { color, textShadow: `0 0 10px ${color}` }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0" />
                {label}
              </span>
            </div>
          );
        })}

        {/* Hộp quà lung linh dưới chân cây thông */}
        <div className="pointer-events-none absolute bottom-1 inset-x-0 h-12" aria-hidden="true">
          {GIFT_BOXES.map((g, i) => (
            <motion.div
              key={i}
              className={`absolute bottom-1 w-9 h-8 rounded-lg bg-gradient-to-br ${g.bg} shadow-lg border border-white/40`}
              style={{ left: g.left }}
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 2 + i * 0.25, repeat: Infinity }}
            >
              <span className={`absolute inset-y-0 left-1/2 -translate-x-1/2 w-1.5 ${g.ribbon}`} />
              <span className={`absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 ${g.ribbon}`} />
            </motion.div>
          ))}
        </div>
      </div>

      {/* Bảng công bố người thắng nổi bật */}
      {phase === 'revealed' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
          className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <div className="px-8 py-6 rounded-3xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 border-4 border-amber-200 text-white text-center shadow-[0_0_60px_rgba(251,191,36,0.85)]">
            <div className="text-sm font-black uppercase tracking-widest text-amber-100">
              🎄 Ngôi Sao Cây Thông Đã Chọn 🎄
            </div>
            <div className="text-3xl sm:text-5xl font-black mt-2 drop-shadow-md">
              {targetDisplayText}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
