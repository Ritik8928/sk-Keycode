'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { codeToHtml } from 'shiki';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, CheckCircle2, Code2 } from 'lucide-react';
import { SERVICE_URLS, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Skeleton } from '@/components/ui/MotionPrimitives';
import styles from './page.module.css';

interface TopicDetail {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  readTime: string;
  summary: string;
  contentMarkdown: string;
  codeExample: string;
  language: string;
  subject: { slug: string; name: string };
}

interface LessonStub {
  slug: string;
  title: string;
}

export default function TopicDetailPage({
  params,
}: {
  params: { subject: string; topic: string };
}) {
  const user = useAuthStore((s) => s.user);
  const [topic, setTopic] = useState<TopicDetail | null>(null);
  const [siblings, setSiblings] = useState<LessonStub[]>([]);
  const [prevTopic, setPrevTopic] = useState<LessonStub | null>(null);
  const [nextTopic, setNextTopic] = useState<LessonStub | null>(null);
  const [highlightedHtml, setHighlightedHtml] = useState('');
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{
      topic: TopicDetail;
      siblings: LessonStub[];
      prevTopic: LessonStub | null;
      nextTopic: LessonStub | null;
    }>(
      `${SERVICE_URLS.notes}/api/notes/subjects/${encodeURIComponent(params.subject)}/${encodeURIComponent(params.topic)}`
    )
      .then(async (d) => {
        if (!d?.topic) return;
        setTopic(d.topic);
        setSiblings(d.siblings || []);
        setPrevTopic(d.prevTopic || null);
        setNextTopic(d.nextTopic || null);
        try {
          const html = await codeToHtml(d.topic.codeExample, {
            lang: d.topic.language || 'javascript',
            theme: 'github-dark',
          });
          setHighlightedHtml(html);
        } catch {
          setHighlightedHtml('');
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.subject, params.topic]);

  async function markComplete() {
    if (!topic) return;
    if (!user) {
      toast.error('Please sign in with your Student ID to save lesson progress.');
      return;
    }
    try {
      const data = await apiFetch<{ alreadyCompleted?: boolean }>(
        `${SERVICE_URLS.progress}/api/progress/note-complete`,
        {
          method: 'POST',
          body: JSON.stringify({
            subjectSlug: topic.subject.slug,
            topicSlug: topic.slug,
            topicTitle: topic.title,
          }),
        }
      );
      setCompleted(true);
      toast.success(
        data.alreadyCompleted
          ? 'Already marked complete!'
          : 'Topic completed! +25 XP added to your portfolio profile.'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record completion.');
    }
  }

  if (loading) {
    return (
      <div className={styles.wrapper}>
        <Skeleton height={300} />
        <Skeleton height={480} />
      </div>
    );
  }

  if (!topic) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.article}>
          <Link href={`/notes/${params.subject}`} className={styles.breadcrumb}>
            <ArrowLeft size={15} /> Back
          </Link>
          <h1>Topic not found</h1>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <aside className={styles.sidebar} style={{ maxHeight: 'calc(100vh - 110px)', overflowY: 'auto' }}>
        <div className={styles.sidebarTitle}>
          {topic.subject.name} ({siblings.length})
        </div>
        <div className={styles.sideLinks}>
          {siblings.map((s, idx) => (
            <Link
              key={s.slug}
              href={`/notes/${topic.subject.slug}/${s.slug}`}
              className={`${styles.sideLink} ${s.slug === topic.slug ? styles.sideLinkActive : ''}`}
            >
              {idx + 1}. {s.title}
            </Link>
          ))}
        </div>
      </aside>

      <article className={styles.article}>
        <Link href={`/notes/${topic.subject.slug}`} className={styles.breadcrumb}>
          <ArrowLeft size={15} /> {topic.subject.name}
        </Link>

        <h1 className={styles.title}>{topic.title}</h1>
        <div className={styles.metaRow}>
          <span className={styles.pill}>{topic.difficulty}</span>
          <span className={styles.pill}>{topic.readTime} read</span>
          <span className={styles.pill}>Language: {topic.language.toUpperCase()}</span>
        </div>

        <div className={styles.markdown}>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{topic.contentMarkdown}</ReactMarkdown>
        </div>

        <div className={styles.codeSection}>
          <div className={styles.codeHeader}>
            <strong>Interactive Code Snapshot</strong>
            <Link href="/editor" className={styles.editorBtn}>
              <Code2 size={15} /> Try in Code Editor
            </Link>
          </div>
          {highlightedHtml ? (
            <div className={styles.codeBlock} dangerouslySetInnerHTML={{ __html: highlightedHtml }} />
          ) : (
            <pre className={styles.codeBlock} style={{ padding: 16, background: '#0d1117' }}>
              <code>{topic.codeExample}</code>
            </pre>
          )}
        </div>

        <div className={styles.footerActions}>
          <button className={styles.completeBtn} onClick={markComplete}>
            <CheckCircle2 size={18} />
            {completed ? 'Completed (+25 XP)' : 'Mark Topic as Completed (+25 XP)'}
          </button>
          <Link href="/practice" className={styles.editorBtn}>
            Solve Practice Problems →
          </Link>
        </div>

        <div className={styles.navLessons}>
          {prevTopic ? (
            <Link href={`/notes/${topic.subject.slug}/${prevTopic.slug}`} className={styles.editorBtn}>
              <ArrowLeft size={15} /> Prev: {prevTopic.title}
            </Link>
          ) : (
            <span />
          )}
          {nextTopic && (
            <Link href={`/notes/${topic.subject.slug}/${nextTopic.slug}`} className={styles.editorBtn}>
              Next: {nextTopic.title} <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </article>
    </div>
  );
}
