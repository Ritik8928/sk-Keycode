'use client';

import { useEffect, useState, useCallback, type CSSProperties } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Code2,
  Edit3,
  ExternalLink,
  Github,
  Globe,
  GraduationCap,
  Linkedin,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SERVICE_URLS, apiFetch } from '@/lib/api';
import {
  AuthUser,
  EducationDetail,
  PortfolioCertificate,
  useAuthStore,
} from '@/hooks/useAuthStore';
import { Skeleton } from '@/components/ui/MotionPrimitives';
import CertificateCard, { ChallengeCertificateData } from '@/components/CertificateCard/CertificateCard';
import styles from './page.module.css';

const PORTFOLIO_THEMES = [
  { name: 'Indigo Pulse', accent1: '#6366f1', accent2: '#8b5cf6' },
  { name: 'Emerald Ocean', accent1: '#10b981', accent2: '#06b6d4' },
  { name: 'Amber Flare', accent1: '#f59e0b', accent2: '#f43f5e' },
  { name: 'Azure Violet', accent1: '#3b82f6', accent2: '#7c3aed' },
  { name: 'Fuchsia Prism', accent1: '#d946ef', accent2: '#6366f1' },
];

function getPortfolioTheme(studentId: string) {
  let hash = 0;
  for (let i = 0; i < studentId.length; i++) {
    hash = (hash * 31 + studentId.charCodeAt(i)) >>> 0;
  }
  return PORTFOLIO_THEMES[hash % PORTFOLIO_THEMES.length];
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function PersonalPortfolioPage({
  params,
}: {
  params: { studentId: string };
}) {
  const { user, updateUser } = useAuthStore();
  const [portfolio, setPortfolio] = useState<AuthUser | null>(null);
  const [stats, setStats] = useState({ xp: 0, streakDays: 1, totalNotesRead: 0, totalSolved: 0 });
  const [challengeCertificate, setChallengeCertificate] = useState<ChallengeCertificateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Toggle Admin Edit vs Student Portfolio Edit
  const [editing, setEditing] = useState(false);
  const [editingSelf, setEditingSelf] = useState(false);

  // Student self-editable portfolio state
  const [selfForm, setSelfForm] = useState({
    profilePhoto: '',
    headline: '',
    portfolioDescription: '',
    skillsText: '',
    languagesText: '',
    phone: '',
    whatsapp: '',
    city: '',
    state: '',
    githubUrl: '',
    linkedinUrl: '',
    websiteUrl: '',
  });
  const [certificates, setCertificates] = useState<PortfolioCertificate[]>([]);
  const [educationDetails, setEducationDetails] = useState<EducationDetail[]>([]);

  // New certificate & education inline builders
  const [certTitle, setCertTitle] = useState('');
  const [certIssuer, setCertIssuer] = useState('SK Classes');
  const [certDate, setCertDate] = useState('');
  const [certUrl, setCertUrl] = useState('');
  const [eduDegree, setEduDegree] = useState('');
  const [eduInst, setEduInst] = useState('');
  const [eduYear, setEduYear] = useState('');
  const [eduGrade, setEduGrade] = useState('');

  // Admin-only edit state for locked admission & status fields
  const [formState, setFormState] = useState({
    name: '',
    fatherName: '',
    motherName: '',
    dob: '',
    gender: 'Male',
    email: '',
    phone: '',
    whatsapp: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    course: '',
    batchTiming: '',
    education: '',
    applicationId: '',
    status: 'ACTIVE',
    headline: '',
    bio: '',
    skillsText: '',
    languagesText: '',
    profilePhoto: '',
    githubUrl: '',
    linkedinUrl: '',
    websiteUrl: '',
  });

  // Project add state (for Portfolio Owner or Admin)
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projTech, setProjTech] = useState('');
  const [projRepo, setProjRepo] = useState('');
  const [projLive, setProjLive] = useState('');

  const isAdmin = user?.role === 'ADMIN';
  const isOwner = Boolean(
    user && portfolio && (user.studentId === portfolio.studentId || user.id === portfolio.id)
  );
  const canEditPortfolio = isOwner || isAdmin;

  const hydrateForms = useCallback((p: AuthUser) => {
    setSelfForm({
      profilePhoto: p.profilePhoto || '',
      headline: p.headline || '',
      portfolioDescription: p.portfolioDescription || p.bio || '',
      skillsText: (p.skills || []).join(', '),
      languagesText: (p.programmingLanguages || []).join(', '),
      phone: p.contactInfo?.phone || p.phone || '',
      whatsapp: p.contactInfo?.whatsapp || p.whatsapp || '',
      city: p.contactInfo?.city || p.city || '',
      state: p.contactInfo?.state || p.state || '',
      githubUrl: p.contactInfo?.githubUrl || p.githubUrl || '',
      linkedinUrl: p.contactInfo?.linkedinUrl || p.linkedinUrl || '',
      websiteUrl: p.contactInfo?.websiteUrl || p.websiteUrl || '',
    });
    setCertificates(Array.isArray(p.certificates) ? p.certificates : []);
    setEducationDetails(Array.isArray(p.educationDetails) ? p.educationDetails : []);
    setFormState({
      name: p.name || '',
      fatherName: p.fatherName || '',
      motherName: p.motherName || '',
      dob: p.dob || '',
      gender: p.gender || 'Male',
      email: p.email || '',
      phone: p.phone || '',
      whatsapp: p.whatsapp || '',
      address: p.address || '',
      city: p.city || '',
      state: p.state || '',
      pincode: p.pincode || '',
      course: p.course || '',
      batchTiming: p.batchTiming || '',
      education: p.education || '',
      applicationId: p.applicationId || '',
      status: p.status || 'ACTIVE',
      headline: p.headline || '',
      bio: p.portfolioDescription || p.bio || '',
      skillsText: (p.skills || []).join(', '),
      languagesText: (p.programmingLanguages || []).join(', '),
      profilePhoto: p.profilePhoto || '',
      githubUrl: p.githubUrl || '',
      linkedinUrl: p.linkedinUrl || '',
      websiteUrl: p.websiteUrl || '',
    });
  }, []);

  const loadPortfolio = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setError('Please sign in with your Student ID or Admin account to view this portfolio.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ portfolio: AuthUser }>(
        `${SERVICE_URLS.auth}/api/portfolio/${encodeURIComponent(params.studentId)}`
      );
      const p = data.portfolio;
      setPortfolio(p);
      hydrateForms(p);

      apiFetch<{ stats?: typeof stats; challengeCertificate?: ChallengeCertificateData | null }>(
        `${SERVICE_URLS.progress}/api/progress/${encodeURIComponent(p.id)}`
      )
        .then((d) => {
          if (d.stats) setStats(d.stats);
          if (d.challengeCertificate) {
            setChallengeCertificate(d.challengeCertificate);
          } else {
            const embeddedCert = (p.certificates || []).find(
              (c) => c.certificateUuid && c.certificateUuid.startsWith('SKC-CERT-')
            );
            if (embeddedCert?.certificateUuid) {
              setChallengeCertificate({
                certificateUuid: embeddedCert.certificateUuid,
                studentName: p.name,
                studentId: p.studentId,
                courseName: embeddedCert.courseName || '10 Coding Challenges Mastery Program',
                teacherName: embeddedCert.teacherName || 'Sahil Khan',
                academyName: embeddedCert.issuer || 'SK Classes',
                issueDate: embeddedCert.issueDate || new Date().toISOString().slice(0, 10),
                solvedCount: embeddedCert.solvedCount || d.stats?.totalSolved || 10,
              });
            }
          }
        })
        .catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access denied or portfolio not found');
    } finally {
      setLoading(false);
    }
  }, [params.studentId, user, hydrateForms]);

  useEffect(() => {
    loadPortfolio();
  }, [loadPortfolio]);

  async function saveOwnPortfolio(e: React.FormEvent) {
    e.preventDefault();
    if (!portfolio || !isOwner) return;
    try {
      const skills = selfForm.skillsText.split(',').map((s) => s.trim()).filter(Boolean);
      const programmingLanguages = selfForm.languagesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiFetch<{ user: AuthUser; portfolio: AuthUser }>(
        `${SERVICE_URLS.auth}/api/portfolio/me`,
        {
          method: 'PUT',
          body: JSON.stringify({
            profilePhoto: selfForm.profilePhoto,
            headline: selfForm.headline,
            portfolioDescription: selfForm.portfolioDescription,
            skills,
            programmingLanguages,
            certificates,
            educationDetails,
            phone: selfForm.phone,
            whatsapp: selfForm.whatsapp,
            city: selfForm.city,
            state: selfForm.state,
            githubUrl: selfForm.githubUrl,
            linkedinUrl: selfForm.linkedinUrl,
            websiteUrl: selfForm.websiteUrl,
          }),
        }
      );
      const updated = res.portfolio || res.user;
      setPortfolio(updated);
      hydrateForms(updated);
      updateUser(updated);
      setEditingSelf(false);
      toast.success('Your portfolio has been saved permanently!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save portfolio');
    }
  }

  async function saveAdminEdits(e: React.FormEvent) {
    e.preventDefault();
    if (!portfolio || !isAdmin) return;
    try {
      const skills = formState.skillsText.split(',').map((s) => s.trim()).filter(Boolean);
      const programmingLanguages = formState.languagesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiFetch<{ student: AuthUser }>(
        `${SERVICE_URLS.auth}/api/auth/admin/students/${portfolio.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            name: formState.name,
            fatherName: formState.fatherName,
            motherName: formState.motherName,
            dob: formState.dob,
            gender: formState.gender,
            email: formState.email,
            phone: formState.phone,
            whatsapp: formState.whatsapp,
            address: formState.address,
            city: formState.city,
            state: formState.state,
            pincode: formState.pincode,
            course: formState.course,
            batchTiming: formState.batchTiming,
            education: formState.education,
            applicationId: formState.applicationId,
            status: formState.status,
            headline: formState.headline,
            portfolioDescription: formState.bio,
            profilePhoto: formState.profilePhoto,
            skills,
            programmingLanguages,
            certificates,
            educationDetails,
            githubUrl: formState.githubUrl,
            linkedinUrl: formState.linkedinUrl,
            websiteUrl: formState.websiteUrl,
          }),
        }
      );
      setPortfolio(res.student);
      hydrateForms(res.student);
      setEditing(false);
      toast.success('Student record updated by Admin!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update student');
    }
  }

  async function addProject(e: React.FormEvent) {
    e.preventDefault();
    if (!portfolio || !canEditPortfolio) return;
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/auth/projects`, {
        method: 'POST',
        body: JSON.stringify({
          ...(isAdmin ? { userId: portfolio.id } : {}),
          title: projTitle,
          description: projDesc,
          techStack: projTech,
          repoUrl: projRepo || null,
          liveUrl: projLive || null,
        }),
      });
      setProjTitle('');
      setProjDesc('');
      setProjTech('');
      setProjRepo('');
      setProjLive('');
      toast.success('Project added to portfolio!');
      loadPortfolio();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add project');
    }
  }

  async function deleteProject(id: string) {
    if (!canEditPortfolio) return;
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/auth/projects/${id}`, { method: 'DELETE' });
      toast.success('Project removed');
      loadPortfolio();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete project');
    }
  }

  function addCertificateItem() {
    if (!certTitle.trim()) return;
    setCertificates((prev) => [
      ...prev,
      {
        title: certTitle.trim(),
        issuer: certIssuer.trim() || 'SK Classes',
        issueDate: certDate.trim(),
        credentialUrl: certUrl.trim(),
      },
    ]);
    setCertTitle('');
    setCertDate('');
    setCertUrl('');
  }

  function addEducationItem() {
    if (!eduDegree.trim()) return;
    setEducationDetails((prev) => [
      ...prev,
      {
        degree: eduDegree.trim(),
        institution: eduInst.trim(),
        year: eduYear.trim(),
        grade: eduGrade.trim(),
      },
    ]);
    setEduDegree('');
    setEduInst('');
    setEduYear('');
    setEduGrade('');
  }

  if (loading) {
    return (
      <div className={styles.wrapper}>
        <Skeleton height={180} />
        <div style={{ marginTop: 20 }}>
          <Skeleton height={160} />
        </div>
      </div>
    );
  }

  if (error || !portfolio) {
    return (
      <div className={styles.wrapper}>
        <Link href={isAdmin ? '/admin' : '/'} className={styles.backLink}>
          <ArrowLeft size={16} /> {isAdmin ? 'Back to Admin Panel' : 'Back to Home'}
        </Link>
        <div className={styles.section}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--danger)', fontWeight: 700, marginBottom: 8 }}>
            <Lock size={18} /> Private Portfolio Access Restricted
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Access Denied</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: 8 }}>
            {error || `You do not have permission to view portfolio ${params.studentId}.`}
          </p>
          {!user && (
            <div style={{ marginTop: 16 }}>
              <Link href="/auth/login" className={styles.primaryBtn}>
                Sign In with Student ID or Admin Account
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  const theme = getPortfolioTheme(portfolio.studentId || params.studentId);
  const initials = getInitials(portfolio.name || 'Student');
  const notesPct = Math.min(100, Math.round((stats.totalNotesRead / 397) * 100));
  const solvedPct = Math.min(100, Math.round((stats.totalSolved / 100) * 100));
  const themeStyle = {
    '--p-accent-1': theme.accent1,
    '--p-accent-2': theme.accent2,
  } as CSSProperties;

  return (
    <div className={styles.wrapper} style={themeStyle}>
      <Link href={isAdmin ? '/admin' : '/'} className={styles.backLink}>
        <ArrowLeft size={16} /> {isAdmin ? 'Back to Admin Panel' : 'Back to Home'}
      </Link>

      <div className={styles.heroCard}>
        <div className={styles.heroTopAccent} />
        <div style={{ flex: '1 1 420px' }}>
          <div className={styles.heroIdentityRow}>
            {portfolio.profilePhoto ? (
              <img
                src={portfolio.profilePhoto}
                alt={`${portfolio.name} profile photo`}
                className={styles.avatarCircle}
                style={{ objectFit: 'cover' }}
              />
            ) : (
              <div className={styles.avatarCircle} aria-hidden="true">
                {initials}
              </div>
            )}
            <div>
              <div className={styles.verifiedTag}>
                <BadgeCheck size={15} /> Verified SK Classes Scholar &bull; {portfolio.name}
              </div>
              <h1 className={styles.name}>{portfolio.name}</h1>
              <div className={styles.headline}>
                <Sparkles size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />
                {portfolio.headline || `${portfolio.course || 'Coding'} Scholar @ SK Classes`}
              </div>
            </div>
          </div>
          <p className={styles.bio}>
            {portfolio.portfolioDescription || portfolio.bio || 'Official SK Classes Student Record & Portfolio.'}
          </p>

          <div
            style={{
              marginTop: 14,
              padding: '10px 14px',
              borderRadius: 10,
              background: 'rgba(99, 102, 241, 0.08)',
              border: '1px solid var(--border)',
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {isAdmin ? (
              <>
                <ShieldCheck size={15} color="#f59e0b" />
                <span>Admin Mode: You can view and manage all student admission &amp; portfolio records.</span>
              </>
            ) : (
              <>
                <Lock size={15} color="#10b981" />
                <span>Private Student Portfolio: Only you ({portfolio.studentId}) and SK Admin can view this page.</span>
              </>
            )}
          </div>

          <div className={styles.socials}>
            {(portfolio.contactInfo?.githubUrl || portfolio.githubUrl) && (
              <a
                href={portfolio.contactInfo?.githubUrl || portfolio.githubUrl || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialBtn}
              >
                <Github size={15} /> GitHub
              </a>
            )}
            {(portfolio.contactInfo?.linkedinUrl || portfolio.linkedinUrl) && (
              <a
                href={portfolio.contactInfo?.linkedinUrl || portfolio.linkedinUrl || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialBtn}
              >
                <Linkedin size={15} /> LinkedIn
              </a>
            )}
            {(portfolio.contactInfo?.websiteUrl || portfolio.websiteUrl) && (
              <a
                href={portfolio.contactInfo?.websiteUrl || portfolio.websiteUrl || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialBtn}
              >
                <Globe size={15} /> Website
              </a>
            )}
            {isOwner && !isAdmin && (
              <button className={styles.primaryBtn} onClick={() => setEditingSelf((v) => !v)}>
                <Edit3 size={15} /> {editingSelf ? 'Close Portfolio Editor' : 'Edit My Portfolio'}
              </button>
            )}
            {isAdmin && (
              <button className={styles.primaryBtn} onClick={() => setEditing((v) => !v)}>
                {editing ? 'Close Admin Editor' : 'Edit Student Details (Admin)'}
              </button>
            )}
          </div>
        </div>

        <div className={styles.metaBox}>
          <div className={styles.metaHeader}>SK Classes Credential</div>
          <div><strong>Student ID:</strong> <span style={{ fontFamily: 'var(--font-mono), monospace' }}>{portfolio.studentId}</span></div>
          <div><strong>Admission ID:</strong> {portfolio.applicationId || 'Direct Enrollment'}</div>
          <div><strong>Course:</strong> {portfolio.course || 'Full Stack'}</div>
          <div><strong>Batch:</strong> {portfolio.batchTiming || 'Evening'}</div>
          <div><strong>Education:</strong> {portfolio.education || 'N/A'}</div>
          <div><strong>Status:</strong> {portfolio.status || 'ACTIVE'}</div>
        </div>
      </div>

      {/* Student Self Portfolio Editor (Strictly scoped to own userId on backend) */}
      {isOwner && !isAdmin && editingSelf && (
        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Edit My Personal Portfolio</h2>
          <form className={styles.editForm} onSubmit={saveOwnPortfolio}>
            <div className={styles.fullSpan}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Profile Photo URL</label>
              <input
                className={styles.input}
                placeholder="https://... image URL (optional)"
                value={selfForm.profilePhoto}
                onChange={(e) => setSelfForm({ ...selfForm, profilePhoto: e.target.value })}
              />
            </div>
            <div className={styles.fullSpan}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Headline</label>
              <input
                className={styles.input}
                placeholder="e.g. Full Stack Developer & DSA Enthusiast"
                value={selfForm.headline}
                onChange={(e) => setSelfForm({ ...selfForm, headline: e.target.value })}
              />
            </div>
            <div className={styles.fullSpan}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Portfolio Description</label>
              <textarea
                rows={3}
                className={styles.textarea}
                placeholder="Describe your coding goals, strengths, and career focus..."
                value={selfForm.portfolioDescription}
                onChange={(e) => setSelfForm({ ...selfForm, portfolioDescription: e.target.value })}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Programming Languages (comma-separated)</label>
              <input
                className={styles.input}
                placeholder="JavaScript, Python, C++, Java"
                value={selfForm.languagesText}
                onChange={(e) => setSelfForm({ ...selfForm, languagesText: e.target.value })}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Skills (comma-separated)</label>
              <input
                className={styles.input}
                placeholder="React, Node.js, MongoDB, DSA"
                value={selfForm.skillsText}
                onChange={(e) => setSelfForm({ ...selfForm, skillsText: e.target.value })}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Phone</label>
              <input className={styles.input} value={selfForm.phone} onChange={(e) => setSelfForm({ ...selfForm, phone: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>WhatsApp</label>
              <input className={styles.input} value={selfForm.whatsapp} onChange={(e) => setSelfForm({ ...selfForm, whatsapp: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>GitHub URL</label>
              <input className={styles.input} value={selfForm.githubUrl} onChange={(e) => setSelfForm({ ...selfForm, githubUrl: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>LinkedIn URL</label>
              <input className={styles.input} value={selfForm.linkedinUrl} onChange={(e) => setSelfForm({ ...selfForm, linkedinUrl: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Personal Website</label>
              <input className={styles.input} value={selfForm.websiteUrl} onChange={(e) => setSelfForm({ ...selfForm, websiteUrl: e.target.value })} />
            </div>

            <div className={styles.fullSpan} style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <strong>Certificates ({certificates.length})</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0' }}>
                {certificates.map((c, idx) => (
                  <span key={`${c.title}-${idx}`} className={styles.skillPill} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {c.title} ({c.issuer})
                    <button
                      type="button"
                      onClick={() => setCertificates((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}
                    >
                      x
                    </button>
                  </span>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
                <input className={styles.input} placeholder="Certificate Title" value={certTitle} onChange={(e) => setCertTitle(e.target.value)} />
                <input className={styles.input} placeholder="Issuer (e.g. SK Classes)" value={certIssuer} onChange={(e) => setCertIssuer(e.target.value)} />
                <input className={styles.input} placeholder="Year / Date" value={certDate} onChange={(e) => setCertDate(e.target.value)} />
                <input className={styles.input} placeholder="Credential URL (optional)" value={certUrl} onChange={(e) => setCertUrl(e.target.value)} />
                <button type="button" className={styles.socialBtn} onClick={addCertificateItem}>
                  <Plus size={14} /> Add Certificate
                </button>
              </div>
            </div>

            <div className={styles.fullSpan} style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <strong>Education Details ({educationDetails.length})</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0' }}>
                {educationDetails.map((ed, idx) => (
                  <span key={`${ed.degree}-${idx}`} className={styles.skillPill} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {ed.degree} {ed.institution ? `- ${ed.institution}` : ''}
                    <button
                      type="button"
                      onClick={() => setEducationDetails((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}
                    >
                      x
                    </button>
                  </span>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
                <input className={styles.input} placeholder="Degree / Class (e.g. B.Tech CS)" value={eduDegree} onChange={(e) => setEduDegree(e.target.value)} />
                <input className={styles.input} placeholder="School / College" value={eduInst} onChange={(e) => setEduInst(e.target.value)} />
                <input className={styles.input} placeholder="Year (e.g. 2026)" value={eduYear} onChange={(e) => setEduYear(e.target.value)} />
                <input className={styles.input} placeholder="CGPA / %" value={eduGrade} onChange={(e) => setEduGrade(e.target.value)} />
                <button type="button" className={styles.socialBtn} onClick={addEducationItem}>
                  <Plus size={14} /> Add Education
                </button>
              </div>
            </div>

            <div className={styles.fullSpan}>
              <button type="submit" className={styles.primaryBtn}>
                <Save size={16} /> Save My Portfolio
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Personal & Contact Information Section */}
      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Personal &amp; Contact Information</h2>
        <div className={styles.detailGrid}>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Full Name</div>
            <strong>{portfolio.name}</strong>
          </div>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Student ID</div>
            <strong style={{ fontFamily: 'var(--font-mono), monospace' }}>{portfolio.studentId}</strong>
          </div>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Father&apos;s Name</div>
            <strong>{portfolio.fatherName || 'Not specified'}</strong>
          </div>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Mother&apos;s Name</div>
            <strong>{portfolio.motherName || 'Not specified'}</strong>
          </div>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Date of Birth &amp; Gender</div>
            <strong>
              {portfolio.dob ? new Date(portfolio.dob).toLocaleDateString('en-IN') : 'N/A'} &bull; {portfolio.gender || 'N/A'}
            </strong>
          </div>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Email</div>
            <strong>{portfolio.email}</strong>
          </div>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Mobile / WhatsApp</div>
            <strong>
              {portfolio.contactInfo?.phone || portfolio.phone ? `+91 ${portfolio.contactInfo?.phone || portfolio.phone}` : 'N/A'}
              {(portfolio.contactInfo?.whatsapp || portfolio.whatsapp) ? ` (WA: +91 ${portfolio.contactInfo?.whatsapp || portfolio.whatsapp})` : ''}
            </strong>
          </div>
          <div className={styles.detailItem} style={{ gridColumn: '1 / -1' }}>
            <div className={styles.detailLabel}>Residential Address</div>
            <strong>
              {[portfolio.address, portfolio.city, portfolio.state, portfolio.pincode]
                .filter(Boolean)
                .join(', ') || 'Not specified'}
            </strong>
          </div>
        </div>
      </div>

      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statVal}>{stats.xp} XP</div>
          <div className={styles.statLabel}>Total Learning XP</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statVal}>{stats.streakDays} Days</div>
          <div className={styles.statLabel}>Study Streak</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statVal}>{stats.totalNotesRead}</div>
          <div className={styles.statLabel}>Notes Completed</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statVal}>{stats.totalSolved}</div>
          <div className={styles.statLabel}>DSA Problems Solved</div>
        </div>
      </div>

      <div className={styles.masteryGrid}>
        <div className={styles.masteryCard}>
          <div className={styles.masteryHeader}>
            <span>Curriculum Notes Mastery</span>
            <span>{stats.totalNotesRead} / 397 Chapters ({notesPct}%)</span>
          </div>
          <div className={styles.masteryTrack}>
            <div className={styles.masteryFill} style={{ width: `${notesPct}%` }} />
          </div>
        </div>
        <div className={styles.masteryCard}>
          <div className={styles.masteryHeader}>
            <span>Challenges Mastery</span>
            <span>{stats.totalSolved} / 100 Problems ({solvedPct}%)</span>
          </div>
          <div className={styles.masteryTrack}>
            <div className={styles.masteryFill} style={{ width: `${solvedPct}%` }} />
          </div>
        </div>
      </div>

      {isAdmin && editing && (
        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Admin Edit — Student Admission &amp; Portfolio Record</h2>
          <form className={styles.editForm} onSubmit={saveAdminEdits}>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Full Name</label>
              <input className={styles.input} value={formState.name} onChange={(e) => setFormState({ ...formState, name: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Father&apos;s Name</label>
              <input className={styles.input} value={formState.fatherName} onChange={(e) => setFormState({ ...formState, fatherName: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Mother&apos;s Name</label>
              <input className={styles.input} value={formState.motherName} onChange={(e) => setFormState({ ...formState, motherName: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Date of Birth (YYYY-MM-DD)</label>
              <input className={styles.input} value={formState.dob} onChange={(e) => setFormState({ ...formState, dob: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Gender</label>
              <input className={styles.input} value={formState.gender} onChange={(e) => setFormState({ ...formState, gender: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Email</label>
              <input className={styles.input} value={formState.email} onChange={(e) => setFormState({ ...formState, email: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Mobile</label>
              <input className={styles.input} value={formState.phone} onChange={(e) => setFormState({ ...formState, phone: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>WhatsApp</label>
              <input className={styles.input} value={formState.whatsapp} onChange={(e) => setFormState({ ...formState, whatsapp: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Address</label>
              <input className={styles.input} value={formState.address} onChange={(e) => setFormState({ ...formState, address: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>City</label>
              <input className={styles.input} value={formState.city} onChange={(e) => setFormState({ ...formState, city: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>State</label>
              <input className={styles.input} value={formState.state} onChange={(e) => setFormState({ ...formState, state: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>PIN Code</label>
              <input className={styles.input} value={formState.pincode} onChange={(e) => setFormState({ ...formState, pincode: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Course</label>
              <input className={styles.input} value={formState.course} onChange={(e) => setFormState({ ...formState, course: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Batch Timing</label>
              <input className={styles.input} value={formState.batchTiming} onChange={(e) => setFormState({ ...formState, batchTiming: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Education</label>
              <input className={styles.input} value={formState.education} onChange={(e) => setFormState({ ...formState, education: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Admission Application ID</label>
              <input className={styles.input} value={formState.applicationId} onChange={(e) => setFormState({ ...formState, applicationId: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Account Status (ACTIVE / INACTIVE / SUSPENDED)</label>
              <input className={styles.input} value={formState.status} onChange={(e) => setFormState({ ...formState, status: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Profile Photo URL</label>
              <input className={styles.input} value={formState.profilePhoto} onChange={(e) => setFormState({ ...formState, profilePhoto: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Headline</label>
              <input className={styles.input} value={formState.headline} onChange={(e) => setFormState({ ...formState, headline: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Portfolio Description / Bio</label>
              <textarea rows={2} className={styles.textarea} value={formState.bio} onChange={(e) => setFormState({ ...formState, bio: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Skills (comma-separated)</label>
              <input className={styles.input} value={formState.skillsText} onChange={(e) => setFormState({ ...formState, skillsText: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Programming Languages (comma-separated)</label>
              <input className={styles.input} value={formState.languagesText} onChange={(e) => setFormState({ ...formState, languagesText: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <button type="submit" className={styles.primaryBtn}>
                <Save size={16} /> Save Student Record (Admin)
              </button>
            </div>
          </form>
        </div>
      )}

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <Code2 size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 7 }} />
          Programming Languages &amp; Skills
        </h2>
        <div style={{ marginBottom: 14 }}>
          <div className={styles.detailLabel} style={{ marginBottom: 6 }}>Programming Languages</div>
          <div className={styles.skillsWrap}>
            {(portfolio.programmingLanguages || []).length === 0 ? (
              <span style={{ color: 'var(--text-secondary)' }}>No programming languages added yet.</span>
            ) : (
              (portfolio.programmingLanguages || []).map((lang) => (
                <span key={lang} className={styles.skillPill}>{lang}</span>
              ))
            )}
          </div>
        </div>
        <div>
          <div className={styles.detailLabel} style={{ marginBottom: 6 }}>Skills &amp; Frameworks</div>
          <div className={styles.skillsWrap}>
            {(portfolio.skills || []).length === 0 ? (
              <span style={{ color: 'var(--text-secondary)' }}>No skills listed yet.</span>
            ) : (
              (portfolio.skills || []).map((sk) => (
                <span key={sk} className={styles.skillPill}>{sk}</span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Certificates & Education Section */}
      <div id="certificate" className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <Award size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 7 }} />
          SK Classes Official Certificate &amp; Education
        </h2>
        {challengeCertificate ? (
          <div style={{ marginBottom: 20 }}>
            <CertificateCard data={challengeCertificate} />
          </div>
        ) : (
          <div
            style={{
              marginBottom: 18,
              padding: '14px 16px',
              borderRadius: 12,
              border: '1px solid var(--border)',
              background: 'var(--bg-card)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div>
              <strong>10-Challenge Completion Certificate ({Math.min(stats.totalSolved, 10)} / 10 Solved)</strong>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginTop: 4 }}>
                Solve {Math.max(0, 10 - stats.totalSolved)} more challenge{10 - stats.totalSolved === 1 ? '' : 's'} in Challenges to unlock your stamped SK Classes certificate signed by Prof. Sahil Khan.
              </p>
            </div>
            <Link href="/practice" className={styles.primaryBtn}>
              Solve Challenges
            </Link>
          </div>
        )}
        <div className={styles.detailGrid}>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Certificates</div>
            {(portfolio.certificates || []).length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>No certificates added yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                {(portfolio.certificates || []).map((cert, i) => (
                  <div key={`${cert.title}-${i}`} style={{ fontSize: '0.88rem' }}>
                    <strong>{cert.title}</strong>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                      {cert.issuer} {cert.issueDate ? `• ${cert.issueDate}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>
              <GraduationCap size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
              Education Details
            </div>
            {(portfolio.educationDetails || []).length === 0 ? (
              <strong>{portfolio.education || 'Not specified'}</strong>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                {(portfolio.educationDetails || []).map((ed, i) => (
                  <div key={`${ed.degree}-${i}`} style={{ fontSize: '0.88rem' }}>
                    <strong>{ed.degree}</strong>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                      {[ed.institution, ed.year, ed.grade].filter(Boolean).join(' • ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Student Projects ({(portfolio.projects || []).length})</h2>
        {(portfolio.projects || []).length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>No projects added yet.</p>
        ) : (
          <div className={styles.projectsGrid}>
            {(portfolio.projects || []).map((proj) => (
              <div key={proj.id} className={styles.projectCard}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: '1.05rem' }}>{proj.title}</strong>
                  {canEditPortfolio && (
                    <button className={styles.dangerBtn} onClick={() => deleteProject(proj.id)}>
                      <Trash2 size={13} /> Delete
                    </button>
                  )}
                </div>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{proj.description}</p>
                <div style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 600 }}>
                  {proj.techStack}
                </div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  {proj.repoUrl && (
                    <a
                      href={proj.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--accent)' }}
                    >
                      Repository <ExternalLink size={13} />
                    </a>
                  )}
                  {proj.liveUrl && (
                    <a
                      href={proj.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--primary)' }}
                    >
                      Live Demo <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {canEditPortfolio && (
          <form className={styles.editForm} style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border)' }} onSubmit={addProject}>
            <strong className={styles.fullSpan}>
              {isAdmin ? 'Admin: Add Project to Student Portfolio' : 'Add Project to My Portfolio'}
            </strong>
            <input
              required
              className={styles.input}
              placeholder="Project Title"
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
            />
            <input
              required
              className={styles.input}
              placeholder="Tech Stack (e.g. React, Node, MongoDB)"
              value={projTech}
              onChange={(e) => setProjTech(e.target.value)}
            />
            <textarea
              required
              rows={2}
              className={`${styles.textarea} ${styles.fullSpan}`}
              placeholder="Project description..."
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
            />
            <input
              className={styles.input}
              placeholder="GitHub Repo URL (Optional)"
              value={projRepo}
              onChange={(e) => setProjRepo(e.target.value)}
            />
            <input
              className={styles.input}
              placeholder="Live Demo URL (Optional)"
              value={projLive}
              onChange={(e) => setProjLive(e.target.value)}
            />
            <div>
              <button type="submit" className={styles.primaryBtn}>
                <Plus size={16} /> Add Project
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
