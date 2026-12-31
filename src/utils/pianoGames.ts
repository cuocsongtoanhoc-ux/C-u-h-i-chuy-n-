import { playPianoNote } from './pianoWelcome';
import { getSoundMuted, unlockAudioContext } from './soundFx';

interface ScoreNote {
  t: number; // giây
  midi: number;
  vel?: number;
  dur?: number;
}

/** Phát 1 bản nhạc nền piano theo danh sách nốt, trả về hàm dừng ngay lập tức. */
function schedulePianoTrack(notes: ScoreNote[]): () => void {
  if (getSoundMuted()) return () => {};
  const ctx = unlockAudioContext();
  if (!ctx) return () => {};
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }

  let stopped = false;
  const timers: number[] = [];

  // Chia lịch phát theo lô 1.2 giây để có thể dừng mượt bất cứ lúc nào khi đóng game
  const sorted = [...notes].sort((a, b) => a.t - b.t);
  sorted.forEach((n) => {
    const delayMs = Math.max(0, Math.round(n.t * 1000));
    const id = window.setTimeout(() => {
      if (stopped || getSoundMuted()) return;
      playPianoNote(n.midi, 0.01, n.vel ?? 0.65, n.dur ?? 0.65);
    }, delayMs);
    timers.push(id);
  });

  return () => {
    stopped = true;
    timers.forEach((id) => window.clearTimeout(id));
  };
}

/**
 * 1. Nhạc nền Piano Noel sôi động (giai điệu Jingle Bells rộn ràng + hợp âm đệm tay trái) ~10s
 */
export function startChristmasPianoBGM(): () => void {
  const b = 0.24; // nhịp nhanh, tươi vui (~250ms/phách)
  const notes: ScoreNote[] = [];
  // Jingle Bells chorus (C major)
  const melody: Array<[number, number, number?]> = [
    // E E E | E E E | E G C D | E
    [0, 76], [1, 76], [2, 76, 1.8],
    [4, 76], [5, 76], [6, 76, 1.8],
    [8, 76], [9, 79], [10, 72], [11.5, 74], [12, 76, 3.2],
    // F F F F | F E E E | E D D E | D G
    [16, 77], [17, 77], [18, 77], [19.5, 77],
    [20, 77], [21, 76], [22, 76], [23, 76], [23.5, 76],
    [24, 76], [25, 74], [26, 74], [27, 76], [28, 74, 1.8], [30, 79, 1.8],
    // E E E | E E E | E G C D | E
    [32, 76], [33, 76], [34, 76, 1.8],
    [36, 76], [37, 76], [38, 76, 1.8],
    [40, 76], [41, 79], [42, 72], [43.5, 74], [44, 76, 3.2],
  ];
  melody.forEach(([beat, midi, dur]) => {
    notes.push({ t: beat * b, midi, vel: 0.78, dur: (dur ?? 0.9) * b * 1.6 });
  });

  // Đệm tay trái sôi động (bass + chord)
  const chords: Array<[number, number, number[]]> = [
    [0, 48, [60, 64, 67]], [4, 48, [60, 64, 67]], [8, 48, [60, 64, 67]], [12, 48, [60, 64, 67]],
    [16, 53, [60, 65, 69]], [20, 48, [60, 64, 67]], [24, 50, [62, 66, 69]], [28, 55, [59, 62, 67]],
    [32, 48, [60, 64, 67]], [36, 48, [60, 64, 67]], [40, 53, [60, 65, 69]], [44, 55, [59, 62, 67]],
  ];
  chords.forEach(([beat, bass, triad]) => {
    notes.push({ t: beat * b, midi: bass, vel: 0.55, dur: 0.8 });
    triad.forEach((m) => notes.push({ t: (beat + 1) * b, midi: m, vel: 0.36, dur: 0.45 }));
    notes.push({ t: (beat + 2) * b, midi: bass + 7, vel: 0.48, dur: 0.6 });
    triad.forEach((m) => notes.push({ t: (beat + 3) * b, midi: m, vel: 0.36, dur: 0.45 }));
  });

  return schedulePianoTrack(notes);
}

