import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { startRubikPianoBGM } from '../../utils/pianoGames';
import { playHintSparkle, playMagicWhoosh, playTick, playWinnerFanfare } from '../../utils/soundFx';
import { useSchool } from '../../context/SchoolContext';

interface RubikCubeProps {
  candidates: string[];
  targetDisplayText: string;
  onComplete: () => void;
}

type Vec3 = [number, number, number];
type Axis = 'x' | 'y' | 'z';

interface Sticker {
  normal: Vec3; // hướng mặt ban đầu
  color: string;
  textColor: string;
  label: string;
  isLucky?: boolean;
}

interface Cubie {
  pos: Vec3; // tọa độ {-1, 0, 1}
  stickers: Sticker[];
}

const STICKER_PALETTE: Record<string, { color: string; text: string }> = {
  '+z': { color: '#ef4444', text: '#ffffff' }, // Đỏ (Trước)
  '-z': { color: '#f97316', text: '#ffffff' }, // Cam (Sau)
  '-y': { color: '#f8fafc', text: '#0f172a' }, // Trắng (Trên)
  '+y': { color: '#facc15', text: '#0f172a' }, // Vàng (Dưới)
  '+x': { color: '#22c55e', text: '#ffffff' }, // Xanh lá (Phải)
  '-x': { color: '#2563eb', text: '#ffffff' }, // Xanh dương (Trái)
};

function rotVec(v: Vec3, axis: Axis, rad: number): Vec3 {
  const [x, y, z] = v;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  if (axis === 'x') return [x, y * c - z * s, y * s + z * c];
  if (axis === 'y') return [x * c + z * s, y, -x * s + z * c];
  return [x * c - y * s, x * s + y * c, z];
}

function snapVec(v: Vec3): Vec3 {
  return [Math.round(v[0]), Math.round(v[1]), Math.round(v[2])];
}

function shortenLabel(raw: string): string {
  const clean = raw.replace(/^Lớp\s+/i, '').replace(/Học sinh có\s+/i, '').trim();
  if (clean.length <= 10) return clean;
  const parts = clean.split(/[\s·-]+/).filter(Boolean);
  return parts[parts.length - 1] || clean.slice(0, 9);
}

function getInitials(raw: string): string {
  const clean = raw.replace(/^Lớp\s+/i, '').replace(/Học sinh có\s+/i, '').trim();
  const numMatch = clean.match(/\d+/);
  const words = clean.split(/[\s·-]+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase();
  }
  return numMatch ? numMatch[0].slice(0, 3) : clean.slice(0, 2).toUpperCase();
}

/**
 * Minigame Khối Rubik 3D 27 khối con (3×3×3) chuẩn như clip trên Google Drive:
 * - Từng tầng Rubik xoay vật lý 90° thực sự (U, D, L, R, F, B) kèm âm thanh click
 * - Mỗi ô màu mang tên học sinh, có khung viền neon cầu vồng "Ô Sáng May Mắn"
 * - Khi dừng, học sinh may mắn nằm đúng trong Ô Sáng May Mắn và bật ra thẻ cam "🧊 Ô may mắn!"
 * - Ghép nhạc nền Piano Rubik sôi động
 */
