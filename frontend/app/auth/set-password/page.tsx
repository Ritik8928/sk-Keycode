'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { SERVICE_URLS } from '@/lib/api';
import { useAuthStore } from '@/hooks/useAuthStore';
import AuthWavePanel, { AuthBackdropSvg } from '@/components/AuthArtwork/AuthArtwork';
import styles from './page.module.css';

function getPasswordStrength(pw: string) {
  if (!pw) return { label: '', pct: 0, color: 'transparent' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { label: 'Weak (use 6+ chars)', pct: 28, color: '#ef4444' };
  if (score === 2) return { label: 'Fair', pct: 58, color: '#f59e0b' };
  if (score === 3) return { label: 'Good', pct: 80, color: '#3b82f6' };
  return { label: 'Strong', pct: 100, color: '#10b981' };
}

export default function SetPasswordPage() {
  const router = useRouter();
  const { user, refreshSession, updateUser } = useAuthStore();
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [nextPath, setNextPath] = useState('/notes');

  const strength = getPasswordStrength(password);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const n = params.get('next');
    if (n && n.startsWith('/') && !n.startsWith('//')) {
      setNextPath(n);
    }

    refreshSession().finally(() => setChecking(false));
  }, [refreshSession]);

  async function handleSavePassword(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPw) {
      toast.error('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sk_token') : null;
      const res = await fetch(`${SERVICE_URLS.auth}/api/auth/set-password`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save password');
      if (data.user) {
        updateUser(data.user);
      }
      toast.success(data.message || 'New password saved!');
      const target =
        data.user?.role === 'ADMIN'
          ? '/admin'
          : data.user?.studentId
          ? `/portfolio/${data.user.studentId}`
          : nextPath || '/notes';
      router.refresh();
      window.location.assign(target);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save password');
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
              eyebrow="GOOGLE ACCOUNT LINKED"
              headlineLines={['Secure Your', 'Student Portal', 'With A Password']}
              quote="Your Google account is connected. Set a personal password so you can also sign in anytime with your Student ID or email."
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
              <h1 className={styles.title}>Set New Password</h1>
              <p className={styles.subtitle}>
                Create a password for your SK KeyCode account so you can log in with email, Student ID, or Google.
              </p>

              {checking ? (
                <div className={styles.infoBox}>Verifying your Google session...</div>
              ) : !user ? (
                <div className={styles.infoBox}>
                  Please sign in with Google first to set your account password.
                  <div style={{ marginTop: 12 }}>
                    <Link href="/auth/login" className={styles.submitBtnLink}>
                      Go to Sign In
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <div className={styles.verifiedPill}>
                    <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0 }} />
                    <div>
                      <div className={styles.verifiedName}>{user.name}</div>
                      <div className={styles.verifiedSub}>
                        {user.email} &bull; {user.studentId}
                      </div>
                    </div>
                  </div>

                  <form className={styles.form} onSubmit={handleSavePassword}>
                    <div className={styles.field}>
                      <label htmlFor="new-password" className={styles.label}>
                        New Password
                      </label>
                      <div className={styles.inputWrap}>
                        <input
                          id="new-password"
                          name="password"
                          type={showPw ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          className={`${styles.input} ${styles.inputPassword}`}
                          placeholder="Create a password (min 6 chars)"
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

                    {password && (
                      <div className={styles.strengthRow}>
                        <div className={styles.strengthTrack}>
                          <div
                            className={styles.strengthFill}
                            style={{ width: `${strength.pct}%`, background: strength.color }}
                          />
                        </div>
                        <span className={styles.strengthLabel} style={{ color: strength.color }}>
                          {strength.label}
                        </span>
                      </div>
                    )}

                    <div className={styles.field}>
                      <label htmlFor="confirm-password" className={styles.label}>
                        Confirm New Password
                      </label>
                      <input
                        id="confirm-password"
                        name="confirmPassword"
                        type={showPw ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        className={styles.input}
                        placeholder="Re-enter your new password"
                        value={confirmPw}
                        onChange={(e) => setConfirmPw(e.target.value)}
                      />
                    </div>

                    <div className={styles.actionStack}>
                      <button type="submit" className={styles.submitBtn} disabled={loading}>
                        {loading ? 'Saving Password...' : 'Save Password & Continue'}
                      </button>
                      <Link
                        href={
                          user?.role === 'ADMIN'
                            ? '/admin'
                            : user?.studentId
                            ? `/portfolio/${user.studentId}`
                            : nextPath || '/notes'
                        }
                        className={styles.skipBtn}
                      >
                        Skip for now &amp; open Profile
                      </Link>
                    </div>
                  </form>
                </>
              )}
            </div>

            <p className={styles.footerText}>
              <ShieldCheck size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
              Protected with bcrypt encryption in MongoDB Atlas
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
