'use client';

import { getWhatsAppEnquiryUrl } from '@/lib/api';
import styles from './EnquiryButton.module.css';

/**
 * Floating WhatsApp Enquiry Button fixed at bottom-left of every page.
 * Opens WhatsApp Web on desktop or WhatsApp app on mobile with pre-filled SK Classes message.
 */
export default function EnquiryButton() {
  const whatsappUrl = getWhatsAppEnquiryUrl();

  return (
    <div className={styles.enquiryWrap}>
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Enquiry karein on WhatsApp"
        className={styles.enquiryBtn}
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 32 32"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M16.004 2.667C8.64 2.667 2.67 8.637 2.67 16c0 2.35.614 4.644 1.78 6.666L2.667 29.333l6.835-1.79A13.28 13.28 0 0 0 16.004 29.333c7.363 0 13.333-5.97 13.333-13.333S23.367 2.667 16.004 2.667Zm7.772 18.88c-.324.912-1.902 1.744-2.633 1.852-.674.1-1.525.142-2.463-.155-.568-.18-1.298-.42-2.234-.824-3.931-1.698-6.498-5.654-6.694-5.916-.196-.262-1.6-2.128-1.6-4.058 0-1.93 1.012-2.878 1.371-3.27.359-.393.784-.49 1.045-.49.261 0 .523.002.752.013.241.012.564-.092.883.673.326.784 1.11 2.712 1.207 2.908.098.196.163.425.033.686-.131.262-.196.425-.392.654-.196.229-.413.511-.589.686-.196.196-.4.409-.172.801.229.392 1.016 1.676 2.182 2.715 1.498 1.335 2.762 1.749 3.154 1.945.392.196.621.163.85-.098.229-.262.98-1.143 1.241-1.535.261-.393.523-.327.882-.196.36.13 2.287 1.078 2.68 1.274.392.196.654.294.752.457.098.163.098.947-.226 1.859Z" />
        </svg>
        <span className={styles.tooltip}>Enquiry karein</span>
      </a>
    </div>
  );
}
