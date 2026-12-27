'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled page error:', error);
  }, [error]);

  return (
    <div
      style={{
        maxWidth: 520,
        margin: '72px auto',
        padding: '32px 24px',
        borderRadius: 16,
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          margin: '0 auto 14px',
          borderRadius: 12,
          background: 'rgba(239, 68, 68, 0.12)',
          color: 'var(--danger)',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <AlertTriangle size={22} />
      </div>
      <h1 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 8 }}>
        Something went wrong
      </h1>
      <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: 22 }}>
        An unexpected interface error occurred while loading this page. Your account and learning data remain safely preserved.
      </p>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => reset()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '10px 16px',
            borderRadius: 10,
            border: 'none',
            background: 'var(--primary)',
            color: '#fff',
            fontWeight: 600,
            fontSize: '0.88rem',
            cursor: 'pointer',
          }}
        >
          <RotateCcw size={15} /> Try Again
        </button>
        <Link
          href="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '10px 16px',
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            fontWeight: 600,
            fontSize: '0.88rem',
          }}
        >
          <Home size={15} /> Go Home
        </Link>
      </div>
    </div>
  );
}
