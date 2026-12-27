'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { Mail, MapPin, MessageCircle, Phone, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { INSTITUTE_CONFIG } from '@/lib/api';
import styles from './Footer.module.css';

const WHATSAPP_NUMBER = '919820214679';

const ROADMAP_LINKS = [
  { label: 'Learn Python', href: '/notes/python' },
  { label: 'Java', href: '/notes/java' },
  { label: 'C', href: '/notes/c' },
  { label: 'C++', href: '/notes/cpp' },
  { label: 'DSA', href: '/notes/dsa' },
  { label: 'Competitive Programming', href: '/practice' },
  { label: 'More Roadmaps', href: '/notes' },
];

const COMPANY_LINKS = [
  { label: 'About Us', href: '/about' },
  { label: 'Contact Us', href: '/contact' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'AI Tutor', href: '/chatbot' },
  { label: 'Codelab', href: '/editor' },
];

interface EnquiryFormState {
  name: string;
  mobile: string;
  email: string;
  subject: string;
  message: string;
}

type EnquiryErrors = Partial<Record<keyof EnquiryFormState, string>>;

const INITIAL_FORM: EnquiryFormState = {
  name: '',
  mobile: '',
  email: '',
  subject: '',
  message: '',
};

export function validateQuickEnquiry(form: EnquiryFormState): EnquiryErrors {
  const errors: EnquiryErrors = {};
  const trimmedName = form.name.trim();
  const cleanDigits = form.mobile.replace(/\D/g, '');
  const trimmedEmail = form.email.trim();
  const trimmedSubject = form.subject.trim();
  const trimmedMessage = form.message.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Please enter your name.';
  }
  if (cleanDigits.length < 10 || cleanDigits.length > 15) {
    errors.mobile = 'Enter a valid mobile number (10-15 digits).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (trimmedSubject.length < 2) {
    errors.subject = 'Please enter an enquiry subject.';
  }
  if (trimmedMessage.length < 5) {
    errors.message = 'Please enter a short message (min 5 chars).';
  }

  return errors;
}

