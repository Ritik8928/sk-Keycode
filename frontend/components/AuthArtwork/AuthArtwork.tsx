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
      <defs>
        <linearGradient id="bgWaveA" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff1e7a" stopOpacity="0.65" />
          <stop offset="45%" stopColor="#7c3aed" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#2563eb" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id="bgWaveB" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.55" />
          <stop offset="50%" stopColor="#9333ea" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.28" />
        </linearGradient>
        <filter id="softBlur">
          <feGaussianBlur stdDeviation="28" />
        </filter>
      </defs>
      <rect width="1440" height="900" fill="#06060b" />
      <path
        d="M-80 260 C 260 40, 480 420, 820 220 C 1120 40, 1280 280, 1520 120 L 1520 520 C 1200 680, 960 360, 660 540 C 380 710, 140 480, -80 620 Z"
        fill="url(#bgWaveA)"
        filter="url(#softBlur)"
      />
      <path
        d="M-60 660 C 240 460, 520 780, 860 580 C 1160 400, 1340 620, 1520 460 L 1520 920 L -60 920 Z"
        fill="url(#bgWaveB)"
        filter="url(#softBlur)"
      />
    </svg>
  );
}

export default function AuthWavePanel({
  eyebrow = 'A WISE QUOTE',
  headlineLines,
  quote,
}: AuthArtworkProps) {
  return (
    <div
      style={{
        position: 'relative',
        borderRadius: '18px',
        overflow: 'hidden',
        padding: '28px 30px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: '100%',
        background: '#06060d',
        color: '#ffffff',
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
          <radialGradient id="glowTop" cx="25%" cy="18%" r="70%">
            <stop offset="0%" stopColor="#ff1b6b" stopOpacity="0.9" />
            <stop offset="45%" stopColor="#9333ea" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#090913" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="silk1" x1="0%" y1="15%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="#ff2e93" />
            <stop offset="38%" stopColor="#a855f7" />
            <stop offset="72%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
          <linearGradient id="silk2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.85" />
            <stop offset="45%" stopColor="#6366f1" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#fb7185" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="darkFade" x1="0%" y1="35%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#05050a" stopOpacity="0" />
            <stop offset="55%" stopColor="#05050a" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#05050a" stopOpacity="0.92" />
          </linearGradient>
          <filter id="waveBlur">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>

        <rect width="600" height="760" fill="#070710" />
        <rect width="600" height="760" fill="url(#glowTop)" />

        <path
          d="M-60 220 C 120 70, 290 360, 640 160 L 640 430 C 310 560, 140 270, -60 410 Z"
          fill="url(#silk1)"
          opacity="0.92"
          filter="url(#waveBlur)"
        />
        <path
          d="M-40 330 C 190 190, 360 470, 660 290 L 660 470 C 380 610, 180 350, -40 490 Z"
          fill="url(#silk2)"
          opacity="0.85"
          filter="url(#waveBlur)"
        />
        <path
          d="M-50 265 C 145 140, 330 415, 650 230"
          fill="none"
          stroke="rgba(255,255,255,0.42)"
          strokeWidth="3"
        />
        <path
          d="M-50 315 C 175 190, 345 455, 650 275"
          fill="none"
          stroke="rgba(255,210,245,0.35)"
          strokeWidth="2"
        />
        <rect width="600" height="760" fill="url(#darkFade)" />
      </svg>

      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
        }}
      >
        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 600,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.88)',
            whiteSpace: 'nowrap',
          }}
        >
          {eyebrow}
        </span>
        <span
          style={{
            height: '1px',
            width: '72px',
            background: 'rgba(255,255,255,0.45)',
            display: 'inline-block',
          }}
        />
      </div>

      <div style={{ position: 'relative', zIndex: 1, marginTop: 'auto', paddingTop: '48px' }}>
        <h2
          style={{
            fontFamily: 'var(--font-serif), Georgia, serif',
            fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)',
            fontWeight: 500,
            lineHeight: 1.06,
            letterSpacing: '-0.02em',
            color: '#ffffff',
            marginBottom: '14px',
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
            fontSize: '0.86rem',
            lineHeight: 1.55,
            color: 'rgba(255,255,255,0.82)',
            maxWidth: '340px',
          }}
        >
          {quote}
        </p>
      </div>
    </div>
  );
}
