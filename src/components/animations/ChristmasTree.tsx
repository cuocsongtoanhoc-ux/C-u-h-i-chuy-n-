import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { startChristmasPianoBGM } from '../../utils/pianoGames';
import { playHintSparkle, playMagicWhoosh, playWinnerFanfare } from '../../utils/soundFx';
import { useSchool } from '../../context/SchoolContext';

interface ChristmasTreeProps {
  candidates: string[];
  targetClass: string;
  targetDisplayText: string;
  onComplete: () => void;
}

const NAME_PALETTE = [
  '#fde047', // vàng kim
  '#f9a8d4', // hồng phấn
  '#7dd3fc', // xanh trời
  '#86efac', // xanh lá
  '#fdba74', // cam ấm
  '#d8b4fe', // tím sáng
  '#67e8f9', // ngọc bích
];

const GIFT_STYLES = [
  { body: '#ef4444', ribbon: '#fde047', angle: 0.2, r: 58 },
  { body: '#22c55e', ribbon: '#fef08a', angle: 1.4, r: 44 },
  { body: '#3b82f6', ribbon: '#f9a8d4', angle: 2.5, r: 62 },
  { body: '#f59e0b', ribbon: '#ffffff', angle: 3.7, r: 50 },
  { body: '#ec4899', ribbon: '#fde047', angle: 4.9, r: 56 },
  { body: '#8b5cf6', ribbon: '#67e8f9', angle: 5.7, r: 38 },
];

/**
 * Minigame Cây Thông Noel 3D chuẩn theo clip trên Google Drive:
 * - Cây thông hạt ánh sáng 3D xoắn ốc + dải đèn vàng kim lấp lánh
 * - Ngôi sao 5 cánh vàng rực rỡ trên đỉnh mang tên lớp
 * - Tên từng học sinh bay xoay 3D quanh các tầng cây thông, thắp sáng từng tầng
 * - Hộp quà phát sáng dưới chân cây + pháo hoa + tuyết rơi + kéo xoay 360°
 * - Ghép nhạc nền Piano Noel (Jingle Bells) sôi động
 */
