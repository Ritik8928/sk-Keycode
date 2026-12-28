'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import { Eye, EyeOff, GraduationCap, ShieldCheck } from 'lucide-react';
import { SERVICE_URLS } from '@/lib/api';
import { useAuthStore } from '@/hooks/useAuthStore';
import GoogleAuthButton from '@/components/GoogleAuthButton/GoogleAuthButton';
import AuthWavePanel, { AuthBackdropSvg } from '@/components/AuthArtwork/AuthArtwork';
import styles from './page.module.css';

type LoginMode = 'STUDENT' | 'ADMIN';

const AUTH_EASE = [0.22, 1, 0.36, 1] as const;

export default function LoginPage() {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const setAuth = useAuthStore((s) => s.setAuth);
  const logoutPhase = useAuthStore((s) => s.logoutPhase);
  const loginEntranceKey = useAuthStore((s) => s.loginEntranceKey);
  const [loginMode, setLoginMode] = useState<LoginMode>('STUDENT');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get('error');
    const modeParam = params.get('mode');
    if (modeParam === 'admin') {
      setLoginMode('ADMIN');
    }
    if (err) {
      toast.error(`Google sign-in could not be completed (${err}).`);
    }
  }, []);

  function switchMode(next: LoginMode) {
    setLoginMode(next);
    setIdentifier('');
    setPassword('');
    setShowPw(false);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${SERVICE_URLS.auth}/api/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          rememberMe,
          loginType: loginMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      setAuth(data.user, data.token);
      toast.success(
        loginMode === 'ADMIN'
          ? `Signed in to SK Classes Admin (${data.user.studentId})`
          : `Welcome back, ${data.user.name} (${data.user.studentId})!`
      );
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get('redirect');
      const target =
        loginMode === 'ADMIN' || data.user.role === 'ADMIN'
          ? '/admin'
          : redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('//')
          ? redirectTo
          : `/portfolio/${data.user.studentId}`;
      router.refresh();
      window.location.assign(target);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  const forgotHref =
    loginMode === 'ADMIN'
      ? '/auth/forgot-password?mode=admin'
      : identifier.trim()
      ? `/auth/forgot-password?identifier=${encodeURIComponent(identifier.trim())}`
      : '/auth/forgot-password';

  const holdEntrance = logoutPhase !== 'idle';

  return (
    <div className={styles.wrapper}>
      <AuthBackdropSvg />

      <motion.div
        key={loginEntranceKey}
        className={styles.frameOuter}
        initial={prefersReduced ? false : { opacity: 0, y: 20, scale: 0.978 }}
        animate={
          holdEntrance
            ? { opacity: 0, y: prefersReduced ? 0 : 20, scale: prefersReduced ? 1 : 0.978 }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={{ duration: prefersReduced ? 0 : 0.44, ease: AUTH_EASE }}
      >
        <div className={styles.authCard}>
          <motion.aside
            className={styles.visualCol}
            initial={prefersReduced ? false : { opacity: 0, x: -14 }}
            animate={
              holdEntrance
                ? { opacity: 0, x: prefersReduced ? 0 : -14 }
                : { opacity: 1, x: 0 }
            }
            transition={{ duration: prefersReduced ? 0 : 0.46, delay: prefersReduced || holdEntrance ? 0 : 0.06, ease: AUTH_EASE }}
          >
            <AuthWavePanel
              eyebrow={loginMode === 'ADMIN' ? 'ADMINISTRATION PORTAL' : 'A WISE QUOTE'}
              headlineLines={
                loginMode === 'ADMIN'
                  ? ['SK Classes', 'Administrator', 'Control Center']
                  : ['Master Code', 'Everything You', 'Dream Of']
              }
              quote={
                loginMode === 'ADMIN'
                  ? 'Manage admissions, student IDs, courses, notes, and verified institutional security from one protected console.'
                  : 'You can achieve everything you want if you practice consistently, trust the process, and stick to your plan.'
              }
            />
          </motion.aside>

          <motion.section
            className={styles.formPanel}
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={
              holdEntrance
                ? { opacity: 0, y: prefersReduced ? 0 : 12 }
                : { opacity: 1, y: 0 }
            }
            transition={{ duration: prefersReduced ? 0 : 0.42, delay: prefersReduced || holdEntrance ? 0 : 0.1, ease: AUTH_EASE }}
          >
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
              <div className={styles.roleTabs} role="tablist" aria-label="Select Login Role">
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginMode === 'STUDENT'}
                  className={`${styles.roleTab} ${loginMode === 'STUDENT' ? styles.roleTabActive : ''}`}
                  onClick={() => switchMode('STUDENT')}
                >
                  <GraduationCap size={15} />
                  <span>Student Login</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginMode === 'ADMIN'}
                  className={`${styles.roleTab} ${loginMode === 'ADMIN' ? styles.roleTabActive : ''}`}
                  onClick={() => switchMode('ADMIN')}
                >
                  <ShieldCheck size={15} />
                  <span>Admin Login</span>
                </button>
              </div>

              <h1 className={styles.title}>
                {loginMode === 'ADMIN' ? 'Admin Sign In' : 'Welcome Back'}
              </h1>
              <p className={styles.subtitle}>
                {loginMode === 'ADMIN'
                  ? 'Enter your fixed SK Classes Admin User ID and password'
                  : 'Enter your email or Student ID and password to access your account'}
              </p>

              <form className={styles.form} onSubmit={handleLogin}>
                <div className={styles.field}>
                  <label htmlFor="login-identifier" className={styles.label}>
                    {loginMode === 'ADMIN' ? 'Admin User ID' : 'Email or Student ID'}
                  </label>
                  <input
                    id="login-identifier"
                    name="identifier"
                    required
                    autoComplete="username"
                    className={styles.input}
                    placeholder={
                      loginMode === 'ADMIN'
                        ? 'Enter your Admin User ID'
                        : 'Enter your email or ID (S001 / SKS-0001-2026)'
                    }
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="login-password" className={styles.label}>
                    Password
                  </label>
                  <div className={styles.inputWrap}>
                    <input
                      id="login-password"
                      name="password"
                      type={showPw ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      className={`${styles.input} ${styles.inputPassword}`}
                      placeholder="Enter your password"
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

                <div className={styles.metaRow}>
                  <label className={styles.rememberLabel}>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className={styles.checkbox}
                    />
                    <span>Remember me</span>
                  </label>
                  <Link href={forgotHref} className={styles.forgotLink}>
                    Forgot Password
                  </Link>
                </div>

                <div className={styles.actionStack}>
                  <button type="submit" className={styles.submitBtn} disabled={loading}>
                    {loading
                      ? 'Signing in...'
                      : loginMode === 'ADMIN'
                      ? 'Sign In as Admin'
                      : 'Sign In'}
                  </button>
                  {loginMode === 'STUDENT' && (
                    <GoogleAuthButton mode="login" label="Sign In with Google" />
                  )}
                </div>
              </form>
            </div>

            {loginMode === 'STUDENT' ? (
              <p className={styles.footerText}>
                Don&apos;t have an account?{' '}
                <Link href="/auth/register" className={styles.footerLink}>
                  Sign Up
                </Link>
              </p>
            ) : (
              <p className={styles.footerText}>
                Restricted to authorized SK Classes administration only
              </p>
            )}
          </motion.section>
        </div>
      </motion.div>
    </div>
  );
}
