'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Building2, Mail, MapPin, MessageCircle, Phone, Send, UserCheck } from 'lucide-react';
import { INSTITUTE_CONFIG, SERVICE_URLS, getWhatsAppEnquiryUrl } from '@/lib/api';
import styles from './page.module.css';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch(`${SERVICE_URLS.contact}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');
      toast.success(data.message || 'Message received!');
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send message');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <h1 className={styles.title}>Contact {INSTITUTE_CONFIG.name}</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Questions about courses, batch timings, or fees? Send us a message or chat on WhatsApp!
        </p>
      </div>

      <div className={styles.grid}>
        <div className={styles.infoCard}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 18 }}>Institute Details</h2>

          <div className={styles.infoItem}>
            <Building2 size={20} color="var(--primary)" />
            <div>
              <strong>Institute &amp; Category</strong>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                {INSTITUTE_CONFIG.name} &bull; {INSTITUTE_CONFIG.type}
              </p>
            </div>
          </div>

          <div className={styles.infoItem}>
            <UserCheck size={20} color="var(--primary)" />
            <div>
              <strong>Founder &amp; {INSTITUTE_CONFIG.designation}</strong>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                {INSTITUTE_CONFIG.founderName} ({INSTITUTE_CONFIG.designation})
              </p>
            </div>
          </div>

          <div className={styles.infoItem}>
            <MapPin size={20} color="var(--primary)" />
            <div>
              <strong>Address</strong>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                {INSTITUTE_CONFIG.address}
              </p>
            </div>
          </div>

          <div className={styles.infoItem}>
            <Phone size={20} color="var(--primary)" />
            <div>
              <strong>Mobile &amp; WhatsApp</strong>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                {INSTITUTE_CONFIG.phone} (WhatsApp: {INSTITUTE_CONFIG.mobile})
              </p>
            </div>
          </div>

          <div className={styles.infoItem}>
            <Mail size={20} color="var(--primary)" />
            <div>
              <strong>Email</strong>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>{INSTITUTE_CONFIG.email}</p>
            </div>
          </div>

          <a
            href={getWhatsAppEnquiryUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.whatsappBtn}
          >
            <MessageCircle size={19} /> Instant WhatsApp Enquiry
          </a>
        </div>

        <div className={styles.formCard}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 16 }}>Send Us a Message</h2>
          <form className={styles.form} onSubmit={handleSubmit}>
            <input className={styles.input} required placeholder="Your Name" value={name} onChange={(e) => setName(e.target.value)} />
            <input className={styles.input} required type="email" placeholder="Your Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input className={styles.input} placeholder="Phone Number (Optional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <input className={styles.input} required placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
            <textarea className={styles.textarea} required rows={4} placeholder="Write your message (min 10 chars)..." value={message} onChange={(e) => setMessage(e.target.value)} />
            <button type="submit" className={styles.submitBtn} disabled={sending}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Send size={16} /> {sending ? 'Sending...' : 'Send Message'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
