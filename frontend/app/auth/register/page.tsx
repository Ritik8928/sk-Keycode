'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Eye, EyeOff, KeyRound, Mail } from 'lucide-react';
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

export default function RegisterPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [otp, setOtp] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [emailNote, setEmailNote] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);

  const strength = getPasswordStrength(password);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function handleSendSignupOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (loading) return;

    const cleanFirst = firstName.trim();
    const cleanMiddle = middleName.trim();
    const cleanLast = lastName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanMobile = mobile.replace(/\D/g, '');
    const name = [cleanFirst, cleanMiddle, cleanLast].filter(Boolean).join(' ');

    if (cleanFirst.length < 2) {
      toast.error('Please enter your first name (at least 2 characters).');
      return;
    }
    if (!cleanLast) {
      toast.error('Please enter your last name.');
      return;
    }
    if (!dob || new Date(dob) > new Date() || Number.isNaN(new Date(dob).getTime())) {
      toast.error('Please enter a valid date of birth.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    if (!/^\d{10}$/.test(cleanMobile)) {
      toast.error('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match. Please re-enter carefully.');
      return;
    }

    setLoading(true);
    setEmailNote('');
    try {
      const res = await fetch(`${SERVICE_URLS.auth}/api/auth/register/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: cleanFirst,
          middleName: cleanMiddle || null,
          lastName: cleanLast,
          name,
          email: cleanEmail,
          password,
          confirmPassword,
          dob,
          phone: cleanMobile,
          whatsapp: cleanMobile,
          city: '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send verification OTP');
      setMaskedEmail(data.maskedEmail || email);
      setStep('otp');
      setCooldown(60);
      if (data.emailSent) {
        toast.success(`Verification OTP sent to ${data.maskedEmail || email}!`);
      } else {
        setEmailNote(data.emailNotice || 'Authorize server IP in Brevo to enable live email delivery.');
        toast.info('OTP generated. Authorize Brevo IP to deliver live email.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send verification OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyAndRegister(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error('Please enter the 6-digit verification OTP sent to your email.');
      return;
    }
    const cleanFirst = firstName.trim();
    const cleanMiddle = middleName.trim();
    const cleanLast = lastName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanMobile = mobile.replace(/\D/g, '');
    const name = [cleanFirst, cleanMiddle, cleanLast].filter(Boolean).join(' ');
    setLoading(true);
    try {
      const res = await fetch(`${SERVICE_URLS.auth}/api/auth/register/verify-otp`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: cleanFirst,
          middleName: cleanMiddle || null,
          lastName: cleanLast,
          name,
          email: cleanEmail,
          password,
          confirmPassword,
          dob,
          phone: cleanMobile,
          whatsapp: cleanMobile,
          city: '',
          otp: otp.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Email verification failed');
      setAuth(data.user, data.token);
      toast.success(`Email verified! Your Personal Student ID is ${data.user.studentId}`);
      router.refresh();
      window.location.assign(`/portfolio/${data.user.studentId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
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
              eyebrow={step === 'otp' ? 'EMAIL VERIFICATION' : 'A WISE QUOTE'}
              headlineLines={
                step === 'otp'
                  ? ['Verify Email', 'Activate Your', 'Student ID']
                  : ['Start Coding', 'Build Your Future', 'With Discipline']
              }
              quote="Every skilled developer started with one verified account, consistent daily learning, and real code built by hand."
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
              {step === 'details' ? (
                <>
                  <h1 className={styles.title}>Create Account</h1>
                  <p className={styles.subtitle}>
                    We&apos;ll send a 6-digit OTP to verify your email
                  </p>

                  <form className={styles.form} onSubmit={handleSendSignupOtp}>
                    <div className={styles.field}>
                      <label htmlFor="reg-first-name" className={styles.label}>
                        First Name
                      </label>
                      <input
                        id="reg-first-name"
                        name="firstName"
                        required
                        autoComplete="name"
                        className={styles.input}
                        placeholder="First name"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                      />
                    </div>

                    <div className={styles.field}>
                      <label htmlFor="reg-middle-name" className={styles.label}>
                        Middle Name <span className={styles.optionalLabel}>(Optional)</span>
                      </label>
                      <input
                        id="reg-middle-name"
                        name="middleName"
                        autoComplete="additional-name"
                        className={styles.input}
                        placeholder="Middle name"
                        value={middleName}
                        onChange={(e) => setMiddleName(e.target.value)}
                      />
                    </div>

                    <div className={styles.field}>
                      <label htmlFor="reg-last-name" className={styles.label}>
                        Last Name
                      </label>
                      <input
                        id="reg-last-name"
                        name="lastName"
                        required
                        autoComplete="family-name"
                        className={styles.input}
                        placeholder="Last name"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                      />
                    </div>

                    <div className={styles.field}>
                      <label htmlFor="reg-dob" className={styles.label}>
                        Date of Birth
                      </label>
                      <input
                        id="reg-dob"
                        name="dob"
                        type="date"
                        required
                        max={new Date().toISOString().slice(0, 10)}
                        className={styles.input}
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                      />
                    </div>

                    <div className={`${styles.field} ${styles.fullSpan}`}>
                      <label htmlFor="reg-email" className={styles.label}>
                        Email Address
                      </label>
                      <input
                        id="reg-email"
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        className={styles.input}
                        placeholder="Enter your email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>

                    <div className={`${styles.field} ${styles.fullSpan}`}>
                      <label htmlFor="reg-mobile" className={styles.label}>
                        Mobile Number
                      </label>
                      <input
                        id="reg-mobile"
                        name="mobile"
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]{10}"
                        maxLength={10}
                        required
                        autoComplete="tel"
                        className={styles.input}
                        placeholder="10-digit mobile number"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      />
                    </div>

                    <div className={styles.field}>
                      <label htmlFor="reg-password" className={styles.label}>
                        Password
                      </label>
                      <div className={styles.inputWrap}>
                        <input
                          id="reg-password"
                          name="password"
                          type={showPw ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          className={`${styles.input} ${styles.inputPassword}`}
                          placeholder="Min 6 characters"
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
                      <label htmlFor="reg-confirm-password" className={styles.label}>
                        Confirm Password
                      </label>
                      <div className={styles.inputWrap}>
                        <input
                          id="reg-confirm-password"
                          name="confirmPassword"
                          type={showConfirmPw ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          className={`${styles.input} ${styles.inputPassword}`}
                          placeholder="Re-enter password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          className={styles.eyeBtn}
                          onClick={() => setShowConfirmPw((v) => !v)}
                          aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                        >
                          {showConfirmPw ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </div>

                    {(password || confirmPassword) && (
                      <div className={`${styles.strengthRow} ${styles.fullSpan}`}>
                        {password && (
                          <>
                            <div className={styles.strengthTrack}>
                              <div
                                className={styles.strengthFill}
                                style={{ width: `${strength.pct}%`, background: strength.color }}
                              />
                            </div>
                            <span className={styles.strengthLabel} style={{ color: strength.color }}>
                              {strength.label}
                            </span>
                          </>
                        )}
                        {confirmPassword && (
                          <span
                            className={styles.strengthLabel}
                            style={{ color: password === confirmPassword ? '#10b981' : '#ef4444' }}
                          >
                            {password === confirmPassword ? 'Passwords match' : 'Passwords do not match'}
                          </span>
                        )}
                      </div>
                    )}

                    <div className={`${styles.actionStack} ${styles.fullSpan}`}>
                      <button type="submit" className={styles.submitBtn} disabled={loading}>
                        <Mail size={16} />
                        {loading ? 'Sending Verification OTP...' : 'Sign Up & Verify Email'}
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <>
                  <h1 className={styles.title}>Verify Your Email</h1>
                  <p className={styles.subtitle}>
                    Enter the 6-digit verification OTP sent to <strong>{maskedEmail}</strong>
                  </p>

                  {emailNote && (
                    <div className={styles.warnCard}>
                      <strong>Brevo Delivery Note:</strong> {emailNote}
                    </div>
                  )}

                  <form className={styles.otpForm} onSubmit={handleVerifyAndRegister}>
                    <div className={styles.field}>
                      <label htmlFor="reg-otp" className={styles.label}>
                        6-Digit Verification OTP
                      </label>
                      <input
                        id="reg-otp"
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
                      {loading ? 'Verifying & Creating ID...' : 'Verify OTP & Create Account'}
                    </button>
                  </form>

                  <div className={styles.resendRow}>
                    <button
                      type="button"
                      className={styles.textBtn}
                      disabled={cooldown > 0 || loading}
                      onClick={() => handleSendSignupOtp()}
                    >
                      {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                    </button>
                    <button
                      type="button"
                      className={styles.textBtn}
                      onClick={() => {
                        setStep('details');
                        setOtp('');
                      }}
                    >
                      Edit Signup Details
                    </button>
                  </div>
                </>
              )}
            </div>

            <p className={styles.footerText}>
              Already have an account?{' '}
              <Link href="/auth/login" className={styles.footerLink}>
                Sign In
              </Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
