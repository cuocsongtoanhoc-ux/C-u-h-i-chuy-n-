import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { startTetPianoBGM } from '../../utils/pianoGames';
import { playHintSparkle, playLetterPop, playMagicWhoosh, playWinnerFanfare } from '../../utils/soundFx';
import { useSchool } from '../../context/SchoolContext';

interface LuckyMoneyProps {
  candidates: string[];
  targetDisplayText: string;
  onComplete: () => void;
}

const CHARACTER_POOL = [
  { emoji: '🧒', outfit: 'from-rose-500 to-red-600' },
  { emoji: '👧', outfit: 'from-amber-400 to-orange-500' },
  { emoji: '👦', outfit: 'from-sky-400 to-blue-600' },
  { emoji: '👩🏻‍🎓', outfit: 'from-fuchsia-500 to-pink-600' },
  { emoji: '👨🏻‍🎓', outfit: 'from-emerald-400 to-teal-600' },
  { emoji: '🧑🏻‍🎤', outfit: 'from-violet-500 to-purple-600' },
  { emoji: '🐼', outfit: 'from-amber-500 to-rose-500' },
  { emoji: '🐯', outfit: 'from-orange-400 to-red-500' },
  { emoji: '🐰', outfit: 'from-pink-400 to-rose-500' },
  { emoji: '🦊', outfit: 'from-yellow-400 to-orange-500' },
  { emoji: '🐱', outfit: 'from-cyan-400 to-sky-600' },
  { emoji: '🐶', outfit: 'from-lime-400 to-emerald-600' },
  { emoji: '🐨', outfit: 'from-indigo-400 to-violet-600' },
  { emoji: '🐻', outfit: 'from-amber-500 to-yellow-600' },
  { emoji: '🐸', outfit: 'from-green-400 to-teal-600' },
  { emoji: '🦁', outfit: 'from-orange-500 to-rose-600' },
  { emoji: '🐵', outfit: 'from-yellow-500 to-amber-600' },
  { emoji: '🐥', outfit: 'from-amber-300 to-orange-500' },
  { emoji: '🦄', outfit: 'from-pink-400 to-purple-600' },
  { emoji: '🐲', outfit: 'from-red-500 to-amber-500' },
];

const FUN_WISHES = [
  'Điểm 10! 🌟',
  'Học giỏi! 📚',
  'An khang! 🏮',
  'Vui vẻ! 😄',
  'Chăm ngoan! ✨',
  'Tấn tài! 🪙',
];

function shortName(raw: string): string {
  const clean = raw.replace(/^Lớp\s+/i, '').replace(/Học sinh có\s+/i, '').trim();
  if (clean.length <= 13) return clean;
  const parts = clean.split(/[\s·-]+/).filter(Boolean);
  return parts.slice(-2).join(' ') || clean.slice(0, 12);
}

/**
 * Minigame Lì Xì Tết Vui Nhộn (~12 giây):
 * - 20 nhân vật dễ thương chạy nhảy rộn ràng trên 3 làn sân hội xuân
 * - Cây mai vàng, cây đào hồng, đèn lồng đung đưa, hoa mai hoa đào bay
 * - Mưa bao lì xì đỏ rơi -> nhân vật nhảy lên bắt & bung lời chúc vui nhộn
 * - Bao Lì Xì Vàng Đặc Biệt bay lượn khiến cả 20 nhân vật rượt theo -> đáp đúng tay người thắng!
 * - Ghép nhạc nền Piano Xuân ngũ cung cực rộn ràng
 */
