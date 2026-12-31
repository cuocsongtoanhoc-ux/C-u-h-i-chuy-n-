import { useCallback, useEffect, useRef, useState } from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import {
  canAutoplayAudio,
  playPianoWelcome,
  stopPianoWelcome,
} from '../utils/pianoWelcome';
import { getAudioContext, getSoundMuted, setSoundMuted } from '../utils/soundFx';

interface FloatingNote {
  id: number;
  left: number;
  glyph: string;
  color: string;
  size: number;
}

const GLYPHS = ['♪', '♫', '♩', '♬'];
const COLORS = ['#f472b6', '#fbbf24', '#34d399', '#60a5fa', '#a78bfa', '#fb7185', '#22d3ee'];

/**
 * Nhạc piano chào mừng khi vào trang. Trình duyệt thường chặn tự phát âm thanh,
 * nên nếu bị chặn sẽ phát ngay ở lần chạm / nhấn phím đầu tiên.
 */
export default function WelcomePiano() {
  const [notes, setNotes] = useState<FloatingNote[]>([]);
  const [blocked, setBlocked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(() => getSoundMuted());
  const idRef = useRef(0);
  const endTimer = useRef<number | null>(null);

  const spawn = useCallback((midi: number) => {
    const id = ++idRef.current;
    const note: FloatingNote = {
      id,
      left: Math.min(94, Math.max(4, ((midi - 40) / 55) * 100)),
      glyph: GLYPHS[id % GLYPHS.length],
      color: COLORS[id % COLORS.length],
      size: 22 + (id % 4) * 8,
    };
    setNotes((prev) => [...prev.slice(-23), note]);
    window.setTimeout(() => setNotes((prev) => prev.filter((n) => n.id !== id)), 3600);
  }, []);

  const start = useCallback(async () => {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        /* bị chặn */
      }
    }
    if (ctx.state !== 'running') return;
    setBlocked(false);
    const dur = playPianoWelcome(spawn);
    if (dur > 0) {
      setPlaying(true);
      if (endTimer.current) window.clearTimeout(endTimer.current);
      endTimer.current = window.setTimeout(() => setPlaying(false), dur * 1000);
    }
  }, [spawn]);

  useEffect(() => {
    if (localStorage.getItem('vts_welcome_piano') === 'off') return;
    let started = false;
    const go = () => {
      if (started) return;
      started = true;
      cleanup();
      void start();
    };
    const cleanup = () => {
      window.removeEventListener('pointerdown', go);
      window.removeEventListener('keydown', go);
      window.removeEventListener('touchstart', go);
    };
    if (canAutoplayAudio()) {
      started = true;
      void start();
    } else {
      setBlocked(true);
      window.addEventListener('pointerdown', go, { once: true });
      window.addEventListener('keydown', go, { once: true });
      window.addEventListener('touchstart', go, { once: true });
    }
    return () => {
      cleanup();
      stopPianoWelcome();
      if (endTimer.current) window.clearTimeout(endTimer.current);
    };
  }, [start]);

  const toggleMute = () => {
    const next = !muted;
    setSoundMuted(next);
    setMuted(next);
    if (next) {
      stopPianoWelcome();
      setPlaying(false);
    }
  };

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden" aria-hidden="true">
        {notes.map((n) => (
          <span
            key={n.id}
            className="vts-note-float absolute bottom-0 font-black"
            style={{
              left: `${n.left}%`,
              color: n.color,
              fontSize: n.size,
              textShadow: `0 0 14px ${n.color}`,
            }}
          >
            {n.glyph}
          </span>
        ))}
      </div>

      {blocked && !muted && (
        <div
          className="vts-rise fixed bottom-20 right-4 z-30 max-w-[250px] rounded-2xl border border-pink-300/60 bg-white/95 px-3.5 py-2 text-xs font-bold text-pink-600 shadow-xl"
          role="status"
        >
          🎹 Chạm vào bất kỳ đâu để nghe nhạc piano chào mừng
        </div>
      )}

      <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            if (muted) {
              setSoundMuted(false);
              setMuted(false);
            }
            void start();
          }}
          aria-label="Nghe lại nhạc piano chào mừng"
          title="Nghe lại nhạc piano"
          className={`flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 via-pink-500 to-amber-400 text-white shadow-lg shadow-pink-500/40 transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 ${playing ? 'vts-pulse-ring' : ''}`}
        >
          <Music className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          aria-pressed={muted}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-lg transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500"
        >
          {muted ? <VolumeX className="h-5 w-5" aria-hidden="true" /> : <Volume2 className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>
    </>
  );
}
