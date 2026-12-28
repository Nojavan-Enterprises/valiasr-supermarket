export function NojavanSig({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "boot-sig" : "nojavansig"} dir="ltr" lang="en">
      <span className="nojavansig__by">Powered by</span>
      <img
        className="nojavansig__img nojavansig__img--light"
        src="/assets/brand/nojavan-black.png"
        alt="NOJAVAN"
        width={112}
        height={16}
      />
      <img
        className="nojavansig__img nojavansig__img--dark"
        src="/assets/brand/nojavan-white.png"
        alt="NOJAVAN"
        width={112}
        height={16}
      />
    </div>
  );
}
