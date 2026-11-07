/** A toe tag, tied on with a bit of string. */
export default function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <path d="M3 9 C 6 2, 11 3, 12 8" fill="none" stroke="#1c1a24" strokeWidth="1.4" strokeLinecap="round" />
      <g transform="rotate(-14 18 18)">
        <path d="M10 10 h18 a2 2 0 0 1 2 2 v14 a2 2 0 0 1 -2 2 h-18 l-5 -9 z" fill="#f0dcab" stroke="#1c1a24" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="10.5" cy="19" r="1.8" fill="#fffdf8" stroke="#1c1a24" strokeWidth="1.3" />
        <path d="M15 19 h2.5 l1.5 -4 l2 8 l1.5 -4 h4" fill="none" stroke="#d0352b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
