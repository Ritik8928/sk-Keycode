'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, FolderGit2, Lock, Search, ShieldCheck, UserCheck } from 'lucide-react';
import { SERVICE_URLS, apiFetch } from '@/lib/api';
import { AuthUser, useAuthStore } from '@/hooks/useAuthStore';
import { Skeleton } from '@/components/ui/MotionPrimitives';
import styles from './page.module.css';

export default function PortfolioDirectoryPage() {
  const router = useRouter();
  const currentUser = useAuthStore((s) => s.user);
  const [students, setStudents] = useState<AuthUser[]>([]);
  const [lookupId, setLookupId] = useState('');
  const [loading, setLoading] = useState(true);

  const isAdmin = currentUser?.role === 'ADMIN';

  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    if (!isAdmin) {
      // Students are directed exclusively to their own personal portfolio
      router.replace(`/portfolio/${encodeURIComponent(currentUser.studentId)}`);
      return;
    }

    apiFetch<{ students: AuthUser[] }>(`${SERVICE_URLS.auth}/api/students/directory`)
      .then((d) => setStudents(d.students || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [currentUser, isAdmin, router]);

  function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = lookupId.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/portfolio/${encodeURIComponent(cleaned)}`);
  }

  if (!currentUser) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.myBanner} style={{ maxWidth: 620, margin: '40px auto' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, color: 'var(--accent)', fontSize: '0.82rem', marginBottom: 6 }}>
              <Lock size={14} /> PRIVATE STUDENT PORTFOLIOS
            </div>
            <h1 style={{ fontSize: '1.45rem', fontWeight: 800 }}>Sign In Required</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: 6 }}>
              Student portfolios are private. Only the student (via their own Personal ID login) and SK Classes Admin can view a portfolio.
            </p>
          </div>
          <Link href="/auth/login" className={styles.btn}>
            Login with Student ID <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.myBanner}>
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--primary)' }}>
              YOUR PERSONAL ID: {currentUser.studentId}
            </div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
              Redirecting to your private portfolio...
            </div>
          </div>
          <Link href={`/portfolio/${currentUser.studentId}`} className={styles.btn}>
            <UserCheck size={16} /> Open My Portfolio
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--accent)', fontWeight: 700, fontSize: '0.8rem', marginBottom: 6 }}>
            <ShieldCheck size={15} /> ADMIN PANEL — SK COMMUNITY
          </div>
          <h1 className={styles.title}>SK Community</h1>
          <p className={styles.subtitle}>
            Official directory displaying only students registered by Admin through the New Student Register section.
          </p>
        </div>

        <div className={styles.controls}>
          <form className={styles.lookupForm} onSubmit={handleLookup}>
            <input
              className={styles.input}
              placeholder="Lookup Official ID (e.g. SKS-0001-2026)"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
            />
            <button type="submit" className={styles.btn}>
              <Search size={15} /> Open
            </button>
          </form>
        </div>
      </div>

      {loading ? (
        <div className={styles.grid}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={styles.card}>
              <Skeleton height={24} width="55%" />
              <Skeleton height={50} />
              <Skeleton height={22} width="40%" />
            </div>
          ))}
        </div>
      ) : students.length === 0 ? (
        <p style={{ color: 'var(--text-secondary)' }}>
          No official students registered yet. Add students through the New Student Register section in the Admin Panel.
        </p>
      ) : (
        <div className={styles.grid}>
          {students.map((st) => {
            const displayId = st.officialStudentId || st.studentId;
            return (
            <div key={st.id} className={styles.card}>
              <div className={styles.topRow}>
                <span className={styles.idPill}>{displayId}</span>
                <span className={styles.courseBadge}>{st.batchTiming || 'Evening'} Batch</span>
              </div>

              <div>
                <h2 className={styles.name}>{st.name}</h2>
                <div style={{ fontSize: '0.84rem', color: 'var(--primary)', fontWeight: 600 }}>
                  {st.course || 'SK Classes Student'} {st.city ? `• ${st.city}` : ''}
                </div>
              </div>

              <p className={styles.headline}>
                {st.applicationId ? `App ID: ${st.applicationId}` : st.email}
              </p>

              <div className={styles.skills}>
                {(st.skills || []).slice(0, 4).map((sk) => (
                  <span key={sk} className={styles.skillTag}>{sk}</span>
                ))}
              </div>

              <div className={styles.topRow} style={{ marginTop: 4 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <FolderGit2 size={14} /> {(st.projects || []).length} Projects
                </span>
                <Link href={`/portfolio/${displayId}`} className={styles.openLink}>
                  View &amp; Edit <ArrowRight size={15} />
                </Link>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
