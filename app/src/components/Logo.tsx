export function Logo({ className = '' }: { className?: string }) {
  return (
    <div className={`logo ${className}`.trim()}>
      <svg width="34" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <path d="M18 33V12" stroke="#256849" strokeWidth="3.3" strokeLinecap="round" />
        <path d="M18 26Q0 26 2 10Q17 10 18 26" fill="#74ad69" />
        <path d="M18 19Q19 0 35 2Q36 18 18 19" fill="#256849" />
        <circle cx="7" cy="5" r="4" fill="#ffcb4d" />
      </svg>
      <span>
        seed of
        <br />
        affirmation
        <small>Speak it. Grow it. Plant it.</small>
      </span>
    </div>
  );
}
