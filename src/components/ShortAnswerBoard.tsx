import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Lightbulb } from 'lucide-react';
import { splitAnswerToWords } from '../utils/shortAnswer';
import { playLetterPop, playTypeKey } from '../utils/soundFx';

export const MAX_SHORT_ANSWER_HINTS = 3;

const TILE_COLORS = [
  'from-pink-500 to-rose-600',
  'from-amber-400 to-orange-500',
  'from-emerald-400 to-teal-600',
  'from-sky-400 to-blue-600',
  'from-violet-500 to-purple-700',
  'from-fuchsia-500 to-pink-600',
];

interface ShortAnswerBoardProps {
  answer: string;
  revealed: boolean;
  isLocking: boolean;
  lockingPhase: number;
  isCorrect: boolean;
  hintCount: number;
  typed: string;
  enableSpring: boolean;
  onTypedChange: (value: string) => void;
  onHint: () => void;
  onSubmit: () => void;
}

/** Bảng đáp án cho câu hỏi trả lời ngắn: ô chữ nhiều màu, gợi ý, lật chữ khi công bố. */
export default function ShortAnswerBoard({
  answer,
  revealed,
  isLocking,
  lockingPhase,
  isCorrect,
  hintCount,
  typed,
  enableSpring,
  onTypedChange,
  onHint,
  onSubmit,
}: ShortAnswerBoardProps) {
  const words = splitAnswerToWords(answer);
  const totalChars = words.reduce((n, w) => n + w.length, 0);
  const maxHints = Math.min(MAX_SHORT_ANSWER_HINTS, Math.max(0, totalChars - 1));
  const timers = useRef<number[]>([]);

  // Lật chữ lần lượt kèm âm "pop" tăng dần
  useEffect(() => {
    if (!revealed) return;
    const stagger = Math.min(160, 1400 / Math.max(1, totalChars));
    for (let i = 0; i < totalChars; i++) {
      timers.current.push(window.setTimeout(() => playLetterPop(i), 350 + i * stagger));
    }
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
  }, [revealed, totalChars]);

  let flat = -1;
  return (
    <div className="flex flex-col items-center gap-4 sm:gap-5 py-1">
      <p className="text-xs sm:text-sm font-bold uppercase tracking-widest opacity-80">
        ✍️ Đáp án gồm {words.length} từ · {totalChars} ký tự
      </p>

      <div className="flex flex-wrap justify-center gap-x-6 gap-y-3" aria-live="polite">
        {words.map((word, wi) => (
          <div key={wi} className="flex gap-1.5 sm:gap-2">
            {word.map((ch, ci) => {
              flat += 1;
              const idx = flat;
              const show = revealed || idx < hintCount;
              const lockColor = isLocking ? (idx + lockingPhase) % TILE_COLORS.length : idx % TILE_COLORS.length;
              return (
                <motion.div
                  key={`${wi}-${ci}-${show ? 'v' : 'h'}`}
                  initial={enableSpring ? { opacity: 0, y: 24, rotateX: show && revealed ? 90 : 0, scale: 0.7 } : false}
                  animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
                  transition={{
                    delay: enableSpring ? (revealed ? 0.35 + idx * 0.07 : idx * 0.04) : 0,
                    type: 'spring',
                    stiffness: 240,
                    damping: 16,
                  }}
                  className={`${!revealed && enableSpring ? 'vts-tile-wiggle' : ''}`}
                  style={{ animationDelay: `${(idx % 5) * 0.2}s`, perspective: 500 }}
                >
                  <div
                    className={`w-[clamp(2.25rem,5vw,3.75rem)] h-[clamp(2.9rem,6.4vw,4.75rem)] rounded-xl sm:rounded-2xl bg-gradient-to-b ${
                      revealed
                        ? isCorrect
                          ? 'from-emerald-400 to-green-600 ring-4 ring-emerald-200'
                          : 'from-amber-400 to-orange-600 ring-4 ring-amber-200'
                        : TILE_COLORS[lockColor]
                    } text-white flex items-center justify-center font-black text-[clamp(1.4rem,3.4vw,2.6rem)] shadow-[0_6px_0_rgba(0,0,0,0.25),inset_0_2px_3px_rgba(255,255,255,0.6)] border-2 border-white/60 ${
                      show ? '' : 'opacity-95'
                    }`}
                  >
                    {show ? ch.toUpperCase() : <span className="animate-pulse">?</span>}
                  </div>
                </motion.div>
              );
            })}
          </div>
        ))}
      </div>

      {!revealed && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full max-w-2xl">
          <input
            type="text"
            value={typed}
            disabled={isLocking}
            onChange={(e) => {
              playTypeKey();
              onTypedChange(e.target.value);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') {
                e.preventDefault();
                onSubmit();
              }
            }}
            aria-label="Ghi lại câu trả lời của học sinh"
            placeholder="Ghi lại câu trả lời của học sinh rồi nhấn Enter..."
            className="flex-1 min-w-[220px] px-4 py-3 rounded-2xl border-[3px] border-fuchsia-300 bg-white/95 text-slate-900 text-base sm:text-lg font-bold shadow-md focus:outline-none focus:ring-4 focus:ring-fuchsia-400/60"
          />
          <button
            type="button"
            onClick={onHint}
            disabled={isLocking || hintCount >= maxHints}
            className="px-4 py-3 rounded-2xl bg-gradient-to-r from-yellow-400 to-amber-500 text-amber-950 font-black text-sm sm:text-base flex items-center gap-1.5 shadow-md transition hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100 cursor-pointer"
          >
            <Lightbulb size={18} aria-hidden="true" /> Gợi ý ({hintCount}/{maxHints})
          </button>
        </div>
      )}

      {revealed && typed.trim() && (
        <p className="text-sm sm:text-base font-bold opacity-90">
          Câu trả lời đã ghi: “{typed.trim()}” {isCorrect ? '✅' : '❌'}
        </p>
      )}
    </div>
  );
}
