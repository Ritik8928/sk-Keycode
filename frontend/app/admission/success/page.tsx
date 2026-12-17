'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Check, Download, Home, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAdmissionStore } from '@/hooks/useAdmissionStore';
import { SERVICE_URLS } from '@/lib/api';
import {
  AdmissionPDFData,
  AdmissionPDFPreview,
  generateAdmissionPDF,
} from '@/components/PDFGenerator/PDFGenerator';
import styles from './page.module.css';

function SuccessContent() {
  const params = useSearchParams();
  const appIdParam = params.get('appId');
  const receiptToken = params.get('token');
  const lastSubmitted = useAdmissionStore((s) => s.lastSubmitted);

  const [record, setRecord] = useState<AdmissionPDFData | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    confetti({
      particleCount: 90,
      spread: 70,
      origin: { y: 0.6 },
    });
  }, []);

  useEffect(() => {
    let active = true;
    async function loadApplication() {
      if (appIdParam) {
        try {
          const tokenQ = receiptToken ? `?token=${encodeURIComponent(receiptToken)}` : '';
          const res = await fetch(`${SERVICE_URLS.admission}/api/admission/${encodeURIComponent(appIdParam)}${tokenQ}`, {
            credentials: 'include',
          });
          if (res.ok) {
            const data = await res.json();
            if (active && data.application) {
              setRecord(data.application);
              setLoading(false);
              return;
            }
          }
        } catch {
          // Fall back to Zustand persisted submission below
        }
      }
      if (active && lastSubmitted && (!appIdParam || lastSubmitted.applicationId === appIdParam)) {
        setRecord(lastSubmitted);
      }
      if (active) setLoading(false);
    }
    loadApplication();
    return () => {
      active = false;
    };
  }, [appIdParam, receiptToken, lastSubmitted]);

  async function handleDownload() {
    if (!record) return;
    setDownloading(true);
    try {
      await generateAdmissionPDF(record);
      toast.success(`Downloaded SK-Classes-Admission-${record.applicationId}.pdf`);
    } catch {
      toast.error('PDF generation failed. Please try again.');
    } finally {
      setDownloading(false);
    }
  }

  if (loading) {
    return (
      <div className={styles.wrapper}>
        <Loader2 size={36} className="animate-spin mx-auto" />
        <p style={{ marginTop: 12, color: 'var(--text-secondary)' }}>Loading application details...</p>
      </div>
    );
  }

  if (!record) {
    return (
      <div className={styles.wrapper}>
        <h1 className={styles.title}>No Application Found</h1>
        <p className={styles.bilingualBox}>
          Please submit a new admission form first to generate your Application ID and PDF acknowledgment.
        </p>
        <div className={styles.btnRow}>
          <Link href="/admission" className={styles.downloadBtn}>
            Go to Admission Form
          </Link>
          <Link href="/" className={styles.homeBtn}>
            <Home size={18} /> Go to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <motion.div
        className={styles.checkCircle}
        initial={{ scale: 0, rotate: -45 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 14 }}
      >
        <Check size={42} strokeWidth={3} />
      </motion.div>

      <h1 className={styles.title}>🎉 Application Submitted Successfully!</h1>

      <div className={styles.idCard}>
        <span className={styles.idLabel}>Your Official Application ID</span>
        <span className={styles.idValue}>{record.applicationId}</span>
      </div>

      <div className={styles.bilingualBox}>
        <p>
          Aapki application process ho rahi hai. Hum aapko 24-48 ghante me call/WhatsApp par inform karenge.
        </p>
        <p>
          Your admission is in process. Please download and keep your Black &amp; White acknowledgment PDF safe for future reference.
        </p>
      </div>

      <div className={styles.btnRow}>
        <button className={styles.downloadBtn} onClick={handleDownload} disabled={downloading}>
          <Download size={19} />
          {downloading ? 'Generating B&W PDF...' : 'Download Acknowledgment PDF'}
        </button>
        <Link href="/" className={styles.homeBtn}>
          <Home size={18} /> Go to Home
        </Link>
      </div>

      <div className={styles.previewSection}>
        <div className={styles.previewLabel}>
          Static Black &amp; White Acknowledgment PDF Preview
        </div>
        <AdmissionPDFPreview data={record} />
      </div>
    </div>
  );
}

export default function AdmissionSuccessPage() {
  return (
    <Suspense fallback={<div className={styles.wrapper}>Loading...</div>}>
      <SuccessContent />
    </Suspense>
  );
}
