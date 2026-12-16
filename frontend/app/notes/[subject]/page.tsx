'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { SERVICE_URLS, apiFetch } from '@/lib/api';
import { Skeleton } from '@/components/ui/MotionPrimitives';
import styles from './page.module.css';

interface Topic {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  readTime: string;
  summary: string;
}

interface SubjectDetail {
  slug: string;
  name: string;
  category?: string;
  description: string;
  topics: Topic[];
}

export default function SubjectNotesPage({ params }: { params: { subject: string } }) {
  const [subject, setSubject] = useState<SubjectDetail | null>(null);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ subject: SubjectDetail }>(
      `${SERVICE_URLS.notes}/api/notes/subjects/${encodeURIComponent(params.subject)}`
    )
      .then((d) => setSubject(d?.subject || null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.subject]);

  if (loading) {
    return (
      <div className={styles.wrapper}>
        <Skeleton height={110} />
        <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Skeleton height={72} />
          <Skeleton height={72} />
          <Skeleton height={72} />
        </div>
      </div>
    );
  }

  if (!subject) {
    return (
      <div className={styles.wrapper}>
        <Link href="/notes" className={styles.backLink}>
          <ArrowLeft size={16} /> Back to All Notes
        </Link>
        <h1>Subject not found</h1>
      </div>
    );
  }

  const visibleTopics = subject.topics.filter(
    (t) =>
      !filter.trim() ||
      t.title.toLowerCase().includes(filter.toLowerCase()) ||
      t.summary.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className={styles.wrapper}>
      <Link href="/notes" className={styles.backLink}>
        <ArrowLeft size={16} /> Back to Notes Library
      </Link>

      <div className={styles.hero}>
        <div>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)', marginBottom: 6 }}>
            {subject.category || 'Course'} • {subject.topics.length} Chapters
          </div>
          <h1 className={styles.title}>{subject.name}</h1>
          <p className={styles.desc}>{subject.description}</p>
        </div>

        <input
          className={styles.filterInput}
          placeholder={`Filter ${subject.name} chapters...`}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>

      <div className={styles.topicList}>
        {visibleTopics.map((t, idx) => (
          <Link
            key={t.id}
            href={`/notes/${subject.slug}/${t.slug}`}
            className={styles.topicCard}
          >
            <div className={styles.left}>
              <div className={styles.index}>{idx + 1}</div>
              <div>
                <div className={styles.topicTitle}>{t.title}</div>
                <div className={styles.topicSummary}>{t.summary}</div>
              </div>
            </div>
            <div className={styles.meta}>
              <span className={styles.pill}>{t.difficulty}</span>
              <span className={styles.pill} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Clock size={12} /> {t.readTime}
              </span>
              <ArrowRight size={16} color="var(--primary)" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
