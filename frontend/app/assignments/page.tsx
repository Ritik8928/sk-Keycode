'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2, ClipboardList, Lock, Send } from 'lucide-react';
import { SERVICE_URLS, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Skeleton } from '@/components/ui/MotionPrimitives';
import styles from './page.module.css';

interface AssignmentItem {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  category: string;
  description: string;
  instructions?: string;
  maxMarks?: number;
  dueDate?: string | null;
  createdAt?: string;
}

function AssignmentsContent() {
  const user = useAuthStore((s) => s.user);
  const searchParams = useSearchParams();
  const highlightKey = (searchParams.get('highlight') || '').trim().toLowerCase();

  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [code, setCode] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedIds, setSubmittedIds] = useState<Record<string, boolean>>({});
  const highlightedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!loading && highlightedRef.current) {
      highlightedRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loading, assignments.length]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiFetch<{ assignments: AssignmentItem[] }>(`${SERVICE_URLS.notes}/api/notes/assignments`)
      .then((d) => {
        const list = d.assignments || [];
        setAssignments(list);
        if (highlightKey) {
          const match = list.find(
            (a) =>
              a.slug.toLowerCase() === highlightKey ||
              a.id.toLowerCase() === highlightKey
          );
          if (match) {
            setActiveId(match.id);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user, highlightKey]);

  async function handleSubmitSolution(assignmentId: string, e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await apiFetch(`${SERVICE_URLS.notes}/api/notes/assignments/${encodeURIComponent(assignmentId)}/submit`, {
        method: 'POST',
        body: JSON.stringify({ notes, code, attachmentUrl }),
      });
      setSubmittedIds((prev) => ({ ...prev, [assignmentId]: true }));
      setNotes('');
      setCode('');
      setAttachmentUrl('');
      setActiveId(null);
      toast.success('Assignment solution submitted!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit assignment');
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.gateCard}>
          <div className={styles.gateBadge}>
            <Lock size={14} /> STUDENT ACCESS REQUIRED
          </div>
          <h1 className={styles.title}>Coursework Assignments</h1>
          <p className={styles.subtitle}>
            Sign in with your SK Classes account to view published assignments and submit your work.
          </p>
          <Link href="/auth/login?redirect=/assignments" className={styles.primaryBtn}>
            Sign In to View Assignments
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.topBar}>
        <Link href={`/portfolio/${user.studentId}`} className={styles.backLink}>
          <ArrowLeft size={15} /> Back to Student Portal
        </Link>
      </div>

      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>
            <ClipboardList size={22} /> Published Course Assignments
          </h1>
          <p className={styles.subtitle}>
            Assignments published by SK Classes Admin appear here. Review instructions and submit your solution.
          </p>
        </div>
      </div>

      {loading ? (
        <div className={styles.list}>
          <Skeleton height={130} />
          <Skeleton height={130} />
        </div>
      ) : assignments.length === 0 ? (
        <div className={styles.emptyCard}>
          No custom coursework assignments have been published yet.
        </div>
      ) : (
        <div className={styles.list}>
          {assignments.map((a) => {
            const isHighlighted =
              Boolean(highlightKey) &&
              (a.slug.toLowerCase() === highlightKey || a.id.toLowerCase() === highlightKey);
            const isOpen = activeId === a.id;
            const isSubmitted = Boolean(submittedIds[a.id]);
            return (
              <article
                key={a.id}
                ref={isHighlighted ? highlightedRef : undefined}
                className={`${styles.card} ${isHighlighted ? styles.cardHighlighted : ''}`}
              >
                <div className={styles.cardHeader}>
                  <div>
                    <div className={styles.badges}>
                      <span className={styles.pill}>{a.category}</span>
                      <span className={styles.pill}>{a.difficulty}</span>
                      <span className={styles.pill}>Max Marks: {a.maxMarks ?? 100}</span>
                      {a.dueDate && (
                        <span className={styles.pill}>
                          Due: {new Date(a.dueDate).toLocaleDateString('en-IN')}
                        </span>
                      )}
                    </div>
                    <h2 className={styles.cardTitle}>{a.title}</h2>
                  </div>
                  <div className={styles.cardActions}>
                    {isSubmitted && (
                      <span className={styles.submittedBadge}>
                        <CheckCircle2 size={14} /> Submitted
                      </span>
                    )}
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      onClick={() => setActiveId(isOpen ? null : a.id)}
                    >
                      {isOpen ? 'Close Form' : 'Submit Solution'}
                    </button>
                  </div>
                </div>

                <p className={styles.desc}>{a.description}</p>
                {a.instructions && (
                  <div className={styles.instructionsBox}>
                    <strong>Instructions:</strong> {a.instructions}
                  </div>
                )}

                {isOpen && (
                  <form
                    className={styles.submitForm}
                    onSubmit={(e) => handleSubmitSolution(a.id, e)}
                  >
                    <textarea
                      rows={3}
                      className={styles.textarea}
                      placeholder="Solution notes or explanation..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                    <textarea
                      rows={4}
                      className={`${styles.textarea} ${styles.mono}`}
                      placeholder="Paste code solution (optional)..."
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                    <input
                      className={styles.input}
                      placeholder="GitHub / Drive attachment URL (optional)"
                      value={attachmentUrl}
                      onChange={(e) => setAttachmentUrl(e.target.value)}
                    />
                    <div>
                      <button type="submit" className={styles.primaryBtn} disabled={submitting}>
                        <Send size={14} /> {submitting ? 'Submitting...' : 'Submit Assignment'}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AssignmentsPage() {
  return (
    <Suspense fallback={<div className={styles.wrapper}>Loading assignments...</div>}>
      <AssignmentsContent />
    </Suspense>
  );
}
