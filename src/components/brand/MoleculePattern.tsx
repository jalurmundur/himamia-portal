interface MoleculePatternProps {
  className?: string;
  tone?: 'light' | 'dark';
}

export function MoleculePattern({
  className = '',
  tone = 'dark',
}: MoleculePatternProps) {
  const stroke = tone === 'dark' ? 'rgba(255,255,255,0.11)' : 'rgba(16,44,58,0.08)';
  const nodeFill = tone === 'dark' ? 'rgba(198,163,90,0.35)' : 'rgba(8,127,140,0.18)';

  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      viewBox="0 0 640 360"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Struktur heksagonal benzena halus */}
      <g stroke={stroke} strokeWidth="1.25">
        <polygon points="110,60 155,86 155,138 110,164 65,138 65,86" />
        <polygon points="200,112 245,138 245,190 200,216 155,190 155,138" />
        <polygon points="110,164 155,190 155,242 110,268 65,242 65,190" />
        <line x1="245" y1="138" x2="295" y2="108" />
        <line x1="245" y1="190" x2="292" y2="218" />

        <polygon points="480,45 530,74 530,132 480,161 430,132 430,74" />
        <polygon points="580,103 630,132 630,190 580,219 530,190 530,132" />
        <line x1="430" y1="132" x2="380" y2="162" />
        <line x1="480" y1="161" x2="480" y2="220" />
        <circle cx="480" cy="103" r="28" strokeDasharray="4 6" />
        <circle cx="110" cy="112" r="24" strokeDasharray="3 5" />
      </g>

      {/* Simpul atom */}
      <g fill={nodeFill}>
        <circle cx="110" cy="60" r="3.5" />
        <circle cx="155" cy="138" r="3.5" />
        <circle cx="245" cy="138" r="3.5" />
        <circle cx="295" cy="108" r="4" />
        <circle cx="430" cy="74" r="3.5" />
        <circle cx="530" cy="132" r="4" />
        <circle cx="480" cy="220" r="4" />
        <circle cx="380" cy="162" r="3.5" />
      </g>
    </svg>
  );
}
