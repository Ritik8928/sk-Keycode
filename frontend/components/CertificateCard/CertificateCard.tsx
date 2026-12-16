'use client';

import { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import styles from './CertificateCard.module.css';

export interface ChallengeCertificateData {
  certificateUuid: string;
  studentName: string;
  studentId?: string;
  courseName?: string;
  teacherName?: string;
  academyName?: string;
  issueDate: string;
  solvedCount?: number;
}

function formatCertDate(raw: string): string {
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function CornerOrnament({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M6 6 C26 6, 36 16, 42 30 C32 22, 22 18, 12 20 C22 24, 28 32, 30 42 C16 36, 6 26, 6 6 Z"
        fill="#c9a653"
      />
      <circle cx="14" cy="14" r="2.6" fill="#a88332" />
    </svg>
  );
}

function CenterOrnament({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 180 32" className={className} aria-hidden="true">
      <path
        d="M90 6 C80 18, 66 20, 52 14 C64 24, 78 24, 90 14 C102 24, 116 24, 128 14 C114 20, 100 18, 90 6 Z"
        fill="#c9a653"
      />
      <path d="M12 16 H68 M112 16 H168" stroke="#c9a653" strokeWidth="1.4" />
      <circle cx="90" cy="7" r="3" fill="#c9a653" />
    </svg>
  );
}

function CertificateCanvas({
  data,
  isExport = false,
}: {
  data: ChallengeCertificateData;
  isExport?: boolean;
}) {
  const academy = data.academyName || 'SK Classes';
  const teacher = data.teacherName || 'Sahil Khan';
  const course = data.courseName || '10 Coding Challenges Mastery Program';
  const formattedDate = formatCertDate(data.issueDate || new Date().toISOString());

  return (
    <div className={isExport ? styles.certExportSheet : styles.certSheet}>
      {/* Subtle diagonal parchment pattern */}
      <svg className={styles.patternBg} viewBox="0 0 1000 700" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id={isExport ? 'diagExp' : 'diagPrev'} width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M0 24 L24 0 L48 24 L24 48 Z" fill="none" stroke="rgba(201,166,83,0.11)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1000" height="700" fill={`url(#${isExport ? 'diagExp' : 'diagPrev'})`} />
      </svg>

      {/* Gold double border frame */}
      <div className={styles.goldOuterBorder} />
      <div className={styles.goldInnerBorder} />

      <CornerOrnament className={`${styles.corner} ${styles.cornerTL}`} />
      <CornerOrnament className={`${styles.corner} ${styles.cornerTR}`} />
      <CornerOrnament className={`${styles.corner} ${styles.cornerBL}`} />
      <CornerOrnament className={`${styles.corner} ${styles.cornerBR}`} />

      <CenterOrnament className={styles.topOrnament} />
      <CenterOrnament className={styles.bottomOrnament} />

      <div className={styles.contentWrap}>
        <h2 className={styles.mainHeading}>Certificate of Completion</h2>
        <p className={styles.certifyLead}>This is to certify that</p>

        <div className={styles.studentName}>{data.studentName}</div>

        <p className={styles.bodyCopy}>
          has successfully completed the <strong>{course}</strong> on{' '}
          <strong>{formattedDate}</strong>, demonstrating commitment to academic excellence.
        </p>

        <div className={styles.bottomGrid}>
          {/* Left: Academy & Teacher */}
          <div className={styles.sideCol}>
            <div className={styles.smallLabel}>Presented by</div>
            <div className={styles.navyBanner}>{academy}</div>
            <div className={styles.signatureScript}>{teacher}</div>
            <div className={styles.roleCaption}>Teacher &bull; Professor</div>
          </div>

          {/* Center: Official SK Classes Stamp Seal */}
          <div className={styles.stampCol}>
            <img
              src="/images/sk-stamp.jpg"
              alt="SK Classes Authorized Signature Stamp Seal"
              className={styles.stampImg}
              crossOrigin="anonymous"
            />
          </div>

          {/* Right: Certificate UUID */}
          <div className={styles.sideCol}>
            <div className={styles.smallLabel}>Certificate No</div>
            <div className={styles.navyBannerMono}>{data.certificateUuid}</div>
            {data.studentId && (
              <div className={styles.roleCaption}>Student ID: {data.studentId}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CertificateCard({
  data,
  showDownload = true,
}: {
  data: ChallengeCertificateData;
  showDownload?: boolean;
}) {
  const exportRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  async function handleDownloadPDF() {
    if (!exportRef.current) return;
    setDownloading(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);

      const canvas = await html2canvas(exportRef.current, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: '#fcf8ea',
        width: 1123,
        height: 794,
      });

      const imgData = canvas.toDataURL('image/png');
      const doc = new jsPDF('l', 'mm', 'a4');
      doc.addImage(imgData, 'PNG', 0, 0, 297, 210);
      doc.save(`SK-Classes-Certificate-${data.certificateUuid}.pdf`);
      toast.success('Official SK Classes Certificate PDF downloaded!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not generate Certificate PDF');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className={styles.container}>
      {showDownload && (
        <div className={styles.toolbar}>
          <div>
            <strong className={styles.toolbarTitle}>Official SK Classes Certificate of Completion</strong>
            <div className={styles.toolbarMeta}>
              Signed by Prof. {data.teacherName || 'Sahil Khan'} &bull; Certificate No: {data.certificateUuid}
            </div>
          </div>
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={downloading}
            className={styles.downloadBtn}
          >
            <Download size={16} />
            {downloading ? 'Generating PDF...' : 'Download Certificate PDF'}
          </button>
        </div>
      )}

      <div className={styles.previewFrame}>
        <CertificateCanvas data={data} />
      </div>

      {/* Offscreen fixed-dimension A4 Landscape sheet for crisp PDF export on all devices */}
      <div className={styles.offscreenHost} aria-hidden="true">
        <div ref={exportRef} style={{ width: '1123px', height: '794px' }}>
          <CertificateCanvas data={data} isExport />
        </div>
      </div>
    </div>
  );
}
