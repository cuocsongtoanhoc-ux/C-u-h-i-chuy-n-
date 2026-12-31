const BLOBS = [
  { c: 'bg-pink-400/40', s: 'w-[34rem] h-[34rem]', p: 'top-[-8rem] left-[-8rem]', d: '0s' },
  { c: 'bg-sky-400/35', s: 'w-[30rem] h-[30rem]', p: 'top-[10%] right-[-8rem]', d: '-6s' },
  { c: 'bg-amber-300/40', s: 'w-[28rem] h-[28rem]', p: 'bottom-[-8rem] left-[20%]', d: '-12s' },
  { c: 'bg-emerald-400/30', s: 'w-[26rem] h-[26rem]', p: 'bottom-[5%] right-[10%]', d: '-3s' },
  { c: 'bg-violet-400/35', s: 'w-[24rem] h-[24rem]', p: 'top-[40%] left-[35%]', d: '-9s' },
];

const FLOATERS = ['⭐', '✨', '🎵', '📚', '🎈', '🌈', '💡', '🎶', '🏆', '🌟', '✏️', '🎓'];

/** Nền trang trí nhiều màu: các đốm sáng trôi và biểu tượng bay lên. Tắt khi giảm chuyển động. */
export default function AmbientBackground() {
  return (
    <div className="vts-ambient pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {BLOBS.map((b, i) => (
        <div
          key={i}
          className={`vts-blob absolute rounded-full blur-3xl ${b.c} ${b.s} ${b.p}`}
          style={{ animationDelay: b.d }}
        />
      ))}
      <div className="vts-floaters">
        {FLOATERS.map((f, i) => (
          <span
            key={i}
            className="vts-floater absolute bottom-[-3rem]"
            style={{
              left: `${(i * 8.3 + 3) % 96}%`,
              fontSize: `${18 + (i % 4) * 7}px`,
              animationDuration: `${16 + (i % 5) * 4}s`,
              animationDelay: `${-i * 2.3}s`,
            }}
          >
            {f}
          </span>
        ))}
      </div>
    </div>
  );
}