/**
 * 2. Nhạc nền Piano Rubik 3D sôi động (arpeggio tốc độ cao, tiết tấu gameshow vui nhộn) ~9.5s
 */
export function startRubikPianoBGM(): () => void {
  const step = 0.16; // nhịp nhanh sắc nét
  const notes: ScoreNote[] = [];
  const prog: Array<{ bass: number; arp: number[]; lead: number[] }> = [
    { bass: 48, arp: [60, 64, 67, 72, 67, 64, 72, 76], lead: [79, 76, 72, 76] }, // C
    { bass: 55, arp: [59, 62, 67, 71, 67, 62, 71, 74], lead: [79, 74, 71, 74] }, // G
    { bass: 57, arp: [60, 64, 69, 72, 69, 64, 72, 76], lead: [81, 76, 72, 76] }, // Am
    { bass: 53, arp: [60, 65, 69, 72, 69, 65, 74, 77], lead: [81, 77, 74, 72] }, // F
  ];

  // Lặp 2 vòng + cao trào tăng tông cuối
  for (let loop = 0; loop < 2; loop++) {
    prog.forEach((bar, bIdx) => {
      const barStart = (loop * 4 + bIdx) * 8 * step;
      const shift = loop === 1 && bIdx >= 2 ? 2 : 0; // nâng tông cao trào cuối
      notes.push({ t: barStart, midi: bar.bass + shift, vel: 0.62, dur: 0.85 });
      notes.push({ t: barStart + 4 * step, midi: bar.bass + 7 + shift, vel: 0.54, dur: 0.7 });
      bar.arp.forEach((m, i) => {
        notes.push({
          t: barStart + i * step,
          midi: m + shift,
          vel: i % 2 === 0 ? 0.56 : 0.4,
          dur: 0.42,
        });
      });
      bar.lead.forEach((m, i) => {
        notes.push({
          t: barStart + i * 2 * step,
          midi: m + shift,
          vel: 0.72,
          dur: 0.55,
        });
      });
    });
  }

  return schedulePianoTrack(notes);
}

/**
 * 3. Nhạc nền Piano Lì Xì Tết rộn ràng (ngũ cung Xuân tươi vui, nhộn nhịp ~12s)
 */
export function startTetPianoBGM(): () => void {
  const b = 0.21; // rất rộn ràng, vui tươi
  const notes: ScoreNote[] = [];

  // Giai điệu xuân ngũ cung (C D E G A C) rộn ràng ngày Tết
  const phrase: Array<[number, number, number?]> = [
    [0, 72], [1, 74], [2, 76], [3, 79], [4, 81, 1.6], [6, 79], [7, 76],
    [8, 79], [9, 81], [10, 84, 1.8], [12, 81], [13, 79], [14, 76, 1.8],
    [16, 74], [17, 76], [18, 79], [19, 76], [20, 74], [21, 72], [22, 69, 1.8],
    [24, 72], [25, 74], [26, 76], [27, 79], [28, 84, 2.5],
  ];

  // Phát 2 lần (tổng ~12 giây) với tay phải cao hơn ở lượt 2 cho thật rộn ràng
  for (let rep = 0; rep < 2; rep++) {
    const offset = rep * 28;
    phrase.forEach(([beat, midi, dur]) => {
      const t = (offset + beat) * b;
      notes.push({ t, midi, vel: 0.78, dur: (dur ?? 0.9) * b * 1.7 });
      if (rep === 1 && beat % 2 === 0) {
        notes.push({ t: t + 0.02, midi: midi + 12, vel: 0.42, dur: 0.45 });
      }
    });

    // Đệm bass nhún nhảy vui nhộn
    const bassLine = [48, 55, 57, 52, 53, 48, 50, 55];
    bassLine.forEach((bass, i) => {
      const t = (offset + i * 3.5) * b;
      notes.push({ t, midi: bass, vel: 0.58, dur: 0.65 });
      notes.push({ t: t + 1 * b, midi: bass + 12, vel: 0.4, dur: 0.35 });
      notes.push({ t: t + 2 * b, midi: bass + 7, vel: 0.45, dur: 0.35 });
    });
  }

  return schedulePianoTrack(notes);
}
