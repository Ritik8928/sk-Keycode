'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { SERVICE_URLS } from '@/lib/api';
import { useAuthStore } from '@/hooks/useAuthStore';
import AuthWavePanel, { AuthBackdropSvg } from '@/components/AuthArtwork/AuthArtwork';
import styles from './page.module.css';

type Step = 'request' | 'otp' | 'password';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [recoveryMode, setRecoveryMode] = useState<'STUDENT' | 'ADMIN'>('STUDENT');
  const [step, setStep] = useState<Step>('request');
  const [identifier, setIdentifier] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminNotice, setAdminNotice] = useState('');
  const [adminLinkSent, setAdminLinkSent] = useState(false);

  const [maskedEmail, setMaskedEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [verifiedToken, setVerifiedToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [emailStatusNote, setEmailStatusNote] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get('identifier');
    const modeParam = params.get('mode');
    if (idParam) setIdentifier(idParam);
    if (modeParam === 'admin') {
      setRecoveryMode('ADMIN');
    }
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function handleAdminRecovery(e: React.FormEvent) {
    e.preventDefault();
    if (!adminEmail.trim()) {
      toast.error('Please enter the verified admin email address.');
      return;
    }
    setLoading(true);
    setAdminNotice('');
    setAdminLinkSent(false);
    try {
      const res = await fetch(`${SERVICE_URLS.auth}/api/auth/admin/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmail.trim(),
          origin: window.location.origin,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not initiate admin password recovery');
      setAdminLinkSent(true);
      if (data.emailSent) {
        setAdminNotice(data.message);
        toast.success('Single-use Admin reset link sent via Brevo!');
      } else {
        setAdminNotice(data.emailNotice || data.message);
        toast.info('Reset link generated cleanly; authorize Brevo IP to complete email delivery.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Admin recovery rejected');
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!identifier.trim()) {
      toast.error('Please enter your Email or Student ID.');
      return;
    }
    setLoading(true);
    setEmailStatusNote('');
    try {
      const res = await fetch(`${SERVICE_URLS.auth}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send OTP');
      setMaskedEmail(data.maskedEmail || 'your registered email');
      setStep('otp');
      setCooldown(60);
      if (data.emailSent) {
        toast.success(`6-digit OTP sent to ${data.maskedEmail || 'your email'}!`);
      } else {
        setEmailStatusNote(data.emailNotice || 'Authorize Brevo IP to enable live email delivery.');
        toast.info(data.message || 'OTP generated cleanly.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error('Please enter the 6-digit numeric OTP.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${SERVICE_URLS.auth}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), otp: otp.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'OTP verification failed');
      setVerifiedToken(data.resetToken);
      setStep('password');
      toast.success('OTP verified! Create your new password below.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid or expired OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetAndAccess(e: React.FormEvent) {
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
      const res = await fetch(`${SERVICE_URLS.auth}/api/auth/reset-password`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: verifiedToken,
          password,
          signIn: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update password');

      if (data.signedIn && data.user && data.token) {
        setAuth(data.user, data.token);
        toast.success(`Password reset! Welcome back, ${data.user.name}.`);
        router.refresh();
        const target =
          data.user.role === 'ADMIN' ? '/admin' : `/portfolio/${data.user.studentId}`;
        window.location.assign(target);
        return;
      }

      toast.success('Password updated! Please sign in with your new password.');
      router.push('/auth/login');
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
              eyebrow={recoveryMode === 'ADMIN' ? 'ADMIN SECURITY RECOVERY' : 'EMAIL OTP RECOVERY'}
              headlineLines={
                recoveryMode === 'ADMIN'
                  ? ['Verified Admin', 'Single-Use Link', 'Password Reset']
                  : ['Verify With OTP', 'Access Your', 'Account Safely']
              }
              quote={
                recoveryMode === 'ADMIN'
                  ? 'Admin password recovery is strictly locked to the verified SK Classes administrator email with a 15-minute single-use link sent via Brevo.'
                  : 'We send a secure 6-digit verification code to your registered email so only you can reset your password and enter your workspace.'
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
              {recoveryMode === 'ADMIN' ? (
                <>
                  <h1 className={styles.title}>Admin Forgot Password</h1>
                  <p className={styles.subtitle}>
                    Enter the verified SK Classes administrator email to receive a single-use 15-minute reset link via Brevo
                  </p>

                  <form className={styles.form} onSubmit={handleAdminRecovery}>
                    <div className={styles.field}>
                      <label htmlFor="admin-recovery-email" className={styles.label}>
                        Verified Admin Email
                      </label>
                      <input
                        id="admin-recovery-email"
                        name="email"
                        type="email"
                        required
                        className={styles.input}
                        placeholder="Enter verified admin email address"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                      />
                    </div>

                    <button type="submit" className={styles.submitBtn} disabled={loading}>
                      <Mail size={16} />
                      {loading ? 'Sending Reset Link...' : 'Send Admin Reset Link'}
                      <ArrowRight size={16} />
                    </button>
                  </form>

                  {adminLinkSent && (
                    <div className={styles.warnCard} style={{ marginTop: 16 }}>
                      <strong>Recovery Status:</strong> {adminNotice}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className={styles.stepIndicator}>
                    <span className={`${styles.stepPill} ${step === 'request' ? styles.stepActive : styles.stepDone}`}>
                      1. Email
                    </span>
                    <span className={styles.stepLine} />
                    <span className={`${styles.stepPill} ${step === 'otp' ? styles.stepActive : step === 'password' ? styles.stepDone : ''}`}>
                      2. OTP
                    </span>
                    <span className={styles.stepLine} />
                    <span className={`${styles.stepPill} ${step === 'password' ? styles.stepActive : ''}`}>
                      3. Password
                    </span>
                  </div>

                  {step === 'request' && (
                    <>
                      <h1 className={styles.title}>Forgot Password</h1>
                      <p className={styles.subtitle}>
                        Enter your registered Email or SK Student ID to receive a 6-digit verification OTP
                      </p>

                      <form className={styles.form} onSubmit={handleSendOtp}>
                        <div className={styles.field}>
                          <label htmlFor="fp-identifier" className={styles.label}>
                            Email or Student ID
                          </label>
                          <input
                            id="fp-identifier"
                            name="identifier"
                            required
                            className={styles.input}
                            placeholder="Enter your email or SKS ID"
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                          />
                        </div>

                        <button type="submit" className={styles.submitBtn} disabled={loading}>
                          <Mail size={16} />
                          {loading ? 'Sending OTP...' : 'Send 6-Digit OTP'}
                          <ArrowRight size={16} />
                        </button>
                      </form>
                    </>
                  )}

                  {step === 'otp' && (
                    <>
                      <h1 className={styles.title}>Enter Email OTP</h1>
                      <p className={styles.subtitle}>
                        We sent a 6-digit verification code to <strong>{maskedEmail}</strong>
                      </p>

                      {emailStatusNote && (
                        <div className={styles.warnCard}>
                          <strong>Brevo Delivery Note:</strong> {emailStatusNote}
                        </div>
                      )}

                      <form className={styles.form} onSubmit={handleVerifyOtp}>
                        <div className={styles.field}>
                          <label htmlFor="fp-otp" className={styles.label}>
                            6-Digit OTP Code
                          </label>
                          <input
                            id="fp-otp"
                            name="otp"
                            inputMode="numeric"
                            maxLength={6}
                            required
                            className={`${styles.input} ${styles.otpInput}`}
                            placeholder="000000"
                            value={otp}
                            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          />
                        </div>

                        <button type="submit" className={styles.submitBtn} disabled={loading}>
                          <KeyRound size={16} />
                          {loading ? 'Verifying OTP...' : 'Verify OTP'}
                          <ArrowRight size={16} />
                        </button>
                      </form>

                      <div className={styles.resendRow}>
                        <button
                          type="button"
                          className={styles.textBtn}
                          disabled={cooldown > 0 || loading}
                          onClick={() => handleSendOtp()}
                        >
                          {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                        </button>
                        <button
                          type="button"
                          className={styles.textBtn}
                          onClick={() => {
                            setStep('request');
                            setOtp('');
                          }}
                        >
                          Change Email / ID
                        </button>
                      </div>
                    </>
                  )}

                  {step === 'password' && (
                    <>
                      <h1 className={styles.title}>Set New Password</h1>
                      <p className={styles.subtitle}>
                        <CheckCircle2 size={14} color="#16a34a" style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                        OTP verified! Enter your new password to access your SK KeyCode account.
                      </p>

                      <form className={styles.form} onSubmit={handleResetAndAccess}>
                        <div className={styles.field}>
                          <label htmlFor="fp-new-pw" className={styles.label}>
                            New Password
                          </label>
                          <div className={styles.inputWrap}>
                            <input
                              id="fp-new-pw"
                              name="password"
                              type={showPw ? 'text' : 'password'}
                              required
                              minLength={6}
                              className={`${styles.input} ${styles.inputPassword}`}
                              placeholder="Minimum 6 characters"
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
                          <label htmlFor="fp-confirm-pw" className={styles.label}>
                            Confirm New Password
                          </label>
                          <input
                            id="fp-confirm-pw"
                            name="confirmPassword"
                            type={showPw ? 'text' : 'password'}
                            required
                            minLength={6}
                            className={styles.input}
                            placeholder="Re-enter new password"
                            value={confirmPw}
                            onChange={(e) => setConfirmPw(e.target.value)}
                          />
                        </div>

                        <button type="submit" className={styles.submitBtn} disabled={loading}>
                          {loading ? 'Updating & Signing In...' : 'Reset Password & Access Account'}
                          <ArrowRight size={16} />
                        </button>
                      </form>
                    </>
                  )}
                </>
              )}
            </div>

            <div className={styles.footerRow}>
              <Link
                href={recoveryMode === 'ADMIN' ? '/auth/login?mode=admin' : '/auth/login'}
                className={styles.footerLink}
              >
                <ArrowLeft size={14} /> {recoveryMode === 'ADMIN' ? 'Back to Admin Login' : 'Back to Sign In'}
              </Link>
              <span className={styles.secureBadge}>
                <ShieldCheck size={13} /> {recoveryMode === 'ADMIN' ? 'Brevo Reset Link' : 'Brevo OTP Security'}
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
