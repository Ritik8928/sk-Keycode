'use client';

import Link from 'next/link';
import { ArrowRight, CheckCircle2, GraduationCap, MessageCircle } from 'lucide-react';
import { getWhatsAppEnquiryUrl } from '@/lib/api';
import styles from './AdmissionCard.module.css';

interface AdmissionCardProps {
  showIdHighlights?: boolean;
}

export default function AdmissionCard({ showIdHighlights = true }: AdmissionCardProps) {
  return (
    <section className={styles.card} aria-label="New Admission Banner">
      <div className={styles.inner}>
        <div>
          <div className={styles.badge}>
            <GraduationCap size={15} /> Admissions Open 2026–27
          </div>
          <h2 className={styles.title}>
            Start Your Coding Journey at SK Classes
          </h2>
          <p className={styles.desc}>
            Join SK Classes in under 2 minutes for C, C++, Java, Python, DSA, or Full Stack batches
            and unlock your personal Student ID and learning portal.
          </p>
          <div className={styles.highlights}>
            <span><CheckCircle2 size={15} color="#10b981" /> Morning / Evening / Weekend Batches</span>
            {showIdHighlights && (
              <>
                <span><CheckCircle2 size={15} color="#10b981" /> Instant Application ID (APP#####)</span>
                <span><CheckCircle2 size={15} color="#10b981" /> Personal Student ID &amp; Portal</span>
              </>
            )}
          </div>
        </div>

        <div className={styles.actions}>
          <Link href="/admission" className={styles.applyBtn}>
            Join SK <ArrowRight size={18} />
          </Link>
          <a
            href={getWhatsAppEnquiryUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.whatsappBtn}
          >
            <MessageCircle size={17} /> Enquire on WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