export default function LuckyMoney({
  candidates,
  targetDisplayText,
  onComplete,
}: LuckyMoneyProps) {
  const { school } = useSchool();
  const [phase, setPhase] = useState<'warmup' | 'rain' | 'golden_chase' | 'caught' | 'revealed'>('warmup');
  const [tick, setTick] = useState(0);
  const [goldenX, setGoldenX] = useState(20);
  const [wishPopup, setWishPopup] = useState<{ id: number; x: number; text: string } | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // 20 nhân vật chia làm 3 hàng chiều sâu (hàng 0 sau, hàng 1 giữa, hàng 2 trước)
  const winnerIdx = 14; // hàng giữa-trước nổi bật
  const roster = useMemo(() => {
    const others = candidates.filter((c) => c && c !== targetDisplayText);
    return CHARACTER_POOL.map((ch, i) => ({
      ...ch,
      id: i,
      lane: i < 6 ? 0 : i < 13 ? 1 : 2,
      baseX: i < 6 ? 12 + i * 15 : i < 13 ? 8 + (i - 6) * 14 : 9 + (i - 13) * 13.5,
      isWinner: i === winnerIdx,
      label:
        i === winnerIdx
          ? shortName(targetDisplayText)
          : shortName(others[i % Math.max(1, others.length)] || `STT ${String(i + 1).padStart(2, '0')}`),
    }));
  }, [candidates, targetDisplayText]);

  const [positions, setPositions] = useState<number[]>(() => roster.map((r) => r.baseX));

  const petals = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        glyph: i % 3 === 0 ? '🌼' : i % 3 === 1 ? '🌸' : '🪙',
        left: (i * 17 + 3) % 97,
        dur: 4.2 + (i % 5) * 0.9,
        delay: -(i * 0.35),
      })),
    []
  );

  // Điều phối 4 giai đoạn vui nhộn (~12.2 giây) + nhạc nền Piano Tết
  useEffect(() => {
    playMagicWhoosh();
    const stopBGM = startTetPianoBGM();
    const timers: ReturnType<typeof setTimeout>[] = [];

    timers.push(setTimeout(() => setPhase('rain'), 2400));
    timers.push(
      setTimeout(() => {
        setPhase('golden_chase');
        playHintSparkle();
      }, 6800)
    );
    timers.push(
      setTimeout(() => {
        setPhase('caught');
        playHintSparkle();
      }, 9500)
    );
    timers.push(
      setTimeout(() => {
        setPhase('revealed');
        playWinnerFanfare();
      }, 10700)
    );
    timers.push(setTimeout(() => onCompleteRef.current(), 12800));

    return () => {
      stopBGM();
      timers.forEach(clearTimeout);
    };
  }, []);

  // Nhịp chuyển động vui nhộn cho 20 nhân vật & bao lì xì
  useEffect(() => {
    if (phase === 'caught' || phase === 'revealed') {
      // Đưa nhân vật thắng vào giữa sân khấu ăn mừng, các bạn xung quanh vỗ tay
      setGoldenX(50);
      setPositions((prev) =>
        prev.map((x, idx) =>
          idx === winnerIdx ? 50 : x < 50 ? Math.max(5, x - 9) : Math.min(95, x + 9)
        )
      );
      return;
    }

    const interval = setInterval(() => {
      setTick((t) => {
        const next = t + 1;
        if (phase === 'golden_chase') {
          // Bao Lì Xì Vàng bay qua lại -> cả 20 nhân vật cùng đuổi theo hướng đó!
          const gx = 50 + Math.sin(next * 1.15) * 26;
          setGoldenX(gx);
          setPositions((prev) =>
            prev.map((x, idx) => {
              const target = gx + ((idx % 5) - 2) * 11;
              return Math.min(94, Math.max(6, x + (target - x) * 0.45));
            })
          );
          playLetterPop(next % 7);
        } else {
          // Chạy tung tăng khắp sân hội
          setPositions((prev) =>
            prev.map((x, idx) => {
              const step = (((idx * 19 + next * 29) % 28) - 14);
              return Math.min(94, Math.max(6, x + step));
            })
          );
          if (phase === 'rain' && next % 2 === 0) {
            const luckyCatcher = next % roster.length;
            setWishPopup({
              id: next,
              x: Math.min(86, Math.max(14, roster[luckyCatcher].baseX)),
              text: FUN_WISHES[next % FUN_WISHES.length],
            });
            playLetterPop(next % 6);
          }
        }
        return next;
      });
    }, 420);

    return () => clearInterval(interval);
  }, [phase, roster]);

  const statusText =
    phase === 'warmup'
      ? '🎊 20 bạn nhỏ đang khởi động hội xuân...'
      : phase === 'rain'
      ? '🧧 Mưa bao lì xì đỏ! Nhảy lên bắt lì xì nào!'
      : phase === 'golden_chase'
      ? '✨ BAO LÌ XÌ VÀNG ĐẶC BIỆT XUẤT HIỆN! Ai sẽ bắt được đây?!'
      : phase === 'caught'
      ? '🙌 ĐÃ CÓ NGƯỜI BẮT ĐƯỢC BAO LÌ XÌ VÀNG!'
      : '🎉 CHÚC MỪNG NGƯỜI ĐƯỢC CHỌN TRẢ LỜI!';

  return (
    <div className="relative w-full max-w-4xl h-[min(540px,calc(100dvh-160px))] flex flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-[#991b1b] via-[#b91c1c] to-[#7f1d1d] rounded-[2.5rem] border-4 border-amber-300 shadow-[0_0_70px_rgba(245,158,11,0.5)] p-4 sm:p-5 select-none">
      {/* Đèn lồng & cành mai đào hai bên */}
      <motion.div
        className="pointer-events-none absolute top-2 left-5 text-4xl sm:text-5xl origin-top z-10"
        animate={{ rotate: [-9, 9, -9] }}
        transition={{ duration: 2.3, repeat: Infinity, ease: 'easeInOut' }}
        aria-hidden="true"
      >
        🏮
      </motion.div>
      <motion.div
        className="pointer-events-none absolute top-2 right-5 text-4xl sm:text-5xl origin-top z-10"
        animate={{ rotate: [9, -9, 9] }}
        transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
        aria-hidden="true"
      >
        🏮
      </motion.div>
      <div className="pointer-events-none absolute left-2 top-16 text-3xl sm:text-4xl opacity-85" aria-hidden="true">
        🌼🌿
      </div>
      <div className="pointer-events-none absolute right-2 top-16 text-3xl sm:text-4xl opacity-85" aria-hidden="true">
        🌸🌿
      </div>

      {/* Hoa mai, hoa đào & đồng xu vàng rơi */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {petals.map((p) => (
          <motion.span
            key={p.id}
            className="absolute -top-6 text-lg sm:text-2xl"
            style={{ left: `${p.left}%` }}
            animate={{ y: ['0%', '560px'], rotate: [0, 360], x: [0, 18, -18, 0] }}
            transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: 'linear' }}
          >
            {p.glyph}
          </motion.span>
        ))}
      </div>

      {/* Thanh tiêu đề & trạng thái */}
      <div className="relative z-20 flex flex-col items-center gap-1.5">
        <div className="px-5 py-1 rounded-full bg-amber-400 text-rose-950 font-black text-xs sm:text-sm tracking-wider uppercase shadow-lg border-2 border-yellow-100">
          🧧 HỘI XUÂN HÁI LÌ XÌ TẾT • {school.shortCode} · 🎹 Piano Xuân
        </div>
        <div className="px-3.5 py-0.5 rounded-full bg-rose-950/70 text-amber-200 text-xs sm:text-sm font-extrabold border border-amber-300/40">
          {statusText}
        </div>
      </div>

      {/* Khu vực bầu trời: Mưa bao lì xì đỏ & Bao Lì Xì Vàng Đặc Biệt */}
      <div className="relative z-20 w-full flex-1 flex items-center justify-center">
        {(phase === 'warmup' || phase === 'rain') &&
          [12, 24, 38, 50, 62, 75, 88].map((leftPct, i) => (
            <motion.div
              key={i}
              className="absolute text-3xl sm:text-4xl drop-shadow-[0_4px_12px_rgba(251,191,36,0.85)]"
              style={{ left: `${leftPct}%` }}
              animate={{
                y: phase === 'rain' ? [-110, 115] : [-80, 40, -80],
                rotate: [-18, 18, -14],
                scale: [0.9, 1.18, 0.95],
              }}
              transition={{
                duration: phase === 'rain' ? 0.95 + (i % 4) * 0.16 : 1.7 + (i % 3) * 0.25,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              🧧
            </motion.div>
          ))}

        {/* Lời chúc vui nhộn bay lên khi nhân vật bắt được bao lì xì đỏ */}
        <AnimatePresence>
          {phase === 'rain' && wishPopup && (
            <motion.div
              key={wishPopup.id}
              initial={{ opacity: 0, y: 20, scale: 0.7 }}
              animate={{ opacity: 1, y: -26, scale: 1.05 }}
              exit={{ opacity: 0, y: -55 }}
              transition={{ duration: 0.65 }}
              className="absolute px-3 py-1 rounded-full bg-yellow-300 text-rose-950 font-black text-xs sm:text-sm shadow-lg border border-white"
              style={{ left: `${wishPopup.x}%`, transform: 'translateX(-50%)' }}
            >
              {wishPopup.text}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bao Lì Xì Vàng Đặc Biệt bay lượn rượt đuổi rồi hạ xuống đúng tay người thắng */}
        {(phase === 'golden_chase' || phase === 'caught') && (
          <motion.div
            className="absolute flex flex-col items-center"
            animate={{
              left: `${goldenX}%`,
              y: phase === 'caught' ? 45 : [-38, 12, -28],
              scale: phase === 'caught' ? 1.55 : [1.15, 1.35, 1.15],
              rotate: phase === 'caught' ? [0, -10, 10, 0] : [-14, 14, -14],
            }}
            transition={{
              left: { duration: 0.4, ease: 'easeInOut' },
              y: { duration: 0.8, repeat: phase === 'caught' ? 0 : Infinity },
              scale: { duration: 0.7, repeat: phase === 'caught' ? 0 : Infinity },
            }}
            style={{ transform: 'translateX(-50%)' }}
          >
            <div className="relative text-6xl sm:text-7xl drop-shadow-[0_0_38px_#fde047]">
              🧧
              <span className="absolute -top-2 -right-3 text-2xl animate-ping">✨</span>
              <span className="absolute -bottom-1 -left-3 text-xl animate-bounce">🪙</span>
            </div>
            <span className="mt-1 px-3 py-0.5 rounded-full bg-gradient-to-r from-yellow-200 via-amber-300 to-yellow-200 text-rose-950 font-black text-xs shadow-lg border border-white whitespace-nowrap">
              ✨ BAO LÌ XÌ VÀNG ĐẶC BIỆT ✨
            </span>
          </motion.div>
        )}
      </div>

      {/* Sân hội 3 làn với 20 nhân vật chạy nhảy tưng bừng */}
      <div className="relative z-20 w-full h-48 sm:h-52 rounded-3xl bg-gradient-to-t from-amber-500/40 via-rose-950/35 to-transparent border-t-2 border-amber-300/50 overflow-hidden">
        {roster.map((c, idx) => {
          const laneBottom = c.lane === 0 ? 116 : c.lane === 1 ? 62 : 10;
          const laneScale = c.lane === 0 ? 0.82 : c.lane === 1 ? 0.94 : 1.05;
          const isJumping =
            phase === 'caught' || phase === 'revealed'
              ? c.isWinner
              : (tick + idx) % 4 === 0 || phase === 'golden_chase';
          const isWinnerHighlight = (phase === 'caught' || phase === 'revealed') && c.isWinner;

          return (
            <motion.div
              key={c.id}
              className="absolute flex flex-col items-center"
              animate={{
                left: `${positions[idx]}%`,
                bottom: isWinnerHighlight ? 58 : laneBottom,
                y: isJumping ? [0, isWinnerHighlight ? -36 : -22, 0] : [0, -6, 0],
                scale: isWinnerHighlight ? 1.48 : laneScale,
                opacity: (phase === 'caught' || phase === 'revealed') && !c.isWinner ? 0.55 : 1,
              }}
              transition={{
                left: { duration: 0.42, ease: 'easeInOut' },
                bottom: { duration: 0.45 },
                y: {
                  duration: isJumping ? 0.42 : 0.65 + (idx % 4) * 0.12,
                  repeat: Infinity,
                  ease: 'easeInOut',
                },
              }}
              style={{
                transform: 'translateX(-50%)',
                zIndex: isWinnerHighlight ? 60 : 10 + c.lane * 10 + (idx % 5),
              }}
            >
              {isWinnerHighlight && (
                <span className="text-2xl -mb-1 animate-bounce">🧧✨</span>
              )}
              <div
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-br ${c.outfit} border-2 ${
                  isWinnerHighlight
                    ? 'border-yellow-200 ring-4 ring-amber-300 shadow-[0_0_26px_#fde047]'
                    : 'border-white/80 shadow-md'
                } flex items-center justify-center text-xl sm:text-2xl`}
              >
                {c.emoji}
              </div>
              <span
                className={`mt-0.5 px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold whitespace-nowrap shadow ${
                  isWinnerHighlight
                    ? 'bg-amber-300 text-rose-950 ring-2 ring-white'
                    : 'bg-white/95 text-rose-950'
                }`}
              >
                {c.label}
              </span>
            </motion.div>
          );
        })}
      </div>

      {/* Màn chúc mừng người nhận được Bao Lì Xì Vàng */}
      {phase === 'revealed' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.55 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 240, damping: 16 }}
          className="absolute inset-0 z-50 flex items-center justify-center bg-rose-950/65 backdrop-blur-xs p-4"
        >
          <div className="px-8 py-6 rounded-3xl bg-gradient-to-br from-red-600 via-rose-600 to-amber-500 border-4 border-amber-200 text-white text-center shadow-[0_0_75px_rgba(251,191,36,0.95)]">
            <div className="text-4xl mb-1">🧧🎉🪙🎊</div>
            <div className="text-sm sm:text-base font-black uppercase tracking-widest text-amber-200">
              CHÚC MỪNG NGƯỜI NHẬN ĐƯỢC LÌ XÌ TẾT!
            </div>
            <div className="text-3xl sm:text-5xl font-black mt-2 text-yellow-200 drop-shadow-md">
              {targetDisplayText}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
