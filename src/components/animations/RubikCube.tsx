import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { playHintSparkle, playMagicWhoosh, playTick, playWinnerFanfare } from '../../utils/soundFx';
import { useSchool } from '../../context/SchoolContext';

interface RubikCubeProps {
  candidates: string[];
  targetDisplayText: string;
  onComplete: () => void;
}

const FACE_COLORS = [
  'bg-gradient-to-br from-rose-500 to-red-600 text-white',       // Front - Red
  'bg-gradient-to-br from-orange-400 to-orange-600 text-white',  // Right - Orange
  'bg-gradient-to-br from-yellow-300 to-amber-400 text-slate-950', // Top - Yellow
  'bg-gradient-to-br from-emerald-400 to-green-600 text-white',  // Left - Green
  'bg-gradient-to-br from-sky-400 to-blue-600 text-white',       // Back - Blue
  'bg-gradient-to-br from-slate-100 to-slate-200 text-slate-900', // Bottom - White
];

/**
 * Minigame Khối Rubik 3D May Mắn (dựa theo clip Rubik gọi tên ngẫu nhiên):
 * Khối Rubik 3×3 xoay 3D mạnh mẽ, các ô màu chứa tên học sinh đảo liên tục,
 * rồi dừng chính xác tại "Ô sáng may mắn" ở chính giữa mặt trước.
 */
export default function RubikCube({
  candidates,
  targetDisplayText,
  onComplete,
}: RubikCubeProps) {
  const { school } = useSchool();
  const [rot, setRot] = useState({ x: -24, y: 32, z: 0 });
  const [scrambleTick, setScrambleTick] = useState(0);
  const [phase, setPhase] = useState<'spinning' | 'locking' | 'revealed'>('spinning');
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const pool = useMemo(() => {
    const clean = candidates.filter(Boolean);
    return clean.length > 0
      ? clean
      : Array.from({ length: 18 }, (_, i) => `STT ${String(i + 1).padStart(2, '0')}`);
  }, [candidates]);

  const getCellLabel = (faceIdx: number, cellIdx: number) => {
    // Mặt trước (faceIdx === 0), ô trung tâm (cellIdx === 4) khi khóa/công bố luôn là người trúng
    if (faceIdx === 0 && cellIdx === 4 && phase !== 'spinning') {
      return targetDisplayText;
    }
    const idx = (faceIdx * 9 + cellIdx + scrambleTick * 5) % pool.length;
    return pool[idx];
  };

  useEffect(() => {
    playMagicWhoosh();
    const timers: ReturnType<typeof setTimeout>[] = [];
    let step = 0;

    const spinInterval = setInterval(() => {
      step++;
      setScrambleTick((t) => t + 1);
      setRot({
        x: -25 + step * 52,
        y: 30 + step * 76,
        z: (step % 2 === 0 ? 1 : -1) * 14,
      });
      playTick(560 + (step % 6) * 85);
    }, 220);

    timers.push(
      setTimeout(() => {
        clearInterval(spinInterval);
        setPhase('locking');
        // Quay mặt trước hướng thẳng về khán giả, hơi nghiêng 3D đẹp mắt
        setRot({ x: -12, y: 14, z: 0 });
        playHintSparkle();

        timers.push(
          setTimeout(() => {
            setPhase('revealed');
            playWinnerFanfare();
            timers.push(setTimeout(() => onCompleteRef.current(), 1900));
          }, 1150)
        );
      }, 3100)
    );

    return () => {
      clearInterval(spinInterval);
      timers.forEach(clearTimeout);
    };
  }, []);

  const half = 114; // nửa cạnh khối lập phương (228px)
  const faceTransforms = [
    `rotateY(0deg) translateZ(${half}px)`,
    `rotateY(90deg) translateZ(${half}px)`,
    `rotateX(90deg) translateZ(${half}px)`,
    `rotateY(-90deg) translateZ(${half}px)`,
    `rotateY(180deg) translateZ(${half}px)`,
    `rotateX(-90deg) translateZ(${half}px)`,
  ];

  return (
    <div className="relative w-full max-w-4xl h-[min(520px,calc(100dvh-170px))] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#0c1439] via-[#172554] to-[#0f172a] rounded-[2.5rem] border-4 border-sky-400/60 shadow-[0_0_60px_rgba(56,189,248,0.28)] p-6 select-none">
      {/* Hào quang nền */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.22)_0%,transparent_65%)]" />

      {/* Tiêu đề */}
      <div className="absolute top-4 px-5 py-1.5 rounded-full bg-sky-950/80 border border-sky-400/60 text-sky-200 font-extrabold text-xs sm:text-sm tracking-wider uppercase backdrop-blur-md">
        🧊 KHỐI RUBIK 3D MAY MẮN • {school.shortCode}
      </div>

      {/* Khối Rubik 3D */}
      <div className="relative flex items-center justify-center mt-4" style={{ perspective: '950px' }}>
        <div
          className="relative w-[228px] h-[228px] transition-transform duration-300 ease-out"
          style={{
            transformStyle: 'preserve-3d',
            transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg) rotateZ(${rot.z}deg)`,
          }}
        >
          {faceTransforms.map((tf, fIdx) => (
            <div
              key={fIdx}
              className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-1.5 p-2 rounded-2xl bg-slate-950 border-2 border-slate-800 shadow-[inset_0_0_16px_rgba(0,0,0,0.8)]"
              style={{ transform: tf, backfaceVisibility: 'hidden' }}
            >
              {Array.from({ length: 9 }, (_, cIdx) => {
                const isLuckyTile = fIdx === 0 && cIdx === 4;
                const colorClass = FACE_COLORS[(fIdx + (phase === 'spinning' ? (cIdx + scrambleTick) % 6 : 0)) % FACE_COLORS.length];
                const label = getCellLabel(fIdx, cIdx);
                return (
                  <div
                    key={cIdx}
                    className={`relative rounded-xl flex items-center justify-center p-1 text-center font-black text-[10px] sm:text-[11px] leading-tight shadow-[inset_0_2px_4px_rgba(255,255,255,0.45),0_2px_4px_rgba(0,0,0,0.4)] overflow-hidden ${colorClass} ${
                      isLuckyTile
                        ? 'ring-4 ring-cyan-300 shadow-[0_0_26px_rgba(34,211,238,0.95)] scale-[1.05] z-10'
                        : ''
                    }`}
                  >
                    <span className="line-clamp-2 break-words drop-shadow-xs">{label}</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Ghi chú trạng thái */}
      <p className="mt-7 text-xs sm:text-sm font-bold text-sky-200/90 tracking-wide">
        {phase === 'spinning'
          ? '🔄 Đang xoay & đảo khối Rubik 3D...'
          : phase === 'locking'
          ? '✨ Đang khóa Ô Sáng May Mắn...'
          : '🎉 Đã tìm thấy Ô May Mắn!'}
      </p>

      {/* Thẻ công bố Ô May Mắn (giống clip TikTok) */}
      {phase === 'revealed' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.55, rotate: -6 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 250, damping: 16 }}
          className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <div className="px-8 py-6 rounded-3xl bg-gradient-to-br from-orange-500 via-rose-500 to-amber-500 border-4 border-amber-200 text-white text-center shadow-[0_0_65px_rgba(249,115,22,0.85)]">
            <div className="text-sm sm:text-base font-black uppercase tracking-widest text-amber-100">
              🧊 Ô MAY MẮN RUBIK!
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