export default function ChristmasTree({
  candidates,
  targetClass,
  targetDisplayText,
  onComplete,
}: ChristmasTreeProps) {
  const { school } = useSchool();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [themeMode, setThemeMode] = useState<'aurora' | 'gold'>('aurora');
  const themeRef = useRef<'aurora' | 'gold'>('aurora');
  themeRef.current = themeMode;

  const [phase, setPhase] = useState<'spinning' | 'locking' | 'revealed'>('spinning');
  const phaseRef = useRef<'spinning' | 'locking' | 'revealed'>('spinning');
  phaseRef.current = phase;

  const dragRef = useRef({ active: false, lastX: 0, extraAngle: 0 });
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Tạo 26 học sinh phân bố theo các tầng cây thông, đảm bảo có học sinh trúng thưởng
  const roster = useMemo(() => {
    const others = candidates.filter((c) => c && c !== targetDisplayText);
    const list: string[] = [];
    for (let i = 0; i < 25; i++) {
      list.push(others[i % Math.max(1, others.length)] || `STT ${String(i + 1).padStart(2, '0')}`);
    }
    const winnerIdx = 12;
    list.splice(winnerIdx, 0, targetDisplayText);
    return { list, winnerIdx };
  }, [candidates, targetDisplayText]);

  // Nhạc nền piano Noel + lịch chuyển pha (~9.5s tổng thời lượng)
  useEffect(() => {
    playMagicWhoosh();
    const stopBGM = startChristmasPianoBGM();
    const timers: ReturnType<typeof setTimeout>[] = [];

    timers.push(
      setTimeout(() => {
        setPhase('locking');
        playHintSparkle();
      }, 6400)
    );

    timers.push(
      setTimeout(() => {
        setPhase('revealed');
        playWinnerFanfare();
      }, 7800)
    );

    timers.push(
      setTimeout(() => {
        onCompleteRef.current();
      }, 9800)
    );

    return () => {
      stopBGM();
      timers.forEach(clearTimeout);
    };
  }, []);

  // Vòng lặp vẽ Canvas 3D 60fps
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 320 hạt ánh sáng xoắn ốc quanh hình nón cây thông
    const treeParticles = Array.from({ length: 320 }, (_, i) => {
      const t = i / 320;
      return {
        t,
        theta0: t * Math.PI * 11.5 + (i % 3) * 0.4,
        rJitter: (Math.sin(i * 12.7) * 0.5 + 0.5) * 16 - 8,
        size: 1.4 + (i % 5) * 0.75,
        hue: i % 4 === 0 ? '#fef08a' : i % 4 === 1 ? '#fbbf24' : i % 4 === 2 ? '#f472b6' : '#38bdf8',
        twinkleOffset: i * 0.37,
      };
    });

    // Tuyết rơi nền
    const snow = Array.from({ length: 65 }, (_, i) => ({
      x: (i * 19.3) % 100,
      y: (i * 31.7) % 100,
      r: 1.1 + (i % 3) * 0.9,
      vy: 12 + (i % 5) * 6,
      vx: ((i % 7) - 3) * 4,
    }));

    // Đom đóm pháo hoa nền
    const bgStars = Array.from({ length: 70 }, (_, i) => ({
      x: (i * 23.7 + 7) % 100,
      y: (i * 17.3 + 5) % 80,
      r: 0.9 + (i % 3) * 0.7,
      phase: i * 0.7,
    }));

    let raf = 0;
    const startMs = performance.now();
    let angle = 0;
    let lastMs = startMs;

    const drawStar = (cx: number, cy: number, outerR: number, innerR: number) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const sx = cx + Math.cos(a) * r;
        const sy = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;
      const elapsed = (now - startMs) / 1000;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const W = Math.max(320, rect.width);
      const H = Math.max(320, rect.height);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Tốc độ xoay 3D mượt (nhanh dần rồi chậm lại khi khóa người thắng)
      const curPhase = phaseRef.current;
      const speed = curPhase === 'spinning' ? 0.95 + Math.sin(elapsed * 1.4) * 0.25 : 0.22;
      angle += dt * speed;
      const totalAngle = angle + dragRef.current.extraAngle;

      // 1. Nền bầu trời đêm Bắc Cực Quang / Vàng Kim
      const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.35, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
      if (themeRef.current === 'gold') {
        bgGrad.addColorStop(0, '#362108');
        bgGrad.addColorStop(0.5, '#190f04');
        bgGrad.addColorStop(1, '#070402');
      } else {
        bgGrad.addColorStop(0, '#1e164a');
        bgGrad.addColorStop(0.5, '#0c102e');
        bgGrad.addColorStop(1, '#040615');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // 2. Sao nền lấp lánh
      bgStars.forEach((st) => {
        const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + st.phase));
        ctx.fillStyle = `rgba(255, 250, 220, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc((st.x / 100) * W, (st.y / 100) * H, st.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Tuyết rơi nhẹ
      snow.forEach((fl) => {
        const sx = (((fl.x / 100) * W + elapsed * fl.vx) % W + W) % W;
        const sy = (((fl.y / 100) * H + elapsed * fl.vy) % H + H) % H;
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.beginPath();
        ctx.arc(sx, sy, fl.r, 0, Math.PI * 2);
        ctx.fill();
      });

      const cx = W * 0.5;
      const topY = H * 0.17;
      const treeH = H * 0.69;
      const maxR = Math.min(W * 0.34, 245);
      const fov = 620;

      // Sóng thắp sáng từng tầng (quét từ đỉnh xuống đáy rồi ngược lại)
      const waveT = (Math.sin(elapsed * 1.9 - Math.PI / 2) + 1) * 0.5;

      // 4. Vẽ dải ruy-băng ánh sáng vàng xoắn ốc 3D liên tục quanh thân cây
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      const ribbonSteps = 180;
      for (let i = 0; i <= ribbonSteps; i++) {
        const t = i / ribbonSteps;
        const r = t * maxR;
        const th = t * Math.PI * 10 + totalAngle;
        const x3 = Math.cos(th) * r;
        const z3 = Math.sin(th) * r;
        const persp = fov / (fov - z3);
        const px = cx + x3 * persp;
        const py = topY + t * treeH + z3 * 0.12;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = themeRef.current === 'gold' ? 'rgba(251, 191, 36, 0.5)' : 'rgba(253, 224, 71, 0.42)';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // 5. Vẽ 320 hạt ánh sáng cây thông 3D
      treeParticles.forEach((p) => {
        const r = Math.max(4, p.t * maxR + p.rJitter);
        const th = p.theta0 + totalAngle;
        const x3 = Math.cos(th) * r;
        const z3 = Math.sin(th) * r;
        const persp = fov / (fov - z3);
        const px = cx + x3 * persp;
        const py = topY + p.t * treeH + z3 * 0.12;
        const depthAlpha = Math.max(0.18, Math.min(1, (z3 / maxR + 1.2) * 0.55));
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 5 + p.twinkleOffset);
        const tierBoost = Math.max(0, 1 - Math.abs(p.t - waveT) * 5);

        ctx.globalAlpha = Math.min(1, depthAlpha * twinkle + tierBoost * 0.4);
        ctx.fillStyle = p.hue;
        ctx.beginPath();
        ctx.arc(px, py, (p.size + tierBoost * 1.4) * persp, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // 6. Chuẩn bị danh sách tên học sinh + hộp quà để sắp xếp theo chiều sâu Z
      interface DrawNode {
        z: number;
        draw: () => void;
      }
      const nodes: DrawNode[] = [];

      // Hộp quà phát sáng ở chân cây thông
      const baseY = topY + treeH + 14;
      GIFT_STYLES.forEach((g, gi) => {
        const th = g.angle + totalAngle * 0.45;
        const x3 = Math.cos(th) * g.r * 1.35;
        const z3 = Math.sin(th) * g.r * 0.8;
        const persp = fov / (fov - z3);
        const gx = cx + x3 * persp;
        const gy = baseY + z3 * 0.16 + Math.sin(elapsed * 3 + gi) * 2.5;
        const sz = 22 * persp;
        nodes.push({
          z: z3,
          draw: () => {
            ctx.save();
            ctx.shadowColor = g.body;
            ctx.shadowBlur = 14;
            ctx.fillStyle = g.body;
            ctx.fillRect(gx - sz / 2, gy - sz / 2, sz, sz * 0.88);
            ctx.fillStyle = g.ribbon;
            ctx.fillRect(gx - sz * 0.1, gy - sz / 2, sz * 0.2, sz * 0.88);
            ctx.fillRect(gx - sz / 2, gy - sz * 0.12, sz, sz * 0.18);
            ctx.restore();
          },
        });
      });

      // 26 tên học sinh xoay 3D quanh cây thông (chữ phát sáng lung linh giống hệt clip Drive)
      roster.list.forEach((name, idx) => {
        const t = 0.08 + (idx / (roster.list.length - 1)) * 0.84;
        const r = Math.max(38, t * maxR * 1.08);
        const th = totalAngle + idx * 1.18;
        const x3 = Math.cos(th) * r;
        const z3 = Math.sin(th) * r;
        const persp = fov / (fov - z3);
        const isWinner = idx === roster.winnerIdx && curPhase !== 'spinning';
        const px = isWinner ? cx + (cx - cx) : cx + x3 * persp;
        const py = topY + t * treeH + z3 * 0.12;
        const depthNorm = (z3 / Math.max(1, r) + 1) * 0.5; // 0 sau .. 1 trước
        const tierLit = Math.max(0, 1 - Math.abs(t - waveT) * 4.5);
        const color = NAME_PALETTE[idx % NAME_PALETTE.length];

        nodes.push({
          z: isWinner ? 999 : z3,
          draw: () => {
            ctx.save();
            const fontSize = isWinner
              ? Math.round(24 * persp)
              : Math.round((11.5 + depthNorm * 6 + tierLit * 2.5) * persp);
            ctx.font = `800 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.globalAlpha = isWinner ? 1 : Math.min(1, 0.34 + depthNorm * 0.66);
            ctx.shadowColor = isWinner ? '#fde047' : color;
            ctx.shadowBlur = isWinner ? 26 : 10 + tierLit * 12;
            ctx.fillStyle = isWinner ? '#fef08a' : tierLit > 0.4 ? '#ffffff' : color;
            ctx.fillText(name, isWinner ? cx : px, py);
            ctx.restore();
          },
        });
      });

      nodes.sort((a, b) => a.z - b.z);
      nodes.forEach((n) => n.draw());

      // 7. Ngôi sao 5 cánh vàng rực rỡ trên đỉnh cây thông mang tên lớp
      ctx.save();
      const starPulse = 1 + Math.sin(elapsed * 4.5) * 0.08;
      const starOuter = 38 * starPulse;
      const starInner = 16 * starPulse;
      const starY = topY - 10;

      // Vầng sáng lớn tỏa từ ngôi sao
      const halo = ctx.createRadialGradient(cx, starY, 4, cx, starY, starOuter * 2.2);
      halo.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      halo.addColorStop(0.4, 'rgba(245, 158, 11, 0.42)');
      halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, starY, starOuter * 2.2, 0, Math.PI * 2);
      ctx.fill();

      drawStar(cx, starY, starOuter, starInner);
      const starGrad = ctx.createLinearGradient(cx, starY - starOuter, cx, starY + starOuter);
      starGrad.addColorStop(0, '#fffbeb');
      starGrad.addColorStop(0.45, '#fde047');
      starGrad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = starGrad;
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 24;
      ctx.fill();

      // Tên lớp / trường sáng trên ngôi sao
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#7c2d12';
      ctx.font = '900 12px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((targetClass || school.shortCode).slice(0, 8), cx, starY + 2);
      ctx.restore();

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [roster, school.shortCode, targetClass]);

  return (
    <div
      className="relative w-full max-w-4xl h-[min(540px,calc(100dvh-160px))] rounded-[2.5rem] border-4 border-amber-300/70 shadow-[0_0_65px_rgba(251,191,36,0.3)] overflow-hidden select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        dragRef.current.active = true;
        dragRef.current.lastX = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        dragRef.current.lastX = e.clientX;
        dragRef.current.extraAngle += dx * 0.01;
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Thanh điều khiển chủ đề (Bắc Cực Quang / Vàng Kim như clip Drive) */}
      <div className="absolute top-3.5 left-4 right-4 z-20 flex items-center justify-between gap-2 flex-wrap pointer-events-none">
        <div className="px-3.5 py-1 rounded-full bg-slate-950/70 border border-amber-300/50 text-amber-200 font-extrabold text-xs sm:text-sm backdrop-blur-md">
          🎄 CÂY THÔNG LỚP EM 3D · 🎹 Piano Noel
        </div>
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setThemeMode('aurora')}
            className={`px-3 py-1 rounded-full text-xs font-extrabold border transition cursor-pointer ${
              themeMode === 'aurora'
                ? 'bg-indigo-500 text-white border-indigo-200'
                : 'bg-slate-950/60 text-slate-200 border-white/20 hover:bg-slate-900'
            }`}
          >
            🌌 Bắc Cực Quang
          </button>
          <button
            type="button"
            onClick={() => setThemeMode('gold')}
            className={`px-3 py-1 rounded-full text-xs font-extrabold border transition cursor-pointer ${
              themeMode === 'gold'
                ? 'bg-amber-400 text-slate-950 border-amber-100'
                : 'bg-slate-950/60 text-amber-100 border-white/20 hover:bg-slate-900'
            }`}
          >
            ✨ Vàng Kim
          </button>
        </div>
      </div>

      {/* Ghi chú tương tác dưới chân cây */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 px-4 py-1 rounded-full bg-slate-950/65 text-amber-100/90 text-xs font-bold border border-white/15 whitespace-nowrap">
        {phase === 'spinning'
          ? '✨ Kéo chuột xoay 360° · Đang thắp sáng từng tầng tìm học sinh may mắn...'
          : phase === 'locking'
          ? '⭐ Ngôi sao đang khóa mục tiêu...'
          : '🎉 Đã chọn được học sinh may mắn!'}
      </div>

      {/* Màn công bố người trúng */}
      {phase === 'revealed' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.55 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 240, damping: 16 }}
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
        >
          <div className="px-8 py-6 rounded-3xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 border-4 border-amber-200 text-white text-center shadow-[0_0_70px_rgba(251,191,36,0.9)]">
            <div className="text-sm sm:text-base font-black uppercase tracking-widest text-amber-100">
              🎄 NGÔI SAO CÂY THÔNG ĐÃ CHỌN 🎄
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
