/** Layered Murree ridgelines with pines and drifting mist. Used as the hero backdrop and fallback. */
export function Mountains({ className }: { className?: string }) {
  const pines = Array.from({ length: 26 }, (_, i) => {
    const x = i * 48 + ((i * 37) % 23)
    const h = 40 + ((i * 53) % 34)
    return `M${x} 560 L${x + 14} ${560 - h} L${x + 28} 560 Z`
  }).join(' ')
  return (
    <svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24443a" />
          <stop offset="0.6" stopColor="#5b7f78" />
          <stop offset="1" stopColor="#c9d6d3" />
        </linearGradient>
        <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4eae8" stopOpacity="0" />
          <stop offset="1" stopColor="#e4eae8" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <rect width="1200" height="600" fill="url(#sky)" />
      <circle cx="930" cy="150" r="46" fill="#f3e2b8" opacity="0.85" />
      <path d="M0 360 L120 250 L210 310 L330 190 L420 260 L540 170 L660 280 L780 210 L900 300 L1020 220 L1200 320 L1200 600 L0 600 Z" fill="#7d9a94" opacity="0.7" />
      <path d="M330 190 L355 210 L345 214 L360 230 L330 214 Z M540 170 L570 196 L556 198 L575 218 L540 196 Z" fill="#f7f9f8" opacity="0.9" />
      <path d="M0 430 L160 330 L300 400 L460 300 L600 390 L760 320 L900 410 L1060 340 L1200 400 L1200 600 L0 600 Z" fill="#45675e" />
      <rect y="380" width="1200" height="160" fill="url(#fog)" opacity="0.55" />
      <path d="M0 500 L200 430 L380 480 L560 420 L760 490 L960 440 L1200 500 L1200 600 L0 600 Z" fill="#2c5243" />
      <path d={pines} fill="#1e3a2f" />
      <rect y="556" width="1200" height="44" fill="#1e3a2f" />
    </svg>
  )
}
