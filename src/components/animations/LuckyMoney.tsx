import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { playHintSparkle, playLetterPop, playMagicWhoosh, playTick, playWinnerFanfare } from '../../utils/soundFx';
import { useSchool } from '../../context/SchoolContext';

interface LuckyMoneyProps {
  candidates: string[];
  targetDisplayText: string;
  onComplete: () => void;
}

const CHARACTERS = [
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
];

/**
 * Minigame Lì Xì Tết Vui Nhộn:
 * Nhiều nhân vật dễ thương chạy nhảy, tung tăng trong sân hội hoa mai hoa đào
 * và cùng chạy đón bao lì xì bay từ trên trời xuống. Ai nhận được bao lì xì vàng
 * đặc biệt là người được chọn trả lời!
 */
export default function LuckyMoney({
  candidates,
  targetDisplayText,
  onComplete,
}: LuckyMoneyProps) {
  const { school } = useSchool();
  const [phase, setPhase] = useState<'running' | 'catching' | 'revealed'>('running');
  const [positions, setPositions] = useState<number[]>(() =>
    Array.from({ length: CHARACTERS.length }, (_, i) => 6 + i * 9.5)
  );
  const [catcherIdx, setCatcherIdx] = useState(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Chọn 10 nhân vật ứng với 10 học sinh, đảm bảo có học sinh trúng thưởng
  const roster = useMemo(() => {
    const others = candidates.filter((c) => c && c !== targetDisplayText);
    const winnerSlot = 4; // giữa sân khấu để dễ nhìn
    return CHARACTERS.map((ch, i) => ({
      ...ch,
      id: i,
      isWinner: i === winnerSlot,
      label:
        i === winnerSlot
          ? targetDisplayText
          : others[i % Math.max(1, others.length)] || `STT ${String(i + 1).padStart(2, '0')}`,
    }));
  }, [candidates, targetDisplayText]);

  const petals = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        glyph: i % 2 === 0 ? '🌼' : '🌸',
        left: (i * 19 + 4) % 96,
        dur: 4.5 + (i % 4) * 1.1,
        delay: -(i * 0.4),
      })),
    []
  );

  // Nhân vật chạy nhảy vui nhộn & đón bao lì xì
  useEffect(() => {
    playMagicWhoosh();
    const timers: ReturnType<typeof setTimeout>[] = [];
    let tickCount = 0;

    const moveInterval = setInterval(() => {
      tickCount++;
      setCatcherIdx(tickCount % roster.length);
      setPositions((prev) =>
        prev.map((x, idx) => {
          const delta = ((idx * 17 + tickCount * 23) % 24) - 12;
          return Math.min(90, Math.max(7, x + delta));
        })
      );
      if (tickCount % 2 === 0) {
        playLetterPop(tickCount % 6);
      } else {
        playTick(740 + (tickCount % 5) * 60);
      }
    }, 380);

    timers.push(
      setTimeout(() => {
        clearInterval(moveInterval);
        setPhase('catching');
        setCatcherIdx(4);
        // Đưa nhân vật thắng vào giữa sân khấu đón bao lì xì vàng
        setPositions((prev) => prev.map((x, idx) => (idx === 4 ? 50 : x < 50 ? Math.max(6, x - 12) : Math.min(94, x + 12))));
        playHintSparkle();

        timers.push(
          setTimeout(() => {
            setPhase('revealed');
            playWinnerFanfare();
            timers.push(setTimeout(() => onCompleteRef.current(), 2000));
          }, 1250)
        );
      }, 3200)
    );

    return () => {
      clearInterval(moveInterval);
      timers.forEach(clearTimeout);
    };
  }, [roster.length]);

  return (
    <div className="relative w-full max-w-4xl h-[min(520px,calc(100dvh-170px))] flex flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-[#991b1b] via-[#b91c1c] to-[#7f1d1d] rounded-[2.5rem] border-4 border-amber-300 shadow-[0_0_65px_rgba(245,158,11,0.45)] p-4 sm:p-6 select-none">
      {/* Đèn lồng treo hai bên */}
      <motion.div
        className="pointer-events-none absolute top-2 left-6 text-4xl sm:text-5xl origin-top"
        animate={{ rotate: [-8, 8, -8] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        aria-hidden="true"
      >
        🏮
      </motion.div>
      <motion.div
        className="pointer-events-none absolute top-2 right-6 text-4xl sm:text-5xl origin-top"
        animate={{ rotate: [8, -8, 8] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        aria-hidden="true"
      >
        🏮
      </motion.div>

      {/* Hoa mai, hoa đào rơi lả tả */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {petals.map((p) => (
          <motion.span
            key={p.id}
            className="absolute -top-6 text-xl sm:text-2xl"
            style={{ left: `${p.left}%` }}
            animate={{ y: ['0%', '540px'], rotate: [0, 360], x: [0, 20, -16, 0] }}
            transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: 'linear' }}
          >
            {p.glyph}
          </motion.span>
        ))}
      </div>

      {/* Tiêu đề Tết */}
      <div className="relative z-20 px-5 py-1.5 rounded-full bg-amber-400 text-rose-950 font-black text-xs sm:text-sm tracking-wider uppercase shadow-lg border-2 border-yellow-100">
        🧧 HÁI LÌ XÌ TẾT MAY MẮN • {school.shortCode} 🧧
      </div>

      {/* Bao lì xì bay rơi từ trên xuống */}
      <div className="relative z-20 w-full flex-1 flex items-center justify-center">
        {phase === 'running' &&
          [18, 35, 52, 68, 82].map((leftPct, i) => (
            <motion.div
              key={i}
              className="absolute text-3xl sm:text-4xl drop-shadow-[0_4px_12px_rgba(251,191,36,0.85)]"
              style={{ left: `${leftPct}%` }}
              animate={{
                y: [-120, 90],
                rotate: [-16, 16, -12],
                scale: [0.9, 1.15, 0.95],
              }}
              transition={{ duration: 1.1 + i * 0.18, repeat: Infinity, ease: 'easeInOut' }}
            >
              🧧
            </motion.div>
          ))}

        {/* Bao lì xì vàng đặc biệt hạ xuống đúng tay người thắng */}
        {phase !== 'running' && (
          <motion.div
            initial={{ y: -150, scale: 0.6, rotate: -20 }}
            animate={{ y: 20, scale: 1.5, rotate: [0, -8, 8, 0] }}
            transition={{ type: 'spring', stiffness: 180, damping: 14 }}
            className="flex flex-col items-center"
          >
            <div className="relative text-6xl sm:text-7xl drop-shadow-[0_0_32px_#fde047]">
              🧧
              <span className="absolute -top-2 -right-3 text-2xl animate-ping">✨</span>
            </div>
            <span className="mt-1 px-3 py-0.5 rounded-full bg-amber-300 text-rose-950 font-black text-xs shadow">
              LÌ XÌ ĐẶC BIỆT!
            </span>
          </motion.div>
        )}
      </div>

      {/* Sân chạy của các nhân vật dễ thương */}
      <div className="relative z-20 w-full h-36 sm:h-40 rounded-3xl bg-gradient-to-t from-amber-500/35 via-rose-950/30 to-transparent border-t-2 border-amber-300/40 overflow-hidden">
        {roster.map((c, idx) => {
          const isJumping = phase === 'running' ? idx === catcherIdx : c.isWinner;
          return (
            <motion.div
              key={c.id}
              className="absolute bottom-2 flex flex-col items-center"
              animate={{
                left: `${positions[idx]}%`,
                y: isJumping ? [-2, -34, -4] : [0, -10, 0],
                scale: phase !== 'running' && c.isWinner ? 1.32 : 1,
                opacity: phase !== 'running' && !c.isWinner ? 0.55 : 1,
              }}
              transition={{
                left: { duration: 0.45, ease: 'easeInOut' },
                y: { duration: isJumping ? 0.45 : 0.7 + (idx % 3) * 0.15, repeat: Infinity },
              }}
              style={{ transform: 'translateX(-50%)', zIndex: c.isWinner ? 40 : 10 + idx }}
            >
              {/* Biểu tượng lì xì trên tay khi bắt được */}
              {phase !== 'running' && c.isWinner && (
                <span className="text-2xl -mb-1 animate-bounce">🧧</span>
              )}
              <div
                className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br ${c.outfit} border-2 ${
                  c.isWinner && phase !== 'running'
                    ? 'border-yellow-200 ring-4 ring-amber-300 shadow-[0_0_24px_#fde047]'
                    : 'border-white/75 shadow-md'
                } flex items-center justify-center text-2xl sm:text-3xl`}
              >
                {c.emoji}
              </div>
              <span
                className={`mt-1 px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-extrabold whitespace-nowrap shadow ${
                  c.isWinner && phase !== 'running'
                    ? 'bg-amber-300 text-rose-950'
                    : 'bg-white/95 text-rose-950'
                }`}
              >
                {c.label}
              </span>
            </motion.div>
          );
        })}
      </div>

      {/* Màn chúc mừng người nhận được Bao Lì Xì */}
      {phase === 'revealed' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.55 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 250, damping: 16 }}
          className="absolute inset-0 z-50 flex items-center justify-center bg-rose-950/70 backdrop-blur-xs p-4"
        >
          <div className="px-8 py-6 rounded-3xl bg-gradient-to-br from-red-600 via-rose-600 to-amber-500 border-4 border-amber-200 text-white text-center shadow-[0_0_70px_rgba(251,191,36,0.9)]">
            <div className="text-4xl mb-1">🧧🎉🎊</div>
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