export default function RubikCube({
  candidates,
  targetDisplayText,
  onComplete,
}: RubikCubeProps) {
  const { school } = useSchool();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<'twisting' | 'locking' | 'revealed'>('twisting');
  const phaseRef = useRef<'twisting' | 'locking' | 'revealed'>('twisting');
  phaseRef.current = phase;

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const pool = useMemo(() => {
    const clean = candidates.filter((c) => c && c !== targetDisplayText).map(shortenLabel);
    return clean.length > 0
      ? clean
      : Array.from({ length: 24 }, (_, i) => `STT ${String(i + 1).padStart(2, '0')}`);
  }, [candidates, targetDisplayText]);

  const winnerShort = useMemo(() => shortenLabel(targetDisplayText), [targetDisplayText]);
  const winnerBadge = useMemo(() => getInitials(targetDisplayText), [targetDisplayText]);

  // Nhạc nền piano Rubik + chuyển pha (~9.2s)
  useEffect(() => {
    playMagicWhoosh();
    const stopBGM = startRubikPianoBGM();
    const timers: ReturnType<typeof setTimeout>[] = [];

    timers.push(
      setTimeout(() => {
        setPhase('locking');
        playHintSparkle();
      }, 6100)
    );

    timers.push(
      setTimeout(() => {
        setPhase('revealed');
        playWinnerFanfare();
      }, 7400)
    );

    timers.push(
      setTimeout(() => {
        onCompleteRef.current();
      }, 9400)
    );

    return () => {
      stopBGM();
      timers.forEach(clearTimeout);
    };
  }, []);

  // Mô phỏng 27 khối con Rubik 3D thực thụ trên Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Khởi tạo 27 khối con (cubies)
    const cubies: Cubie[] = [];
    let labelIdx = 0;
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const stickers: Sticker[] = [];
          const dirs: Array<[boolean, Vec3, string]> = [
            [z === 1, [0, 0, 1], '+z'],
            [z === -1, [0, 0, -1], '-z'],
            [y === -1, [0, -1, 0], '-y'],
            [y === 1, [0, 1, 0], '+y'],
            [x === 1, [1, 0, 0], '+x'],
            [x === -1, [-1, 0, 0], '-x'],
          ];
          dirs.forEach(([cond, normal, key]) => {
            if (!cond) return;
            const pal = STICKER_PALETTE[key];
            stickers.push({
              normal,
              color: pal.color,
              textColor: pal.text,
              label: pool[labelIdx++ % pool.length],
            });
          });
          cubies.push({ pos: [x, y, z], stickers });
        }
      }
    }

    // Lịch 14 lượt xoay tầng 90° thực sự (U, R, F, L, D, B)
    const moves: Array<{ axis: Axis; layer: number; dir: 1 | -1; dur: number }> = [
      { axis: 'y', layer: -1, dir: 1, dur: 0.36 },
      { axis: 'x', layer: 1, dir: -1, dur: 0.35 },
      { axis: 'z', layer: 1, dir: 1, dur: 0.34 },
      { axis: 'y', layer: 1, dir: -1, dur: 0.33 },
      { axis: 'x', layer: -1, dir: 1, dur: 0.32 },
      { axis: 'z', layer: -1, dir: -1, dur: 0.32 },
      { axis: 'y', layer: -1, dir: -1, dur: 0.34 },
      { axis: 'x', layer: 1, dir: 1, dur: 0.36 },
      { axis: 'z', layer: 1, dir: -1, dur: 0.38 },
      { axis: 'y', layer: 0, dir: 1, dur: 0.42 },
      { axis: 'x', layer: 0, dir: -1, dur: 0.45 },
      { axis: 'y', layer: -1, dir: 1, dur: 0.52 },
      { axis: 'x', layer: 1, dir: -1, dur: 0.58 },
      { axis: 'z', layer: 1, dir: 1, dur: 0.68 },
    ];

    let moveIdx = 0;
    let moveElapsed = 0;
    let winnerStamped = false;
    let lastMs = performance.now();
    const startMs = lastMs;
    let raf = 0;

    // Góc xoay camera toàn khối Rubik
    let camX = 0.42;
    let camY = -0.58;

    const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    // Gắn nhãn người thắng vào đúng ô sáng (mặt trước +z, ô trên-giữa hoặc chính giữa)
    const stampWinnerOnLuckyTile = () => {
      if (winnerStamped) return;
      winnerStamped = true;
      const targetCubie = cubies.find((c) => c.pos[0] === 0 && c.pos[1] === 0 && c.pos[2] === 1);
      if (targetCubie) {
        const frontSticker = targetCubie.stickers.find((st) => st.normal[2] === 1);
        if (frontSticker) {
          frontSticker.label = winnerShort;
          frontSticker.isLucky = true;
        }
      }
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

      // Cập nhật hoạt ảnh xoay tầng
      let activeMove: (typeof moves)[number] | null = null;
      let activeAngle = 0;
      if (moveIdx < moves.length) {
        activeMove = moves[moveIdx];
        moveElapsed += dt;
        if (moveElapsed >= activeMove.dur) {
          // Chốt vị trí các khối con sau khi xoay xong 90°
          const rad = (Math.PI / 2) * activeMove.dir;
          const axIdx = activeMove.axis === 'x' ? 0 : activeMove.axis === 'y' ? 1 : 2;
          cubies.forEach((c) => {
            if (c.pos[axIdx] === activeMove!.layer) {
              c.pos = snapVec(rotVec(c.pos, activeMove!.axis, rad));
              c.stickers.forEach((st) => {
                st.normal = snapVec(rotVec(st.normal, activeMove!.axis, rad));
              });
            }
          });
          playTick(540 + (moveIdx % 7) * 75);
          moveIdx++;
          moveElapsed = 0;
          activeMove = moveIdx < moves.length ? moves[moveIdx] : null;
          if (!activeMove) stampWinnerOnLuckyTile();
        }
        if (activeMove) {
          activeAngle = easeInOutCubic(Math.min(1, moveElapsed / activeMove.dur)) * (Math.PI / 2) * activeMove.dir;
        }
      } else {
        stampWinnerOnLuckyTile();
      }

      // Camera quay mượt: xoay sống động khi đảo, xoay thẳng về mặt trước khi khóa
      if (phaseRef.current === 'twisting') {
        camY = -0.58 + Math.sin(elapsed * 1.35) * 0.52;
        camX = 0.42 + Math.cos(elapsed * 1.1) * 0.24;
      } else {
        camY += (-0.28 - camY) * Math.min(1, dt * 5);
        camX += (0.28 - camX) * Math.min(1, dt * 5);
      }

      // 1. Nền xanh hoàng gia đặc trưng giống hệt clip Drive
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.46, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      bg.addColorStop(0, '#1d4ed8');
      bg.addColorStop(0.55, '#172554');
      bg.addColorStop(1, '#090f2c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Bóng đổ mềm dưới khối Rubik
      const cx = W * 0.5;
      const cy = H * 0.51;
      const shadowGrad = ctx.createRadialGradient(cx, cy + 160, 12, cx, cy + 160, 145);
      shadowGrad.addColorStop(0, 'rgba(0,0,0,0.55)');
      shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 158, 145, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Chiếu 3D tất cả các mặt của 27 khối con (painter's algorithm)
      const cubieSize = Math.min(W, H) * 0.145;
      const gap = cubieSize * 1.045;
      const fov = 720;

      const project = (p: Vec3): [number, number, number] => {
        // Xoay camera quanh Y rồi X
        const r1 = rotVec(p, 'y', camY);
        const r2 = rotVec(r1, 'x', camX);
        const scale = fov / (fov - r2[2]);
        return [cx + r2[0] * scale, cy + r2[1] * scale, r2[2]];
      };

      interface FacePoly {
        z: number;
        pts: Array<[number, number]>;
        stickerPts: Array<[number, number]>;
        color: string;
        textColor: string;
        label: string;
        highlightFrame: boolean;
        center2d: [number, number];
        width2d: number;
      }

      const faces: FacePoly[] = [];
      const h = cubieSize * 0.485;
      const sH = cubieSize * 0.42;

      const getTangentAxes = (n: Vec3): [Vec3, Vec3] => {
        if (Math.abs(n[2]) === 1) return [[1, 0, 0], [0, 1, 0]];
        if (Math.abs(n[1]) === 1) return [[1, 0, 0], [0, 0, 1]];
        return [[0, 0, 1], [0, 1, 0]];
      };

      const axIdx: 0 | 1 | 2 | null = activeMove
        ? activeMove.axis === 'x'
          ? 0
          : activeMove.axis === 'y'
          ? 1
          : 2
        : null;

      cubies.forEach((c) => {
        const inSlice = Boolean(activeMove && axIdx !== null && c.pos[axIdx] === activeMove.layer);
        const basePos: Vec3 = [c.pos[0] * gap, c.pos[1] * gap, c.pos[2] * gap];

        c.stickers.forEach((st) => {
          const [u, v] = getTangentAxes(st.normal);
          const buildQuad = (halfSz: number, offset: number): Vec3[] => {
            const corners: Array<[number, number]> = [
              [-halfSz, -halfSz],
              [halfSz, -halfSz],
              [halfSz, halfSz],
              [-halfSz, halfSz],
            ];
            return corners.map(([du, dv]) => {
              let pt: Vec3 = [
                basePos[0] + st.normal[0] * offset + u[0] * du + v[0] * dv,
                basePos[1] + st.normal[1] * offset + u[1] * du + v[1] * dv,
                basePos[2] + st.normal[2] * offset + u[2] * du + v[2] * dv,
              ];
              if (inSlice && activeMove) {
                pt = rotVec(pt, activeMove.axis, activeAngle);
              }
              return pt;
            });
          };

          // Kiểm tra mặt quay về phía camera (backface culling)
          let nRot = st.normal;
          if (inSlice && activeMove) nRot = rotVec(nRot, activeMove.axis, activeAngle);
          const nCam = rotVec(rotVec(nRot, 'y', camY), 'x', camX);
          if (nCam[2] <= 0.05) return;

          const body3d = buildQuad(h, h);
          const stick3d = buildQuad(sH, h + 1.2);
          const projBody = body3d.map(project);
          const projStick = stick3d.map(project);
          const avgZ = projBody.reduce((acc, p) => acc + p[2], 0) / 4;
          const c2d: [number, number] = [
            projStick.reduce((acc, p) => acc + p[0], 0) / 4,
            projStick.reduce((acc, p) => acc + p[1], 0) / 4,
          ];
          const w2d = Math.hypot(projStick[1][0] - projStick[0][0], projStick[1][1] - projStick[0][1]);

          // Khung sáng cầu vồng ở ô chính giữa mặt trước (c.pos = [0,0,1], normal = [0,0,1])
          const isCenterFront =
            (c.pos[0] === 0 && c.pos[1] === 0 && c.pos[2] === 1 && st.normal[2] === 1) ||
            Boolean(st.isLucky);

          faces.push({
            z: avgZ,
            pts: projBody.map((p) => [p[0], p[1]]),
            stickerPts: projStick.map((p) => [p[0], p[1]]),
            color: st.color,
            textColor: st.textColor,
            label: st.label,
            highlightFrame: isCenterFront,
            center2d: c2d,
            width2d: w2d,
          });
        });
      });

      faces.sort((a, b) => a.z - b.z);

      const drawPoly = (pts: Array<[number, number]>) => {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.closePath();
      };

      faces.forEach((f) => {
        // Viền nhựa đen của khối Rubik
        drawPoly(f.pts);
        ctx.fillStyle = '#090d16';
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Miếng dán màu bóng
        drawPoly(f.stickerPts);
        ctx.fillStyle = f.color;
        ctx.fill();

        // Phản quang bóng nhẹ
        const grad = ctx.createLinearGradient(
          f.stickerPts[0][0],
          f.stickerPts[0][1],
          f.stickerPts[2][0],
          f.stickerPts[2][1]
        );
        grad.addColorStop(0, 'rgba(255,255,255,0.32)');
        grad.addColorStop(0.45, 'rgba(255,255,255,0.04)');
        grad.addColorStop(1, 'rgba(0,0,0,0.18)');
        ctx.fillStyle = grad;
        ctx.fill();

        // Chữ tên học sinh trên từng ô Rubik
        if (f.width2d > 24) {
          ctx.save();
          ctx.fillStyle = f.textColor;
          const fSize = Math.max(9, Math.min(15, Math.round(f.width2d * 0.22)));
          ctx.font = `800 ${fSize}px "Be Vietnam Pro", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(f.label.slice(0, 9), f.center2d[0], f.center2d[1]);
          ctx.restore();
        }

        // Khung viền cầu vồng neon phát sáng "Ô Sáng May Mắn" giống hệt clip Drive!
        if (f.highlightFrame) {
          ctx.save();
          drawPoly(f.stickerPts);
          const neonGrad = ctx.createLinearGradient(
            f.stickerPts[0][0],
            f.stickerPts[0][1],
            f.stickerPts[2][0],
            f.stickerPts[2][1]
          );
          neonGrad.addColorStop(0, '#22d3ee');
          neonGrad.addColorStop(0.35, '#fde047');
          neonGrad.addColorStop(0.7, '#f472b6');
          neonGrad.addColorStop(1, '#38bdf8');
          ctx.strokeStyle = neonGrad;
          ctx.lineWidth = phaseRef.current === 'twisting' ? 4.5 : 6.5;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 22;
          ctx.stroke();
          ctx.restore();
        }
      });

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [pool, winnerShort]);

  return (
    <div className="relative w-full max-w-4xl h-[min(540px,calc(100dvh-160px))] rounded-[2.5rem] border-4 border-sky-400/70 shadow-[0_0_65px_rgba(56,189,248,0.32)] overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Tiêu đề góc trên */}
      <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 px-5 py-1.5 rounded-full bg-slate-950/75 border border-sky-300/60 text-sky-100 font-extrabold text-xs sm:text-sm tracking-wider uppercase backdrop-blur-md whitespace-nowrap">
        🧊 RUBIK 3D GỌI TÊN MAY MẮN • {school.shortCode} · 🎹 Piano
      </div>

      {/* Trạng thái chân trang */}
      <div className="pointer-events-none absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 px-4 py-1 rounded-full bg-slate-950/70 text-sky-100 text-xs sm:text-sm font-bold border border-white/15 whitespace-nowrap">
        {phase === 'twisting'
          ? '🔄 Đang xoay các tầng Rubik 3D tìm tên rơi vào Ô Sáng May Mắn...'
          : phase === 'locking'
          ? '✨ Đang dừng vào Ô Sáng May Mắn!'
          : '🎉 Chúc mừng Ô May Mắn!'}
      </div>

      {/* Thẻ cam rực rỡ "🧊 Ô may mắn!" với huy hiệu tròn ở giữa giống hệt clip Drive */}
      {phase === 'revealed' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.55, rotate: -5 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 250, damping: 16 }}
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md px-8 py-7 rounded-[2rem] bg-gradient-to-br from-orange-500 via-amber-500 to-rose-600 border-4 border-amber-200 text-white text-center shadow-[0_0_75px_rgba(249,115,22,0.9)]">
            <div className="text-xl sm:text-2xl font-black tracking-wide flex items-center justify-center gap-2">
              <span>🧊</span>
              <span>Ô may mắn!</span>
            </div>
            <div className="mx-auto my-4 w-24 h-24 rounded-full bg-gradient-to-b from-rose-500 to-red-700 border-4 border-white shadow-xl flex items-center justify-center text-3xl font-black tracking-wider">
              {winnerBadge}
            </div>
            <div className="text-2xl sm:text-4xl font-black drop-shadow-md">
              {targetDisplayText}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
