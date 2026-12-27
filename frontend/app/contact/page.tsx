'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Building2, Mail, MapPin, MessageCircle, Phone, Send, UserCheck } from 'lucide-react';
import { INSTITUTE_CONFIG, SERVICE_URLS, getWhatsAppEnquiryUrl } from '@/lib/api';
import styles from './page.module.css';

const COURSE_OPTIONS = [
  'General Enquiry',
  'C & C++ Mastery',
  'Java + DSA Track',
  'Python & SQL Pro',
  'Full Stack Web Development',
];

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [course, setCourse] = useState('General Enquiry');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanDigits = phone.replace(/\D/g, '');
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      toast.error('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    if (cleanDigits.length < 10 || cleanDigits.length > 15) {
      toast.error('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (cleanSubject.length < 2) {
      toast.error('Please enter an enquiry subject.');
      return;
    }
    if (cleanMessage.length < 10) {
      toast.error('Please write at least 10 characters in your message.');
      return;
    }

    setSending(true);
    try {
      const res = await fetch(`${SERVICE_URLS.contact}/api/enquiry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          phone: cleanDigits,
          subject: cleanSubject,
          course,
          message: cleanMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');
      toast.success(data.message || 'Enquiry submitted successfully!');
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setCourse('General Enquiry');
      setMessage('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send enquiry');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <h1 className={styles.title}>Contact {INSTITUTE_CONFIG.name}</h1>
        <p className={styles.subtitle}>
          Have questions about courses, batch timings, or fees? Send us an enquiry or connect directly on WhatsApp.
        </p>
      </div>

      <div className={styles.grid}>
        <div className={styles.infoCard}>
          <h2 className={styles.cardHeading}>Institute Details</h2>

          <div className={styles.infoItem}>
            <Building2 size={19} color="var(--primary)" className={styles.infoIcon} />
            <div>
              <strong>Institute &amp; Category</strong>
              <p className={styles.infoText}>
                {INSTITUTE_CONFIG.name} &bull; {INSTITUTE_CONFIG.type}
              </p>
            </div>
          </div>

          <div className={styles.infoItem}>
            <UserCheck size={19} color="var(--primary)" className={styles.infoIcon} />
            <div>
              <strong>Founder &amp; {INSTITUTE_CONFIG.designation}</strong>
              <p className={styles.infoText}>
                {INSTITUTE_CONFIG.founderName} ({INSTITUTE_CONFIG.designation})
              </p>
            </div>
          </div>

          <div className={styles.infoItem}>
            <MapPin size={19} color="var(--primary)" className={styles.infoIcon} />
            <div>
              <strong>Address</strong>
              <p className={styles.infoText}>
                {INSTITUTE_CONFIG.address}
              </p>
            </div>
          </div>

          <div className={styles.infoItem}>
            <Phone size={19} color="var(--primary)" className={styles.infoIcon} />
            <div>
              <strong>Mobile &amp; WhatsApp</strong>
              <p className={styles.infoText}>
                {INSTITUTE_CONFIG.phone} (WhatsApp: {INSTITUTE_CONFIG.mobile})
              </p>
            </div>
          </div>

          <div className={styles.infoItem}>
            <Mail size={19} color="var(--primary)" className={styles.infoIcon} />
            <div>
              <strong>Email</strong>
              <p className={styles.infoText}>{INSTITUTE_CONFIG.email}</p>
            </div>
          </div>

          <a
            href={getWhatsAppEnquiryUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.whatsappBtn}
          >
            <MessageCircle size={18} /> Chat on WhatsApp
          </a>
        </div>

        <div className={styles.formCard}>
          <h2 className={styles.cardHeading}>Send an Enquiry</h2>
          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label htmlFor="contact-name" className={styles.label}>Full Name</label>
                <input
                  id="contact-name"
                  className={styles.input}
                  required
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="contact-phone" className={styles.label}>Mobile Number</label>
                <input
                  id="contact-phone"
                  className={styles.input}
                  required
                  type="tel"
                  inputMode="numeric"
                  maxLength={15}
                  placeholder="10-digit mobile number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, '').slice(0, 15))}
                />
              </div>
            </div>

            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label htmlFor="contact-email" className={styles.label}>Email Address</label>
                <input
                  id="contact-email"
                  className={styles.input}
                  required
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="contact-course" className={styles.label}>Course / Topic</label>
                <select
                  id="contact-course"
                  className={styles.input}
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                >
                  {COURSE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="contact-subject" className={styles.label}>Subject</label>
              <input
                id="contact-subject"
                className={styles.input}
                required
                placeholder="e.g. Evening batch timing and syllabus enquiry"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="contact-message" className={styles.label}>Message</label>
              <textarea
                id="contact-message"
                className={styles.textarea}
                required
                rows={4}
                placeholder="Write your question or enquiry details (min 10 characters)..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>

            <button type="submit" className={styles.submitBtn} disabled={sending}>
              <Send size={15} /> {sending ? 'Submitting Enquiry...' : 'Submit Enquiry'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
