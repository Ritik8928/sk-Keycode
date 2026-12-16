'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { SERVICE_URLS } from '@/lib/api';
import styles from './GoogleAuthButton.module.css';

interface GoogleAuthButtonProps {
  mode: 'login' | 'register';
  course?: string;
  batchTiming?: string;
  city?: string;
  label?: string;
}

function GoogleLogoSvg() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function GoogleAuthButton({
  mode,
  course = 'Full Stack',
  batchTiming = 'Evening',
  city = '',
  label,
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleGoogleOAuth() {
    setLoading(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get('redirect') || '';
      const q = new URLSearchParams({
        origin: window.location.origin,
        redirect: redirectTo,
        course,
        batchTiming,
        city,
      });
      const res = await fetch(`${SERVICE_URLS.auth}/api/auth/google/url?${q.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Google Sign-In is not configured on the server.');
      }
      window.location.assign(data.url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not open Google Sign-In');
      setLoading(false);
    }
  }

  const buttonText =
    label || (mode === 'register' ? 'Sign Up with Google' : 'Sign In with Google');

  return (
    <button
      type="button"
      className={styles.googleBtn}
      onClick={handleGoogleOAuth}
      disabled={loading}
    >
      <GoogleLogoSvg />
      <span>{loading ? 'Opening Google Account...' : buttonText}</span>
    </button>
  );
}
