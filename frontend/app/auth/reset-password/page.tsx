'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { SERVICE_URLS } from '@/lib/api';
import AuthWavePanel, { AuthBackdropSvg } from '@/components/AuthArtwork/AuthArtwork';
import styles from './page.module.css';

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [token, setToken] = useState('');
  const [isAdminReset, setIsAdminReset] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = params.get('token');
    const r = params.get('role');
    if (t) setToken(t);
    if (r === 'admin') setIsAdminReset(true);
  }, [params]);

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    if (isAdminReset) {
      if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
        toast.error('Admin password must be 8+ chars with uppercase, lowercase, and numbers.');
        return;
      }
    } else if (password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPw) {
      toast.error('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const endpoint = isAdminReset
        ? `${SERVICE_URLS.auth}/api/auth/admin/reset-password`
        : `${SERVICE_URLS.auth}/api/auth/reset-password`;
      const payload = isAdminReset
        ? { token, newPassword: password, confirmPassword: confirmPw }
        : { token, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password reset failed');
      toast.success(data.message || 'Password updated! Please sign in with your new password.');
      router.push(isAdminReset ? '/auth/login?mode=admin' : '/auth/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.wrapper}>
      <AuthBackdropSvg />

      <div className={styles.frameOuter}>
        <div className={styles.authCard}>
          <aside className={styles.visualCol}>
            <AuthWavePanel
              eyebrow={isAdminReset ? 'ADMIN PASSWORD RESET' : 'PASSWORD RESET'}
              headlineLines={isAdminReset ? ['Update Admin', 'Password Safely'] : ['Set A Strong', 'New Password']}
              quote={
                isAdminReset
                  ? 'Single-use 15-minute verification complete. Your new password is encrypted with bcrypt and prior admin sessions are invalidated.'
                  : 'Your new password is encrypted with bcrypt before saving permanently in MongoDB Atlas.'
              }
            />
          </aside>

          <section className={styles.formPanel}>
            <div className={styles.brandRow}>
              <img
                src="/logo.svg"
                alt="SK Classes — Key of Success"
                width={26}
                height={26}
                className={styles.brandLogo}
              />
              <span className={styles.brandTitle}>SK KeyCode</span>
            </div>

            <div className={styles.formCenter}>
              <h1 className={styles.title}>
                {isAdminReset ? 'Reset Admin Password' : 'Reset Password'}
              </h1>
              <p className={styles.subtitle}>
                {isAdminReset
                  ? 'Choose a strong password (8+ chars, upper, lower & number) for your Admin account'
                  : 'Enter your verification token and choose a strong new password'}
              </p>

              <form className={styles.form} onSubmit={handleReset}>
                {!isAdminReset && (
                  <div className={styles.field}>
                    <label htmlFor="reset-token" className={styles.label}>
                      Reset Token
                    </label>
                    <input
                      id="reset-token"
                      name="token"
                      required
                      className={styles.input}
                      placeholder="Paste reset token"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                    />
                  </div>
                )}

                <div className={styles.field}>
                  <label htmlFor="reset-pw" className={styles.label}>
                    New Password
                  </label>
                  <div className={styles.inputWrap}>
                    <input
                      id="reset-pw"
                      name="password"
                      type={showPw ? 'text' : 'password'}
                      required
                      minLength={isAdminReset ? 8 : 6}
                      className={`${styles.input} ${styles.inputPassword}`}
                      placeholder={isAdminReset ? 'Min 8 chars (A-Z, a-z, 0-9)' : 'Minimum 6 characters'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className={styles.eyeBtn}
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                    >
                      {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor="reset-confirm" className={styles.label}>
                    Confirm New Password
                  </label>
                  <input
                    id="reset-confirm"
                    name="confirmPassword"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={isAdminReset ? 8 : 6}
                    className={styles.input}
                    placeholder="Re-enter new password"
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                  />
                </div>

                <button type="submit" className={styles.submitBtn} disabled={loading}>
                  {loading ? 'Updating Password...' : 'Update Password'}{' '}
                  <ArrowRight size={16} />
                </button>
              </form>
            </div>

            <div className={styles.footerText}>
              <Link href={isAdminReset ? '/auth/login?mode=admin' : '/auth/login'} className={styles.footerLink}>
                <ArrowLeft size={14} /> {isAdminReset ? 'Back to Admin Login' : 'Back to Sign In'}
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '60vh', background: '#06060b' }} />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
