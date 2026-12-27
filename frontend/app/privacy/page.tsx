import Link from 'next/link';
import { INSTITUTE_CONFIG } from '@/lib/api';
import styles from './page.module.css';

export const metadata = {
  title: 'Privacy Policy | SK-KeyCode — SK Classes',
  description:
    'Privacy Policy describing how SK-KeyCode and SK Classes collect, use, and protect student registration and enquiry data.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className={styles.wrapper}>
      <header className={styles.hero}>
        <div className={styles.eyebrow}>
          <span className={styles.dot} /> PRIVACY POLICY &bull; SK-KEYCODE
        </div>
        <h1 className={styles.title}>Privacy Policy</h1>
        <p className={styles.subtitle}>
          Effective Date: January 1, 2026 &mdash; How SK-KeyCode ({INSTITUTE_CONFIG.name}) handles
          student account information, course enquiries, and learning progress data.
        </p>
      </header>

      <div className={styles.card}>
        <section className={styles.section}>
          <h2>1. Information We Collect</h2>
          <p>
            When you register for a student account, submit an admission or Join Us request, or send
            a quick WhatsApp enquiry on SK-KeyCode, we may collect:
          </p>
          <ul>
            <li>Your full name, email address, and mobile/WhatsApp number.</li>
            <li>Selected programming roadmaps, coursework submissions, and learning progress.</li>
            <li>Messages and enquiry subjects you voluntarily submit to contact our faculty.</li>
          </ul>
        </section>

        <section className={styles.section}>
          <h2>2. How We Use Your Information</h2>
          <p>We use your information strictly to deliver educational services at {INSTITUTE_CONFIG.name}:</p>
          <ul>
            <li>Creating and managing student access, official Student IDs, and class notifications.</li>
            <li>Responding promptly to admissions, roadmap guidance, and WhatsApp enquiries.</li>
            <li>Sharing assignments, class announcements, and feedback on coding exercises.</li>
          </ul>
        </section>

        <section className={styles.section}>
          <h2>3. Data Protection &amp; Third-Party Sharing</h2>
          <p>
            We never sell, rent, or trade student personal details to third-party advertisers. Quick
            Enquiry submissions sent via the WhatsApp Enquiry button open WhatsApp directly with
            your entered message so you remain in control before pressing send.
          </p>
        </section>

        <section className={styles.section}>
          <h2>4. Contact &amp; Data Requests</h2>
          <p>
            For questions, corrections, or removal requests regarding your records, reach out to our
            faculty directly:
          </p>
          <div className={styles.contactBox}>
            <span>
              <strong>Instructor:</strong> {INSTITUTE_CONFIG.founderName} ({INSTITUTE_CONFIG.designation})
            </span>
            <span>
              <strong>Address:</strong> Patel Mohalla, Near Jama Masjid, Panvel, Navi Mumbai,
              Maharashtra &ndash; 410206
            </span>
            <span>
              <strong>Phone / WhatsApp:</strong>{' '}
              <a href={`tel:+${INSTITUTE_CONFIG.whatsappNumber}`}>{INSTITUTE_CONFIG.mobile}</a>
            </span>
            <span>
              <strong>Email:</strong>{' '}
              <a href={`mailto:${INSTITUTE_CONFIG.email}`}>{INSTITUTE_CONFIG.email}</a>
            </span>
            <span>
              <strong>Need direct help?</strong> Visit our{' '}
              <Link href="/contact">Contact Us</Link> page.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
