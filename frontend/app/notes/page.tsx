'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Search } from 'lucide-react';
import { SERVICE_URLS, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Skeleton } from '@/components/ui/MotionPrimitives';
import styles from './page.module.css';

interface TopicStub {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  readTime: string;
}

interface Subject {
  id: string;
  slug: string;
  name: string;
  category?: string;
  description: string;
  color: string;
  _count?: { topics: number };
  topics: TopicStub[];
}

const CATEGORIES = ['All', 'Web & Frontend', 'Languages', 'Databases', 'CS & AI'];

export default function NotesPage() {
  const user = useAuthStore((s) => s.user);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{ slug: string; title: string; difficulty: string; subject: { slug: string; name: string } }>
  >([]);

  useEffect(() => {
    apiFetch<{ subjects: Subject[] }>(`${SERVICE_URLS.notes}/api/notes/subjects`)
      .then((d) => setSubjects(d.subjects || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      if (user) {
        apiFetch<{
          topics: Array<{ slug: string; title: string; difficulty: string; subject: { slug: string; name: string } }>;
        }>(`${SERVICE_URLS.notes}/api/notes/search?q=${encodeURIComponent(trimmed)}`)
          .then((d) => setSearchResults(d.topics || []))
          .catch(() => {});
      } else {
        const q = trimmed.toLowerCase();
        const localMatches = subjects.flatMap((s) =>
          (s.topics || [])
            .filter((t) => t.title.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
            .map((t) => ({
              slug: t.slug,
              title: t.title,
              difficulty: t.difficulty,
              subject: { slug: s.slug, name: s.name },
            }))
        );
        setSearchResults(localMatches.slice(0, 25));
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, user, subjects]);

  const totalTopics = subjects.reduce(
    (sum, s) => sum + (s._count?.topics || s.topics.length),
    0
  );
  const visibleSubjects = subjects.filter(
    (s) => category === 'All' || (s.category || 'Languages') === category
  );

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>SK KeyCode Study Notes</h1>
          <p className={styles.subtitle}>
            {subjects.length || 20} complete courses • {totalTopics || 397} structured chapters with definitions, syntax, line-by-line explanations, practice &amp; interview Q&amp;As.
          </p>
        </div>

        <div className={styles.searchBox}>
          <Search size={17} color="var(--text-secondary)" />
          <input
            className={styles.searchInput}
            placeholder="Search chapters (e.g. Constructors, Joins, React)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className={styles.categoryBar}>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`${styles.catBtn} ${category === cat ? styles.catBtnActive : ''}`}
          >
            {cat}
          </button>
        ))}
      </div>

      {query.trim() && (
        <div className={styles.searchResults}>
          <strong style={{ display: 'block', marginBottom: 10 }}>
            Search Results ({searchResults.length})
          </strong>
          {searchResults.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              No chapters matched &ldquo;{query}&rdquo;.
            </p>
          ) : (
            searchResults.map((t) => (
              <Link
                key={`${t.subject.slug}-${t.slug}`}
                href={`/notes/${t.subject.slug}/${t.slug}`}
                prefetch={false}
                className={styles.searchItem}
              >
                <span>
                  <strong>{t.title}</strong>{' '}
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
                    in {t.subject.name}
                  </span>
                </span>
                <span className={styles.badge}>{t.difficulty}</span>
              </Link>
            ))
          )}
        </div>
      )}

      {loading ? (
        <div className={styles.grid}>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className={styles.card}>
              <Skeleton height={24} width="60%" />
              <Skeleton height={60} />
              <Skeleton height={18} width="45%" />
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.grid}>
          {visibleSubjects.map((subj) => (
            <div key={subj.id} className={styles.card}>
              <div className={styles.topRow}>
                <BookOpen size={22} color={subj.color || 'var(--primary)'} />
                <span className={styles.badge}>
                  {subj._count?.topics || subj.topics.length} Chapters
                </span>
              </div>
              <h2 className={styles.cardTitle}>{subj.name}</h2>
              <p className={styles.cardDesc}>{subj.description}</p>

              <div className={styles.topicPreview}>
                {subj.topics.slice(0, 3).map((t) => (
                  <span key={t.id}>• {t.title}</span>
                ))}
              </div>

              <Link href={`/notes/${subj.slug}`} prefetch={false} className={styles.openLink}>
                Explore {subj.name} <ArrowRight size={15} />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
