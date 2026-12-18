/**
 * Logo stilizzato "HB" (Hitora Banzai): monogramma geometrico sportivo
 * ad alto contrasto, riutilizzabile in header, login, hero e schermate vuote.
 */
export default function LogoHB({ className = 'h-10 w-10', showBg = true }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Logo Hitora Banzai HB"
    >
      {showBg && (
        <>
          <defs>
            <linearGradient id="hb-bg" x1="12" y1="8" x2="108" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="55%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </linearGradient>
            <linearGradient id="hb-shine" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="116" height="116" rx="28" fill="url(#hb-bg)" />
          <rect x="2" y="2" width="116" height="116" rx="28" fill="url(#hb-shine)" />
          {/* Taglio diagonale dinamico di sfondo */}
          <path d="M84 2H118V44L84 2Z" fill="#09090b" fillOpacity="0.16" />
          <path d="M2 78L36 118H2V78Z" fill="#09090b" fillOpacity="0.16" />
        </>
      )}

      {/* Lettera H stilizzata inclinata sportiva */}
      <path
        d="M21 28H35.5L32.2 53H48.5L51.8 28H66.3L57.5 92H43L46.6 66H30.3L26.7 92H12.2L21 28Z"
        fill="#ffffff"
      />

      {/* Accento barra centrale dinamica */}
      <path d="M31.5 55.5H49.8L48.7 63.5H30.4L31.5 55.5Z" fill="#fde047" />

      {/* Lettera B stilizzata inclinata sportiva, agganciata alla H */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M67.5 28H92.8C103.8 28 109.6 33.4 108.3 43.2C107.4 49.8 103.4 54.4 97.4 56.4C103.2 58.3 106.2 63.6 105.1 71.8C103.5 84.1 95.3 92 81.4 92H58.7L67.5 28ZM79.4 40.2L77.6 53H87.2C91.5 53 94.1 50.8 94.7 46.5C95.2 42.4 93.1 40.2 88.8 40.2H79.4ZM75.9 64.8L73.8 79.8H83.8C88.7 79.8 91.6 77.2 92.3 72.1C93 67.3 90.5 64.8 85.7 64.8H75.9Z"
        fill="#ffffff"
      />
    </svg>
  );
}
