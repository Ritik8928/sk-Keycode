'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { INSTITUTE_CONFIG, getWhatsAppEnquiryUrl } from '@/lib/api';
import styles from './Footer.module.css';

export default function Footer() {
  const [learnOpen, setLearnOpen] = useState(false);
  const [instituteOpen, setInstituteOpen] = useState(false);

  return (
    <footer className={styles.footer}>
      <div className={styles.grid}>
        <div className={styles.col}>
          <div className={styles.brandRow}>
            <img
              src="/logo.svg"
              alt="SK Classes — Key of Success Logo"
              width={36}
              height={36}
              className={styles.footerLogo}
            />
            <div className={styles.brandTitle}>
              SK KeyCode — {INSTITUTE_CONFIG.name}
            </div>
          </div>
          <p className={styles.desc}>
            &ldquo;{INSTITUTE_CONFIG.tagline}&rdquo; — Full-stack coding institute empowering students across C, C++, Java, Python, DSA, SQL, and Web Development.
          </p>
        </div>

        <div className={styles.col}>
          <div className={styles.desktopHeading}>Learn</div>
          <button
            type="button"
            className={styles.accordionBtn}
            aria-expanded={learnOpen}
            onClick={() => setLearnOpen((v) => !v)}
          >
            <span>Learn</span>
            <ChevronDown size={16} className={learnOpen ? styles.chevOpen : styles.chev} />
          </button>
          <div className={`${styles.links} ${learnOpen ? styles.linksOpen : styles.linksCollapsed}`}>
            <Link href="/notes" prefetch={false}>Learn (Structured Notes)</Link>
            <Link href="/editor" prefetch={false}>CodeLab Editor</Link>
            <Link href="/practice" prefetch={false}>Challenges (100)</Link>
            <Link href="/chatbot" prefetch={false}>SK Tutor (AI Mentor)</Link>
          </div>
        </div>

        <div className={styles.col}>
          <div className={styles.desktopHeading}>Institute</div>
          <button
            type="button"
            className={styles.accordionBtn}
            aria-expanded={instituteOpen}
            onClick={() => setInstituteOpen((v) => !v)}
          >
            <span>Institute</span>
            <ChevronDown size={16} className={instituteOpen ? styles.chevOpen : styles.chev} />
          </button>
          <div className={`${styles.links} ${instituteOpen ? styles.linksOpen : styles.linksCollapsed}`}>
            <Link href="/admission">Join SK (Admission)</Link>
            <Link href="/about">About Us</Link>
            <Link href="/contact">Contact Us</Link>
            <a href={getWhatsAppEnquiryUrl()} target="_blank" rel="noopener noreferrer">
              WhatsApp Enquiry
            </a>
          </div>
        </div>

        <div className={styles.col}>
          <div className={styles.heading}>Campus &amp; Support</div>
          <div className={styles.links}>
            <span>{INSTITUTE_CONFIG.name} ({INSTITUTE_CONFIG.type})</span>
            <span>Founder: {INSTITUTE_CONFIG.founderName} ({INSTITUTE_CONFIG.designation})</span>
            <span>{INSTITUTE_CONFIG.address}</span>
            <span>Mobile / WhatsApp: {INSTITUTE_CONFIG.phone}</span>
            <span>{INSTITUTE_CONFIG.email}</span>
          </div>
        </div>
      </div>

      <div className={styles.bottom}>
        <span>© {new Date().getFullYear()} {INSTITUTE_CONFIG.name} • SK KeyCode Platform</span>
        <span>Copyright © {new Date().getFullYear()} RV Tech Solutions. All rights reserved.</span>
      </div>
    </footer>
  );
}
