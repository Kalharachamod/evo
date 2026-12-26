/** Decorative Sri Lankan farm landscape used behind page headers. */
export function Landscape({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 800 200" preserveAspectRatio="xMaxYMid slice" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eaf6f0" />
          <stop offset="1" stopColor="#f4f8f3" />
        </linearGradient>
        <linearGradient id="paddy" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fd16b" />
          <stop offset="1" stopColor="#5fae45" />
        </linearGradient>
        <linearGradient id="fade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f4f8f3" />
          <stop offset="0.45" stopColor="#f4f8f3" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="800" height="200" fill="url(#sky)" />
      <path d="M300 120 Q 420 40 520 100 T 700 70 T 800 90 L 800 200 L 300 200 Z" fill="#a9c9b4" opacity=".7" />
      <path d="M380 130 Q 500 80 600 120 T 800 110 L 800 200 L 380 200 Z" fill="#7fb38d" opacity=".8" />
      {/* palms */}
      {[460, 520, 610, 690, 750].map((x, i) => (
        <g key={x} transform={`translate(${x} ${108 - (i % 2) * 8})`} fill="#2f6b3a">
          <path d="M0 0 Q 2 25 0 50" stroke="#4a5a3a" strokeWidth="2" fill="none" />
          <path d="M0 0 Q -18 -6 -26 6 Q -14 -2 0 0 Z" />
          <path d="M0 0 Q 18 -6 26 6 Q 14 -2 0 0 Z" />
          <path d="M0 0 Q -10 -16 -20 -14 Q -8 -10 0 0 Z" />
          <path d="M0 0 Q 10 -16 20 -14 Q 8 -10 0 0 Z" />
        </g>
      ))}
      <path d="M300 160 Q 500 140 800 150 L 800 200 L 300 200 Z" fill="url(#paddy)" />
      {Array.from({ length: 30 }, (_, i) => (
        <path key={i} d={`M${320 + i * 16} 200 q 2 -18 6 -26`} stroke="#4c9a3a" strokeWidth="2" fill="none" opacity=".7" />
      ))}
      <rect width="800" height="200" fill="url(#fade)" />
    </svg>
  );
}
