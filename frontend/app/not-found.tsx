import Link from 'next/link';
import { ArrowLeft, Compass, GraduationCap, MessageSquare } from 'lucide-react';

export default function NotFound() {
  return (
    <div
      style={{
        maxWidth: 540,
        margin: '72px auto',
        padding: '34px 24px',
        borderRadius: 16,
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '0.82rem',
          fontWeight: 700,
          color: 'var(--primary)',
          letterSpacing: '0.08em',
          marginBottom: 8,
        }}
      >
        404 &bull; PAGE NOT FOUND
      </div>
      <h1 style={{ fontSize: '1.45rem', fontWeight: 800, marginBottom: 8 }}>
        This page could not be found
      </h1>
      <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: 22 }}>
        The link you opened may have moved or is not available. Use one of the quick options below to continue.
      </p>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Link
          href="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 16px',
            borderRadius: 10,
            background: 'var(--primary)',
            color: '#fff',
            fontWeight: 600,
            fontSize: '0.86rem',
          }}
        >
          <ArrowLeft size={15} /> Back Home
        </Link>
        <Link
          href="/notes"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 14px',
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            fontWeight: 600,
            fontSize: '0.86rem',
          }}
        >
          <Compass size={15} /> Browse Notes
        </Link>
        <Link
          href="/admission"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 14px',
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            fontWeight: 600,
            fontSize: '0.86rem',
          }}
        >
          <GraduationCap size={15} /> Join Us
        </Link>
        <Link
          href="/contact"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 14px',
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            fontWeight: 600,
            fontSize: '0.86rem',
          }}
        >
          <MessageSquare size={15} /> Contact Us
        </Link>
      </div>
    </div>
  );
}
