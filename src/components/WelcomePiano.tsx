import { useCallback, useEffect, useRef, useState } from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import {
  canAutoplayAudio,
  playPianoWelcome,
  stopPianoWelcome,
} from '../utils/pianoWelcome';
import { getSoundMuted, setSoundMuted, unlockAudioContext } from '../utils/soundFx';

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
 * Nhạc piano chào mừng khi vào trang. Trên điện thoại (iOS Safari / Android Chrome),
 * trình duyệt yêu cầu cử chỉ click hoặc touchend để mở khóa âm thanh.
 */
export default function WelcomePiano() {
  const [notes, setNotes] = useState<FloatingNote[]>([]);
  const [blocked, setBlocked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(() => getSoundMuted());
  const idRef = useRef(0);
  const endTimer = useRef<number | null>(null);
  const startedRef = useRef(false);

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

  const start = useCallback(async (): Promise<boolean> => {
    const ctx = unlockAudioContext();
    if (!ctx) return false;
    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch {
        /* bị chặn */
      }
    }
    if (ctx.state !== 'running') return false;
    setBlocked(false);
    const dur = playPianoWelcome(spawn);
    if (dur > 0) {
      setPlaying(true);
      if (endTimer.current) window.clearTimeout(endTimer.current);
      endTimer.current = window.setTimeout(() => setPlaying(false), dur * 1000);
      return true;
    }
    return false;
  }, [spawn]);

  useEffect(() => {
    if (localStorage.getItem('vts_welcome_piano') === 'off') return;
    startedRef.current = false;

    const cleanup = () => {
      window.removeEventListener('click', go, true);
      window.removeEventListener('touchend', go, true);
      window.removeEventListener('keydown', go, true);
    };

    const go = () => {
      if (startedRef.current) return;
      // Mở khóa đồng bộ ngay trong click/touchend (bắt buộc trên iOS Safari)
      const ctx = unlockAudioContext();
      if (ctx && ctx.state === 'running') {
        startedRef.current = true;
        cleanup();
        void start();
      } else {
        void start().then((ok) => {
          if (ok) {
            startedRef.current = true;
            cleanup();
          }
        });
      }
    };

    if (canAutoplayAudio()) {
      startedRef.current = true;
      void start();
    } else {
      setBlocked(true);
      // Dùng click & touchend (capture) vì iOS Safari không cho pointerdown/touchstart mở khóa AudioContext
      window.addEventListener('click', go, { capture: true, passive: true });
      window.addEventListener('touchend', go, { capture: true, passive: true });
      window.addEventListener('keydown', go, { capture: true, passive: true });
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
    } else {
      unlockAudioContext();
    }
  };

  const handleManualPlay = () => {
    if (muted) {
      setSoundMuted(false);
      setMuted(false);
    }
    startedRef.current = true;
    unlockAudioContext();
    void start();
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
        <button
          type="button"
          onClick={handleManualPlay}
          className="vts-rise fixed bottom-20 right-4 z-30 max-w-[270px] rounded-2xl border-2 border-pink-400/80 bg-white/95 px-4 py-2.5 text-left text-xs font-extrabold text-pink-600 shadow-xl cursor-pointer active:scale-95"
        >
          🎹 Chạm vào đây để bật nhạc piano chào mừng
        </button>
      )}

      <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={handleManualPlay}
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
