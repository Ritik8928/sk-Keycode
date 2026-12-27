'use client';

interface AuthArtworkProps {
  eyebrow?: string;
  headlineLines: string[];
  quote: string;
}

export function AuthBackdropSvg() {
  return (
    <svg
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    >
      <rect width="1440" height="900" fill="#f3f5f8" />
      <path
        d="M0 0 H1440 V260 C1060 320, 420 180, 0 290 Z"
        fill="#e8eef7"
      />
      <path
        d="M0 640 C420 560, 1020 720, 1440 600 V900 H0 Z"
        fill="#eef3fa"
      />
    </svg>
  );
}

export default function AuthWavePanel({
  eyebrow = 'SK CLASSES',
  headlineLines,
  quote,
}: AuthArtworkProps) {
  return (
    <div
      style={{
        position: 'relative',
        borderRadius: '12px',
        overflow: 'hidden',
        padding: '26px 28px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: '100%',
        background: '#0f2942',
        color: '#ffffff',
        border: '1px solid #1e3a8a',
      }}
    >
      <svg
        viewBox="0 0 600 760"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <pattern id="skAuthGrid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path
              d="M 36 0 L 0 0 0 36"
              fill="none"
              stroke="rgba(147, 197, 253, 0.08)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="600" height="760" fill="#0f2942" />
        <rect width="600" height="760" fill="url(#skAuthGrid)" />
        <path
          d="M0 490 C 190 420, 390 560, 600 470 L 600 760 L 0 760 Z"
          fill="#163a5f"
        />
        <path
          d="M0 570 C 210 510, 410 620, 600 545"
          fill="none"
          stroke="rgba(96, 165, 250, 0.25)"
          strokeWidth="1.5"
        />
      </svg>

      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <span
          style={{
            fontSize: '0.7rem',
            fontWeight: 600,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: '#bfdbfe',
            whiteSpace: 'nowrap',
          }}
        >
          {eyebrow}
        </span>
        <span
          style={{
            height: '1px',
            width: '56px',
            background: 'rgba(191, 219, 254, 0.45)',
            display: 'inline-block',
          }}
        />
      </div>

      <div style={{ position: 'relative', zIndex: 1, marginTop: 'auto', paddingTop: '40px' }}>
        <h2
          style={{
            fontFamily: 'var(--font-jakarta), system-ui, sans-serif',
            fontSize: 'clamp(1.35rem, 2.2vw, 1.8rem)',
            fontWeight: 700,
            lineHeight: 1.2,
            letterSpacing: '-0.02em',
            color: '#ffffff',
            marginBottom: '12px',
          }}
        >
          {headlineLines.map((line, idx) => (
            <span key={line} style={{ display: 'block' }}>
              {line}
              {idx < headlineLines.length - 1 ? ' ' : ''}
            </span>
          ))}
        </h2>
        <p
          style={{
            fontSize: '0.84rem',
            lineHeight: 1.55,
            color: '#dbeafe',
            maxWidth: '330px',
          }}
        >
          {quote}
        </p>
      </div>
    </div>
  );
}