export function buildQuickEnquiryWhatsAppUrl(form: EnquiryFormState): string {
  const messageLines = [
    `Hello ${INSTITUTE_CONFIG.founderName} (SK-KeyCode),`,
    '',
    'I would like to submit a Quick Enquiry:',
    `*Name:* ${form.name.trim()}`,
    `*Mobile Number:* ${form.mobile.trim()}`,
    `*Email:* ${form.email.trim()}`,
    `*Subject:* ${form.subject.trim()}`,
    `*Message:* ${form.message.trim()}`,
  ].join('\n');

  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(messageLines)}`;
}

export default function Footer() {
  const [form, setForm] = useState<EnquiryFormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<EnquiryErrors>({});

  const handleFieldChange = (field: keyof EnquiryFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleQuickEnquirySubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const validationErrors = validateQuickEnquiry(form);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error('Please fill all required enquiry fields correctly.');
      return;
    }

    const whatsappUrl = buildQuickEnquiryWhatsAppUrl(form);
    const openedWindow = window.open(whatsappUrl, '_blank');
    if (openedWindow) {
      openedWindow.opener = null;
    } else {
      window.location.assign(whatsappUrl);
    }

    toast.success('Redirecting to WhatsApp with your enquiry details.');
    setForm(INITIAL_FORM);
    setErrors({});
  };

  return (
    <footer className={styles.footer} id="site-footer">
      <div className={styles.inner}>
        <div className={styles.grid}>
          {/* Column 1 - Brand & Contact */}
          <div className={styles.col}>
            <Link href="/" className={styles.brandHeader}>
              <span className={styles.brandLogoWrap}>
                <img
                  src="/logo.svg"
                  alt="SK-KeyCode Logo"
                  width={40}
                  height={40}
                  className={styles.brandLogo}
                />
              </span>
              <div>
                <div className={styles.brandTitle}>SK-KeyCode</div>
                <div className={styles.brandTag}>Learn to Code</div>
              </div>
            </Link>

            <div className={styles.contactList}>
              <div className={styles.contactItem}>
                <UserCheck size={16} className={styles.contactIcon} aria-hidden="true" />
                <span className={styles.contactLabel}>Sahil Ibrahim Khan (Professor)</span>
              </div>

              <div className={styles.contactItem}>
                <MapPin size={16} className={styles.contactIcon} aria-hidden="true" />
                <span>
                  <strong className={styles.contactLabel}>Address:</strong> Patel Mohalla, Near Jama
                  Masjid, Panvel, Navi Mumbai, Maharashtra &ndash; 410206
                </span>
              </div>

              <div className={styles.contactItem}>
                <Phone size={16} className={styles.contactIcon} aria-hidden="true" />
                <span>
                  <strong className={styles.contactLabel}>Phone/WhatsApp:</strong>{' '}
                  <a
                    href={`https://wa.me/${WHATSAPP_NUMBER}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.contactLink}
                  >
                    9820214679
                  </a>
                </span>
              </div>

              <div className={styles.contactItem}>
                <Mail size={16} className={styles.contactIcon} aria-hidden="true" />
                <span>
                  <strong className={styles.contactLabel}>Email:</strong>{' '}
                  <a href="mailto:skclassess1@gmail.com" className={styles.contactLink}>
                    skclassess1@gmail.com
                  </a>
                </span>
              </div>
            </div>

            <div className={styles.socialSection}>
              <div className={styles.socialTitle}>Find us Online</div>
              <div className={styles.socialRow}>
                <a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  title="Instagram"
                  className={styles.socialBtn}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                </a>

                <a
                  href="https://facebook.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  title="Facebook"
                  className={styles.socialBtn}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                  </svg>
                </a>

                <a
                  href="https://linkedin.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                  title="LinkedIn"
                  className={styles.socialBtn}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                    <rect width="4" height="12" x="2" y="9" />
                    <circle cx="4" cy="4" r="2" />
                  </svg>
                </a>

                <a
                  href="https://x.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="X"
                  title="X"
                  className={styles.socialBtn}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          {/* Column 2 - Roadmaps */}
          <div className={styles.col}>
            <h3 className={styles.colTitle}>Roadmaps</h3>
            <ul className={styles.linkList}>
              {ROADMAP_LINKS.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className={styles.navLink}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3 - Company */}
          <div className={styles.col}>
            <h3 className={styles.colTitle}>Company</h3>
            <ul className={styles.linkList}>
              {COMPANY_LINKS.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className={styles.navLink}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4 - Quick Enquiry */}
          <div className={styles.col}>
            <h3 className={styles.colTitle}>Quick Enquiry</h3>
            <div className={styles.formCard}>
              <form className={styles.form} onSubmit={handleQuickEnquirySubmit} noValidate>
                <div className={styles.formRow}>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="footer-enquiry-name" className={styles.fieldLabel}>
                      Name <span className={styles.requiredMark}>*</span>
                    </label>
                    <input
                      id="footer-enquiry-name"
                      name="name"
                      type="text"
                      required
                      placeholder="Enter name"
                      value={form.name}
                      onChange={(e) => handleFieldChange('name', e.target.value)}
                      className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
                      aria-invalid={Boolean(errors.name)}
                    />
                    {errors.name && <span className={styles.errorText}>{errors.name}</span>}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="footer-enquiry-mobile" className={styles.fieldLabel}>
                      Mobile Number <span className={styles.requiredMark}>*</span>
                    </label>
                    <input
                      id="footer-enquiry-mobile"
                      name="mobile"
                      type="tel"
                      inputMode="tel"
                      required
                      placeholder="Enter number"
                      value={form.mobile}
                      onChange={(e) => handleFieldChange('mobile', e.target.value)}
                      className={`${styles.input} ${errors.mobile ? styles.inputError : ''}`}
                      aria-invalid={Boolean(errors.mobile)}
                    />
                    {errors.mobile && <span className={styles.errorText}>{errors.mobile}</span>}
                  </div>
                </div>

                <div className={styles.formRow}>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="footer-enquiry-email" className={styles.fieldLabel}>
                      Email <span className={styles.requiredMark}>*</span>
                    </label>
                    <input
                      id="footer-enquiry-email"
                      name="email"
                      type="email"
                      required
                      placeholder="Enter email"
                      value={form.email}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
                      aria-invalid={Boolean(errors.email)}
                    />
                    {errors.email && <span className={styles.errorText}>{errors.email}</span>}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="footer-enquiry-subject" className={styles.fieldLabel}>
                      Subject <span className={styles.requiredMark}>*</span>
                    </label>
                    <input
                      id="footer-enquiry-subject"
                      name="subject"
                      type="text"
                      required
                      placeholder="Course / Batch"
                      value={form.subject}
                      onChange={(e) => handleFieldChange('subject', e.target.value)}
                      className={`${styles.input} ${errors.subject ? styles.inputError : ''}`}
                      aria-invalid={Boolean(errors.subject)}
                    />
                    {errors.subject && <span className={styles.errorText}>{errors.subject}</span>}
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="footer-enquiry-message" className={styles.fieldLabel}>
                    Message <span className={styles.requiredMark}>*</span>
                  </label>
                  <textarea
                    id="footer-enquiry-message"
                    name="message"
                    rows={2}
                    required
                    placeholder="Your message..."
                    value={form.message}
                    onChange={(e) => handleFieldChange('message', e.target.value)}
                    className={`${styles.textarea} ${errors.message ? styles.inputError : ''}`}
                    aria-invalid={Boolean(errors.message)}
                  />
                  {errors.message && <span className={styles.errorText}>{errors.message}</span>}
                </div>

                <button type="submit" className={styles.submitBtn}>
                  <MessageCircle size={17} aria-hidden="true" />
                  WhatsApp Enquiry
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className={styles.bottomBar}>
          <p className={styles.copyright}>&copy; 2026 SK-KeyCode. All Rights Reserved.</p>
        </div>
      </div>
    </footer>
  );
}
