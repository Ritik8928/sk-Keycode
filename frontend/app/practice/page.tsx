'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Editor from '@monaco-editor/react';
import { toast } from 'sonner';
import { Award, CheckCircle2, Eye, Lock, Play, RotateCcw, TerminalSquare, XCircle } from 'lucide-react';
import { SERVICE_URLS, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/hooks/useAuthStore';
import CertificateCard, { ChallengeCertificateData } from '@/components/CertificateCard/CertificateCard';
import styles from './page.module.css';

interface Problem {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  category: string;
  order: number;
  functionName: string;
  description: string;
  examples: Array<{ input: string; output: string; explanation?: string }>;
  constraints: string;
  hints: string;
}

interface EvalResult {
  status: string;
  passedCount: number;
  totalCount: number;
  runtimeMs: number;
  results: Array<{
    caseIndex: number;
    passed: boolean;
    input: string;
    expected: string;
    actual: string;
  }>;
}

const DIFFICULTIES = ['All', 'Easy', 'Medium', 'Hard', 'Difficult'] as const;

function getDifficultyClass(diff: string) {
  if (diff === 'Easy') return styles.diffEasy;
  if (diff === 'Medium') return styles.diffMedium;
  if (diff === 'Hard') return styles.diffHard;
  return styles.diffDifficult;
}

function getSignatureLine(problem: Problem) {
  const firstLine = (problem.constraints || '').split('\n')[0] || '';
  if (firstLine.startsWith('Signature:')) {
    return firstLine.replace('Signature:', '').trim();
  }
  return `${problem.functionName}(...)`;
}

export default function PracticePage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [filter, setFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Problem | null>(null);
  const [language, setLanguage] = useState<'javascript' | 'python' | 'cpp'>('javascript');
  // Keep one draft per challenge so changing programming language never deletes the code.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [draftsLoaded, setDraftsLoaded] = useState(false);
  const [evalResult, setEvalResult] = useState<EvalResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [solvedSlugs, setSolvedSlugs] = useState<string[]>([]);
  const [totalSolved, setTotalSolved] = useState(0);
  const [certificate, setCertificate] = useState<ChallengeCertificateData | null>(null);
  const [showCertPreview, setShowCertPreview] = useState(false);

  const loadProgress = useCallback(() => {
    if (!user) return;
    apiFetch<{
      stats?: { totalSolved?: number };
      solvedProblems?: Array<{ problemSlug: string }>;
      challengeCertificate?: ChallengeCertificateData | null;
    }>(`${SERVICE_URLS.progress}/api/progress/me`)
      .then((d) => {
        const slugs = (d.solvedProblems || []).map((p) => p.problemSlug);
        setSolvedSlugs(slugs);
        setTotalSolved(Math.max(d.stats?.totalSolved || 0, slugs.length));
        if (d.challengeCertificate) {
          setCertificate(d.challengeCertificate);
        }
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    apiFetch<{ problems: Problem[] }>(`${SERVICE_URLS.practice}/api/practice/problems`)
      .then((d) => {
        const list: Problem[] = d.problems || [];
        setProblems(list);
        if (list.length > 0) {
          setSelected(list[0]);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  useEffect(() => {
    if (!user) {
      setDraftsLoaded(true);
      return;
    }
    try {
      const stored = localStorage.getItem(`sk-challenge-drafts:${user.id}`);
      setDrafts(stored ? JSON.parse(stored) : {});
    } catch {
      setDrafts({});
    } finally {
      setDraftsLoaded(true);
    }
  }, [user]);

  useEffect(() => {
    if (!draftsLoaded || !user) return;
    try {
      localStorage.setItem(`sk-challenge-drafts:${user.id}`, JSON.stringify(drafts));
    } catch {
      // Keep the in-memory draft if browser storage is unavailable.
    }
  }, [drafts, draftsLoaded, user]);

  const draftKey = selected ? selected.slug : '';
  const code = draftKey ? drafts[draftKey] || '' : '';

  function updateCode(value: string) {
    if (!draftKey) return;
    setDrafts((prev) => ({ ...prev, [draftKey]: value }));
  }

  function selectProblem(p: Problem) {
    setSelected(p);
    setEvalResult(null);
  }

  function changeLang(lang: 'javascript' | 'python' | 'cpp') {
    setLanguage(lang);
    setEvalResult(null);
  }

  async function handleSubmit() {
    if (!selected) return;
    if (!user) {
      toast.error('Please sign in with your Student ID to submit and track challenge solutions.');
      router.push('/auth/login?redirect=/practice');
      return;
    }
    if (!code.trim()) {
      toast.error(`Please write your ${selected.functionName} solution in the editor first.`);
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiFetch<EvalResult>(`${SERVICE_URLS.practice}/api/practice/submit`, {
        method: 'POST',
        body: JSON.stringify({
          problemSlug: selected.slug,
          language,
          code,
        }),
      });
      setEvalResult(data);

      if (data.status === 'ACCEPTED') {
        toast.success(`Accepted! ${data.passedCount}/${data.totalCount} test cases passed!`);
        try {
          const progRes = await apiFetch<{
            stats?: { totalSolved?: number };
            solvedProblems?: Array<{ problemSlug: string }>;
            challengeCertificate?: ChallengeCertificateData | null;
            newlyUnlocked?: boolean;
          }>(`${SERVICE_URLS.progress}/api/progress/problem-solved`, {
            method: 'POST',
            body: JSON.stringify({
              problemSlug: selected.slug,
              problemTitle: selected.title,
              difficulty: selected.difficulty,
            }),
          });
          const slugs = (progRes.solvedProblems || []).map((p) => p.problemSlug);
          if (slugs.length > 0) setSolvedSlugs(slugs);
          else if (!solvedSlugs.includes(selected.slug)) {
            setSolvedSlugs((prev) => [...prev, selected.slug]);
          }
          setTotalSolved(progRes.stats?.totalSolved || Math.max(totalSolved, slugs.length));
          if (progRes.challengeCertificate) {
            setCertificate(progRes.challengeCertificate);
            if (progRes.newlyUnlocked) {
              setShowCertPreview(true);
              toast.success('10 Challenges Solved! Your official SK Classes Certificate is unlocked!');
            }
          }
        } catch {
          // ignore secondary progress errors cleanly
        }
      } else {
        toast.error(`${data.passedCount}/${data.totalCount} test cases passed.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const visible = problems.filter((p) => {
    const matchDiff = filter === 'All' || p.difficulty === filter;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q || p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    return matchDiff && matchQuery;
  });

  const diffCounts: Record<string, number> = {
    All: problems.length,
    Easy: problems.filter((p) => p.difficulty === 'Easy').length,
    Medium: problems.filter((p) => p.difficulty === 'Medium').length,
    Hard: problems.filter((p) => p.difficulty === 'Hard').length,
    Difficult: problems.filter((p) => p.difficulty === 'Difficult').length,
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>SK Challenges Arena</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            {problems.length || 100} coding challenges across Easy, Medium, Hard &amp; Difficult — write your own solution from scratch.
          </p>
        </div>

        <div className={styles.filters}>
          {DIFFICULTIES.map((diff) => (
            <button
              key={diff}
              className={`${styles.filterBtn} ${filter === diff ? styles.filterActive : ''}`}
              onClick={() => setFilter(diff)}
            >
              {diff} ({diffCounts[diff] ?? 0})
            </button>
          ))}
        </div>
      </div>

      <div className={styles.certMilestoneCard}>
        <div className={styles.certMilestoneTop}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className={certificate ? styles.certIconUnlocked : styles.certIconLocked}>
              {certificate ? <Award size={22} /> : <Lock size={20} />}
            </div>
            <div>
              <strong className={styles.certMilestoneTitle}>
                {certificate
                  ? 'Official SK Classes Certificate Unlocked!'
                  : `SK Classes Completion Certificate (${Math.min(totalSolved, 10)} / 10 Solved)`}
              </strong>
              <div className={styles.certMilestoneSub}>
                {certificate
                  ? `Certificate No: ${certificate.certificateUuid} • Signed by Prof. Sahil Khan`
                  : user
                  ? `Solve ${Math.max(0, 10 - totalSolved)} more challenge${10 - totalSolved === 1 ? '' : 's'} to earn your official stamped SK Classes certificate.`
                  : 'Sign in and solve 10 coding challenges to earn your official SK Classes certificate.'}
              </div>
            </div>
          </div>

          <div className={styles.certMilestoneActions}>
            {certificate ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowCertPreview((v) => !v)}
                  className={styles.certActionBtn}
                >
                  <Eye size={15} /> {showCertPreview ? 'Hide Certificate' : 'Preview & Download Certificate'}
                </button>
                {user?.studentId && (
                  <Link href={`/portfolio/${user.studentId}`} className={styles.certPortfolioLink}>
                    My Portfolio
                  </Link>
                )}
              </>
            ) : !user ? (
              <Link href="/auth/login?redirect=/practice" className={styles.certActionBtn}>
                Sign In to Track Progress
              </Link>
            ) : null}
          </div>
        </div>

        <div className={styles.certProgressTrack}>
          <div
            className={styles.certProgressFill}
            style={{ width: `${Math.min(100, Math.round((totalSolved / 10) * 100))}%` }}
          />
        </div>
      </div>

      {certificate && showCertPreview && (
        <div style={{ marginBottom: 24 }}>
          <CertificateCard data={certificate} />
        </div>
      )}

      <div className={styles.layout}>
        <div className={styles.problemList}>
          <input
            id="challenge-search"
            name="challengeSearch"
            className={styles.searchInput}
            placeholder="Search 100 challenges..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {visible.map((p) => {
            const isSolved = solvedSlugs.includes(p.slug);
            return (
              <button
                key={p.id}
                onClick={() => selectProblem(p)}
                className={`${styles.problemItem} ${selected?.id === p.id ? styles.problemActive : ''}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontWeight: 700, fontSize: '0.9rem' }}>
                  <span>{p.order}. {p.title}</span>
                  {isSolved && <CheckCircle2 size={15} color="#10b981" style={{ flexShrink: 0 }} />}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{p.category}</span>
                  <span className={getDifficultyClass(p.difficulty)}>{p.difficulty}</span>
                </div>
              </button>
            );
          })}
          {visible.length === 0 && (
            <p style={{ padding: 12, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              No challenges match your filter.
            </p>
          )}
        </div>

        <div className={styles.workspace}>
          {selected ? (
            <>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                    #{selected.order} — {selected.title}
                  </h2>
                  <span className={getDifficultyClass(selected.difficulty)} style={{ fontSize: '0.86rem' }}>
                    {selected.difficulty} &bull; {selected.category}
                  </span>
                </div>
                <p style={{ color: 'var(--text-secondary)', marginTop: 8 }}>{selected.description}</p>
              </div>

              {selected.examples.map((ex, i) => (
                <div key={i} className={styles.exampleBox}>
                  <div><strong>Input:</strong> {ex.input}</div>
                  <div><strong>Output:</strong> {ex.output}</div>
                  {ex.explanation && <div><strong>Explanation:</strong> {ex.explanation}</div>}
                </div>
              ))}

              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                <strong>Hint:</strong> {selected.hints}
              </div>

              <div className={styles.signatureBanner}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <TerminalSquare size={15} color="#6366f1" />
                  <span>
                    Define function{' '}
                    <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--primary)' }}>
                      {getSignatureLine(selected)}
                    </code>
                  </span>
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Blank editor — write your own solution
                </span>
              </div>

              <div className={styles.editorBar}>
                <select
                  aria-label="Challenge programming language"
                  className={styles.select}
                  value={language}
                  onChange={(e) => changeLang(e.target.value as 'javascript' | 'python' | 'cpp')}
                >
                  <option value="javascript">JavaScript (Live Test Runner)</option>
                  <option value="python">Python 3 (Live Test Runner)</option>
                  <option value="cpp">C++ (Requires Server g++)</option>
                </select>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={styles.clearBtn}
                    onClick={() => updateCode('')}
                    disabled={!code}
                  >
                    <RotateCcw size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                    Clear
                  </button>
                  <button className={styles.submitBtn} onClick={handleSubmit} disabled={submitting}>
                    <Play size={16} /> {submitting ? 'Evaluating...' : 'Run & Submit'}
                  </button>
                </div>
              </div>

              <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)' }}>
                <Editor
                  height="320px"
                  language={language}
                  theme="vs-dark"
                  value={code}
                  onChange={(v) => updateCode(v || '')}
                  options={{ minimap: { enabled: false }, fontSize: 14, automaticLayout: true }}
                />
              </div>

              {evalResult && (
                <div className={styles.resultsBox}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                    <span style={{ color: evalResult.status === 'ACCEPTED' ? 'var(--success)' : 'var(--danger)' }}>
                      {evalResult.status} ({evalResult.passedCount}/{evalResult.totalCount} Passed)
                    </span>
                    <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Runtime: {evalResult.runtimeMs}ms
                    </span>
                  </div>
                  {evalResult.results.map((r) => (
                    <div key={r.caseIndex} className={styles.caseRow}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        {r.passed ? <CheckCircle2 size={14} color="#10b981" /> : <XCircle size={14} color="#ef4444" />}
                        Case #{r.caseIndex}
                      </span>
                      <span>Input: {r.input}</span>
                      <span>Expected: {r.expected}</span>
                      <span>Got: {r.actual}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p style={{ color: 'var(--text-secondary)' }}>Loading 100 challenges...</p>
          )}
        </div>
      </div>
    </div>
  );
}
