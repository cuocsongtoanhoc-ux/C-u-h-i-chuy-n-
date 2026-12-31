import { useEffect, useState, useRef } from 'react';
import { motion } from 'motion/react';
import { playTick, playWinnerFanfare } from '../../utils/soundFx';
import { useSchool } from '../../context/SchoolContext';

interface SlotProps {
  candidateClasses?: string[];
  targetClass: string;
  targetSTTorName: string;
  onComplete: () => void;
}

const SAMPLE_CLASSES = [
  '10A1', '10A2', '10A3', '10A5', '10A8', '10A11',
  '11A1', '11A2', '11A4', '11A7', '11A9', '11A11',
  '12A1', '12A3', '12A6', '12A8', '12A10', '12A12',
];

function extractGradeLabel(className: string, fallbackCode: string): string {
  const m = className.trim().match(/^(\d{1,2})/);
  if (m) return `Khối ${m[1]}`;
  return fallbackCode || 'Toàn trường';
}

export default function SlotMachine({
  candidateClasses = SAMPLE_CLASSES,
  targetClass,
  targetSTTorName,
  onComplete,
}: SlotProps) {
  const { school } = useSchool();
  const [reel1Spinning, setReel1Spinning] = useState(true);
  const [reel2Spinning, setReel2Spinning] = useState(true);
  const [reel3Spinning, setReel3Spinning] = useState(true);

  const classesPool = candidateClasses.length > 0 ? candidateClasses : [targetClass || '10A1'];
  const gradesPool = Array.from(
    new Set(classesPool.map((c) => extractGradeLabel(c, school.shortCode)))
  );
  const targetGrade = extractGradeLabel(targetClass, school.shortCode);

  const [displayGrade, setDisplayGrade] = useState(gradesPool[0] || targetGrade);
  const [displayClass, setDisplayClass] = useState(classesPool[0] || targetClass || '10A1');
  const [displaySTT, setDisplaySTT] = useState('STT 01');
  const [isJackpot, setIsJackpot] = useState(false);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Single-run timer lifecycle (never restarts when individual reels stop!)
  useEffect(() => {
    let r1Active = true;
    let r2Active = true;
    let r3Active = true;

    const reel1Interval = setInterval(() => {
      if (!r1Active) return;
      const randGrade = gradesPool[Math.floor(Math.random() * gradesPool.length)];
      setDisplayGrade(randGrade);
    }, 85);

    const reel2Interval = setInterval(() => {
      if (!r2Active) return;
      const randCls = classesPool[Math.floor(Math.random() * classesPool.length)];
      setDisplayClass(randCls);
      playTick(600 + Math.random() * 180);
    }, 80);

    const reel3Interval = setInterval(() => {
      if (!r3Active) return;
      const randNum = Math.floor(Math.random() * 40) + 1;
      setDisplaySTT(
        targetSTTorName.includes('STT') || !isNaN(Number(targetSTTorName))
          ? `STT ${randNum < 10 ? '0' + randNum : randNum}`
          : `Học sinh #${randNum}`
      );
    }, 75);

    // Stop Reel 1 (Grade) at 1.8s
    const stopReel1Timeout = setTimeout(() => {
      r1Active = false;
      clearInterval(reel1Interval);
      setReel1Spinning(false);
      setDisplayGrade(targetGrade);
      playTick(320);
    }, 1800);

    // Stop Reel 2 (Class) at 3.2s
    const stopReel2Timeout = setTimeout(() => {
      r2Active = false;
      clearInterval(reel2Interval);
      setReel2Spinning(false);
      setDisplayClass(targetClass);
      playTick(280);
    }, 3200);

    let finishTimeout: ReturnType<typeof setTimeout> | null = null;
    // Stop Reel 3 (STT / Student Name) at 4.7s
    const stopReel3Timeout = setTimeout(() => {
      r3Active = false;
      clearInterval(reel3Interval);
      setReel3Spinning(false);
      setDisplaySTT(targetSTTorName);
      setIsJackpot(true);
      playWinnerFanfare();

      finishTimeout = setTimeout(() => {
        onCompleteRef.current();
      }, 1500);
    }, 4700);

    return () => {
      clearInterval(reel1Interval);
      clearInterval(reel2Interval);
      clearInterval(reel3Interval);
      clearTimeout(stopReel1Timeout);
      clearTimeout(stopReel2Timeout);
      clearTimeout(stopReel3Timeout);
      if (finishTimeout) clearTimeout(finishTimeout);
    };
  }, [targetGrade, targetClass, targetSTTorName]);

  return (
    <div className="flex flex-col items-center select-none w-full max-w-4xl">
      {/* Vegas 3-Reel Machine Cabinet */}
      <div className="relative w-full max-w-3xl bg-gradient-to-b from-amber-500 via-rose-600 to-indigo-950 p-5 sm:p-7 rounded-[2.5rem] shadow-[0_20px_60px_rgba(0,0,0,0.5)] border-8 border-yellow-400">
        {/* Flashing Marquee Bulbs */}
        <div className="flex justify-between items-center mb-4 px-4">
          {Array.from({ length: 9 }).map((_, i) => (
            <div
              key={i}
              className={`w-3.5 h-3.5 rounded-full border border-yellow-100 ${
                i % 2 === 0 ? 'bg-yellow-300 animate-ping' : 'bg-amber-100 animate-pulse'
              } shadow-[0_0_10px_#fef08a]`}
            />
          ))}
        </div>

        {/* Machine Header */}
        <div className="text-center mb-5">
          <span className="inline-block px-6 sm:px-8 py-1.5 rounded-full bg-slate-900 border-2 border-yellow-300 shadow-inner">
            <h2 className="text-xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-200 to-yellow-400 tracking-widest uppercase">
              🎰 {school.shortCode} JACKPOT 777 🎰
            </h2>
          </span>
        </div>

        {/* 3 Spinning Reels Display */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 bg-slate-900 p-4 sm:p-5 rounded-3xl border-4 border-yellow-500 shadow-2xl relative overflow-hidden">
          {/* Reel 1: GRADE */}
          <div className="relative bg-gradient-to-b from-slate-800 via-white to-slate-800 rounded-2xl p-4 text-center border-2 border-yellow-300 shadow-inner min-h-[132px] sm:min-h-[152px] flex flex-col justify-center items-center overflow-hidden">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Trục 1 · Khối
            </span>
            <div
              className={`text-2xl sm:text-3xl font-black text-amber-700 transition-transform ${
                reel1Spinning ? 'blur-[1px] scale-105' : 'scale-100'
              }`}
            >
              {displayGrade}
            </div>
            {!reel1Spinning && (
              <span className="mt-2 text-xs font-bold px-3 py-0.5 rounded-full bg-emerald-500 text-white">
                ĐÃ KHÓA
              </span>
            )}
          </div>

          {/* Reel 2: CLASS */}
          <div className="relative bg-gradient-to-b from-slate-800 via-white to-slate-800 rounded-2xl p-4 text-center border-2 border-yellow-300 shadow-inner min-h-[132px] sm:min-h-[152px] flex flex-col justify-center items-center overflow-hidden">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Trục 2 · Lớp
            </span>
            <div
              className={`text-3xl sm:text-4xl font-black text-indigo-950 transition-transform ${
                reel2Spinning ? 'blur-[1px] scale-105' : 'scale-100'
              }`}
            >
              {displayClass}
            </div>
            {!reel2Spinning && (
              <span className="mt-2 text-xs font-bold px-3 py-0.5 rounded-full bg-emerald-500 text-white">
                ĐÃ KHÓA
              </span>
            )}
          </div>

          {/* Reel 3: STT OR STUDENT NAME */}
          <div className="relative bg-gradient-to-b from-slate-800 via-white to-slate-800 rounded-2xl p-4 text-center border-2 border-yellow-300 shadow-inner min-h-[132px] sm:min-h-[152px] flex flex-col justify-center items-center overflow-hidden">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Trục 3 · STT / Tên
            </span>
            <div
              className={`text-xl sm:text-3xl font-black text-rose-600 transition-transform break-words leading-tight ${
                reel3Spinning ? 'blur-[1px] scale-105' : 'scale-100'
              }`}
            >
              {displaySTT}
            </div>
            {!reel3Spinning && (
              <span className="mt-2 text-xs font-bold px-3 py-0.5 rounded-full bg-emerald-500 text-white">
                ĐÃ KHÓA
              </span>
            )}
          </div>
        </div>

        {/* Win Light Banner */}
        <div className="mt-5 text-center">
          {isJackpot ? (
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: [1, 1.06, 1], opacity: 1 }}
              transition={{ repeat: Infinity, duration: 0.9 }}
              className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-yellow-400 to-amber-500 text-slate-900 font-black text-xl sm:text-2xl tracking-wider shadow-lg border-2 border-white"
            >
              🌟 TRÚNG JACKPOT 777! 🌟
            </motion.div>
          ) : (
            <div className="text-yellow-200 font-bold text-base sm:text-lg animate-pulse tracking-wide">
              3 trục số đang cuộn tốc độ cao tìm người may mắn...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
