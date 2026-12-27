'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Award,
  Bell,
  Check,
  CheckCheck,
  ClipboardList,
  Code2,
  Edit3,
  ExternalLink,
  FolderGit2,
  Github,
  Globe,
  GraduationCap,
  Linkedin,
  Lock,
  Megaphone,
  Plus,
  Save,
  Trash2,
  User,
} from 'lucide-react';
import { SERVICE_URLS, apiFetch } from '@/lib/api';
import {
  AuthUser,
  EducationDetail,
  PortfolioCertificate,
  useAuthStore,
} from '@/hooks/useAuthStore';
import { StudentNotification, formatNotificationDateTime, useNotifications } from '@/hooks/useNotifications';
import NotificationDetailModal from '@/components/NotificationModal/NotificationDetailModal';
import { Skeleton } from '@/components/ui/MotionPrimitives';
import CertificateCard, { ChallengeCertificateData } from '@/components/CertificateCard/CertificateCard';
import styles from './page.module.css';

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function safeImageSrc(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return safeHttpUrl(trimmed);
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
  const [showAddProject, setShowAddProject] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<StudentNotification | null>(null);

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
    user &&
      portfolio &&
      (user.studentId === portfolio.studentId ||
        user.id === portfolio.id ||
        (user.registrationId && user.registrationId === portfolio.registrationId) ||
        (user.officialStudentId && user.officialStudentId === portfolio.officialStudentId))
  );
  const canEditPortfolio = isOwner || isAdmin;
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
  } = useNotifications(Boolean(isOwner && !isAdmin));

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

  const currentUserId = user?.id;

  const loadPortfolio = useCallback(async () => {
    const activeUser = useAuthStore.getState().user;
    if (!activeUser) {
      setLoading(false);
      setError('Please sign in with your Student ID or Admin account to view this portfolio.');
      return;
    }
    if (activeUser.studentId && activeUser.studentId.toUpperCase() === params.studentId.toUpperCase()) {
      setPortfolio((prev) => prev || activeUser);
    } else {
      setPortfolio(null);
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
      if (
        activeUser.studentId &&
        p.studentId &&
        activeUser.studentId.toUpperCase() === p.studentId.toUpperCase()
      ) {
        updateUser(p);
      }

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
  }, [params.studentId, currentUserId, hydrateForms, updateUser]);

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
      setShowAddProject(false);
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
        <Skeleton height={160} />
        <div style={{ marginTop: 14 }}>
          <Skeleton height={80} />
        </div>
        <div style={{ marginTop: 14 }}>
          <Skeleton height={200} />
        </div>
      </div>
    );
  }

  if (error || !portfolio) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.topBar}>
          <Link href={isAdmin ? '/admin' : '/'} className={styles.backLink}>
            <ArrowLeft size={15} /> {isAdmin ? 'Back to Admin Panel' : 'Back to Home'}
          </Link>
        </div>
        <div className={styles.section}>
          <div className={styles.accessRestrictedHeader}>
            <Lock size={16} /> Private Portfolio Access Restricted
          </div>
          <h1 className={styles.name}>Access Denied</h1>
          <p className={styles.bio}>
            {error || `You do not have permission to view portfolio ${params.studentId}.`}
          </p>
          {!user && (
            <div className={styles.actionsRow}>
              <Link href="/auth/login" className={styles.primaryBtn}>
                Sign In with Student ID or Admin Account
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  const initials = getInitials(portfolio.name || 'Student');
  const notesPct = Math.min(100, Math.round((stats.totalNotesRead / 397) * 100));
  const solvedPct = Math.min(100, Math.round((stats.totalSolved / 100) * 100));

  const safeProfilePhoto = safeImageSrc(portfolio.profilePhoto);
  const safeGithubUrl = safeHttpUrl(portfolio.contactInfo?.githubUrl || portfolio.githubUrl);
  const safeLinkedinUrl = safeHttpUrl(portfolio.contactInfo?.linkedinUrl || portfolio.linkedinUrl);
  const safeWebsiteUrl = safeHttpUrl(portfolio.contactInfo?.websiteUrl || portfolio.websiteUrl);
  const phoneNumber = portfolio.contactInfo?.phone || portfolio.phone;
  const whatsappNumber = portfolio.contactInfo?.whatsapp || portfolio.whatsapp;
  const addressText =
    [portfolio.address, portfolio.city, portfolio.state, portfolio.pincode].filter(Boolean).join(', ') ||
    'Not specified';
  const accountStatus = (portfolio.status || 'ACTIVE').toUpperCase();

  return (
    <div className={styles.wrapper}>
      <div className={styles.topBar}>
        <Link href={isAdmin ? '/admin' : '/'} className={styles.backLink}>
          <ArrowLeft size={15} /> {isAdmin ? 'Back to Admin Panel' : 'Back to Home'}
        </Link>
        <span className={styles.statusBadge}>
          <span
            className={`${styles.statusDot} ${accountStatus !== 'ACTIVE' ? styles.statusDotMuted : ''}`}
          />
          {portfolio.studentId} &bull; {accountStatus}
        </span>
      </div>

      {/* Compact Profile Header */}
      <section className={styles.heroCard}>
        <div className={styles.heroMain}>
          <div className={styles.heroIdentityRow}>
            {safeProfilePhoto ? (
              <img
                src={safeProfilePhoto}
                alt={`${portfolio.name} profile photo`}
                referrerPolicy="no-referrer"
                className={styles.avatarCircle}
              />
            ) : (
              <div className={styles.avatarCircle} aria-hidden="true">
                {initials}
              </div>
            )}
            <div>
              <h1 className={styles.name}>{portfolio.name}</h1>
              {portfolio.headline ? (
                <div className={styles.headline}>{portfolio.headline}</div>
              ) : (
                <div className={styles.headline}>{portfolio.email}</div>
              )}
            </div>
          </div>

          {(portfolio.portfolioDescription || portfolio.bio) && (
            <p className={styles.bio}>
              {portfolio.portfolioDescription || portfolio.bio}
            </p>
          )}

          <div className={styles.actionsRow}>
            {safeGithubUrl && (
              <a
                href={safeGithubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialBtn}
              >
                <Github size={14} /> GitHub
              </a>
            )}
            {safeLinkedinUrl && (
              <a
                href={safeLinkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialBtn}
              >
                <Linkedin size={14} /> LinkedIn
              </a>
            )}
            {safeWebsiteUrl && (
              <a
                href={safeWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialBtn}
              >
                <Globe size={14} /> Website
              </a>
            )}
            {isOwner && !isAdmin && (
              <button
                type="button"
                className={editingSelf ? styles.secondaryBtn : styles.primaryBtn}
                onClick={() => setEditingSelf((v) => !v)}
              >
                <Edit3 size={14} /> {editingSelf ? 'Close Editor' : 'Edit Profile'}
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                className={editing ? styles.secondaryBtn : styles.primaryBtn}
                onClick={() => setEditing((v) => !v)}
              >
                <Edit3 size={14} /> {editing ? 'Close Admin Editor' : 'Edit Student Record'}
              </button>
            )}
          </div>
        </div>

        <aside className={styles.metaBox} aria-label="SK Classes Credential">
          <div className={styles.metaHeader}>SK Classes Credential</div>
          <div className={styles.metaGrid}>
            <div className={styles.metaItem}>
              <span className={styles.metaKey}>
                {portfolio.isOfficialStudent ? 'Official Student ID' : 'Registration ID'}
              </span>
              <span className={`${styles.metaVal} ${styles.mono}`}>
                {portfolio.officialStudentId || portfolio.registrationId || portfolio.studentId}
              </span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaKey}>Application ID</span>
              <span className={styles.metaVal}>{portfolio.applicationId || '—'}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaKey}>Course</span>
              <span className={styles.metaVal}>{portfolio.course || '—'}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaKey}>Batch</span>
              <span className={styles.metaVal}>{portfolio.batchTiming || '—'}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaKey}>Education</span>
              <span className={styles.metaVal}>{portfolio.education || '—'}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaKey}>Status</span>
              <span className={styles.metaVal}>{accountStatus}</span>
            </div>
          </div>
        </aside>
      </section>

      {/* Student Self Portfolio Editor */}
      {isOwner && !isAdmin && editingSelf && (
        <section className={`${styles.section} ${styles.sectionSpaced}`}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Edit3 size={16} /> Edit My Personal Portfolio
            </h2>
          </div>
          <form className={styles.editForm} onSubmit={saveOwnPortfolio}>
            <div className={styles.fullSpan}>
              <label htmlFor="self-photo" className={styles.fieldLabel}>Profile Photo URL</label>
              <input
                id="self-photo"
                className={styles.input}
                placeholder="https://... image URL (optional)"
                value={selfForm.profilePhoto}
                onChange={(e) => setSelfForm({ ...selfForm, profilePhoto: e.target.value })}
              />
            </div>
            <div className={styles.fullSpan}>
              <label htmlFor="self-headline" className={styles.fieldLabel}>Headline</label>
              <input
                id="self-headline"
                className={styles.input}
                placeholder="e.g. Full Stack Developer & DSA Enthusiast"
                value={selfForm.headline}
                onChange={(e) => setSelfForm({ ...selfForm, headline: e.target.value })}
              />
            </div>
            <div className={styles.fullSpan}>
              <label htmlFor="self-bio" className={styles.fieldLabel}>Portfolio Description</label>
              <textarea
                id="self-bio"
                rows={3}
                className={styles.textarea}
                placeholder="Describe your coding goals, strengths, and career focus..."
                value={selfForm.portfolioDescription}
                onChange={(e) => setSelfForm({ ...selfForm, portfolioDescription: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="self-langs" className={styles.fieldLabel}>Programming Languages (comma-separated)</label>
              <input
                id="self-langs"
                className={styles.input}
                placeholder="JavaScript, Python, C++, Java"
                value={selfForm.languagesText}
                onChange={(e) => setSelfForm({ ...selfForm, languagesText: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="self-skills" className={styles.fieldLabel}>Skills (comma-separated)</label>
              <input
                id="self-skills"
                className={styles.input}
                placeholder="React, Node.js, MongoDB, DSA"
                value={selfForm.skillsText}
                onChange={(e) => setSelfForm({ ...selfForm, skillsText: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="self-phone" className={styles.fieldLabel}>Phone</label>
              <input id="self-phone" className={styles.input} value={selfForm.phone} onChange={(e) => setSelfForm({ ...selfForm, phone: e.target.value })} />
            </div>
            <div>
              <label htmlFor="self-wa" className={styles.fieldLabel}>WhatsApp</label>
              <input id="self-wa" className={styles.input} value={selfForm.whatsapp} onChange={(e) => setSelfForm({ ...selfForm, whatsapp: e.target.value })} />
            </div>
            <div>
              <label htmlFor="self-github" className={styles.fieldLabel}>GitHub URL</label>
              <input id="self-github" className={styles.input} value={selfForm.githubUrl} onChange={(e) => setSelfForm({ ...selfForm, githubUrl: e.target.value })} />
            </div>
            <div>
              <label htmlFor="self-linkedin" className={styles.fieldLabel}>LinkedIn URL</label>
              <input id="self-linkedin" className={styles.input} value={selfForm.linkedinUrl} onChange={(e) => setSelfForm({ ...selfForm, linkedinUrl: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <label htmlFor="self-website" className={styles.fieldLabel}>Personal Website</label>
              <input id="self-website" className={styles.input} value={selfForm.websiteUrl} onChange={(e) => setSelfForm({ ...selfForm, websiteUrl: e.target.value })} />
            </div>

            <div className={styles.formSubSection}>
              <strong className={styles.fieldLabel}>Certificates ({certificates.length})</strong>
              <div className={styles.skillsWrap}>
                {certificates.map((c, idx) => (
                  <span key={`${c.title}-${idx}`} className={styles.skillPill}>
                    {c.title} ({c.issuer})
                    <button
                      type="button"
                      className={styles.pillRemoveBtn}
                      aria-label={`Remove ${c.title}`}
                      onClick={() => setCertificates((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className={styles.inlineBuilderGrid}>
                <input className={styles.input} placeholder="Certificate Title" value={certTitle} onChange={(e) => setCertTitle(e.target.value)} />
                <input className={styles.input} placeholder="Issuer (e.g. SK Classes)" value={certIssuer} onChange={(e) => setCertIssuer(e.target.value)} />
                <input className={styles.input} placeholder="Year / Date" value={certDate} onChange={(e) => setCertDate(e.target.value)} />
                <input className={styles.input} placeholder="Credential URL (optional)" value={certUrl} onChange={(e) => setCertUrl(e.target.value)} />
                <button type="button" className={styles.secondaryBtn} onClick={addCertificateItem}>
                  <Plus size={14} /> Add Certificate
                </button>
              </div>
            </div>

            <div className={styles.formSubSection}>
              <strong className={styles.fieldLabel}>Education Details ({educationDetails.length})</strong>
              <div className={styles.skillsWrap}>
                {educationDetails.map((ed, idx) => (
                  <span key={`${ed.degree}-${idx}`} className={styles.skillPill}>
                    {ed.degree} {ed.institution ? `- ${ed.institution}` : ''}
                    <button
                      type="button"
                      className={styles.pillRemoveBtn}
                      aria-label={`Remove ${ed.degree}`}
                      onClick={() => setEducationDetails((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className={styles.inlineBuilderGrid}>
                <input className={styles.input} placeholder="Degree / Class (e.g. B.Tech CS)" value={eduDegree} onChange={(e) => setEduDegree(e.target.value)} />
                <input className={styles.input} placeholder="School / College" value={eduInst} onChange={(e) => setEduInst(e.target.value)} />
                <input className={styles.input} placeholder="Year (e.g. 2026)" value={eduYear} onChange={(e) => setEduYear(e.target.value)} />
                <input className={styles.input} placeholder="CGPA / %" value={eduGrade} onChange={(e) => setEduGrade(e.target.value)} />
                <button type="button" className={styles.secondaryBtn} onClick={addEducationItem}>
                  <Plus size={14} /> Add Education
                </button>
              </div>
            </div>

            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryBtn}>
                <Save size={14} /> Save Changes
              </button>
              <button type="button" className={styles.secondaryBtn} onClick={() => setEditingSelf(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Admin Edit Section */}
      {isAdmin && editing && (
        <section className={`${styles.section} ${styles.sectionSpaced}`}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Edit3 size={16} /> Admin Edit — Student Admission &amp; Portfolio Record
            </h2>
          </div>
          <form className={styles.editForm} onSubmit={saveAdminEdits}>
            <div>
              <label className={styles.fieldLabel}>Full Name</label>
              <input className={styles.input} value={formState.name} onChange={(e) => setFormState({ ...formState, name: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Father&apos;s Name</label>
              <input className={styles.input} value={formState.fatherName} onChange={(e) => setFormState({ ...formState, fatherName: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Mother&apos;s Name</label>
              <input className={styles.input} value={formState.motherName} onChange={(e) => setFormState({ ...formState, motherName: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Date of Birth (YYYY-MM-DD)</label>
              <input className={styles.input} value={formState.dob} onChange={(e) => setFormState({ ...formState, dob: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Gender</label>
              <input className={styles.input} value={formState.gender} onChange={(e) => setFormState({ ...formState, gender: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Email</label>
              <input className={styles.input} value={formState.email} onChange={(e) => setFormState({ ...formState, email: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Mobile</label>
              <input className={styles.input} value={formState.phone} onChange={(e) => setFormState({ ...formState, phone: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>WhatsApp</label>
              <input className={styles.input} value={formState.whatsapp} onChange={(e) => setFormState({ ...formState, whatsapp: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <label className={styles.fieldLabel}>Address</label>
              <input className={styles.input} value={formState.address} onChange={(e) => setFormState({ ...formState, address: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>City</label>
              <input className={styles.input} value={formState.city} onChange={(e) => setFormState({ ...formState, city: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>State</label>
              <input className={styles.input} value={formState.state} onChange={(e) => setFormState({ ...formState, state: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>PIN Code</label>
              <input className={styles.input} value={formState.pincode} onChange={(e) => setFormState({ ...formState, pincode: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Course</label>
              <input className={styles.input} value={formState.course} onChange={(e) => setFormState({ ...formState, course: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Batch Timing</label>
              <input className={styles.input} value={formState.batchTiming} onChange={(e) => setFormState({ ...formState, batchTiming: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Education</label>
              <input className={styles.input} value={formState.education} onChange={(e) => setFormState({ ...formState, education: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Admission Application ID</label>
              <input className={styles.input} value={formState.applicationId} onChange={(e) => setFormState({ ...formState, applicationId: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Account Status (ACTIVE / INACTIVE / SUSPENDED)</label>
              <input className={styles.input} value={formState.status} onChange={(e) => setFormState({ ...formState, status: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <label className={styles.fieldLabel}>Profile Photo URL</label>
              <input className={styles.input} value={formState.profilePhoto} onChange={(e) => setFormState({ ...formState, profilePhoto: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <label className={styles.fieldLabel}>Headline</label>
              <input className={styles.input} value={formState.headline} onChange={(e) => setFormState({ ...formState, headline: e.target.value })} />
            </div>
            <div className={styles.fullSpan}>
              <label className={styles.fieldLabel}>Portfolio Description / Bio</label>
              <textarea rows={2} className={styles.textarea} value={formState.bio} onChange={(e) => setFormState({ ...formState, bio: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Skills (comma-separated)</label>
              <input className={styles.input} value={formState.skillsText} onChange={(e) => setFormState({ ...formState, skillsText: e.target.value })} />
            </div>
            <div>
              <label className={styles.fieldLabel}>Programming Languages (comma-separated)</label>
              <input className={styles.input} value={formState.languagesText} onChange={(e) => setFormState({ ...formState, languagesText: e.target.value })} />
            </div>
            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryBtn}>
                <Save size={14} /> Save Student Record
              </button>
              <button type="button" className={styles.secondaryBtn} onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Compact Learning Metrics + Progress */}
      <div className={styles.metricsStrip}>
        <div className={styles.statCard}>
          <div className={styles.statVal}>{stats.xp} XP</div>
          <div className={styles.statLabel}>Learning XP</div>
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
          <div className={styles.statLabel}>Challenges Solved</div>
        </div>
      </div>

      <div className={styles.masteryGrid}>
        <div className={styles.masteryCard}>
          <div className={styles.masteryHeader}>
            <span>Curriculum Notes Mastery</span>
            <span className={styles.masteryMeta}>{stats.totalNotesRead} / 397 ({notesPct}%)</span>
          </div>
          <div className={styles.masteryTrack}>
            <div className={styles.masteryFill} style={{ width: `${notesPct}%` }} />
          </div>
        </div>
        <div className={styles.masteryCard}>
          <div className={styles.masteryHeader}>
            <span>Challenges Mastery</span>
            <span className={styles.masteryMeta}>{stats.totalSolved} / 100 ({solvedPct}%)</span>
          </div>
          <div className={styles.masteryTrack}>
            <div className={styles.masteryFill} style={{ width: `${solvedPct}%` }} />
          </div>
        </div>
      </div>

      {/* Student Notifications & Updates Panel */}
      {isOwner && !isAdmin && (
        <section className={`${styles.section} ${styles.sectionSpaced}`} aria-label="Notifications and Updates">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Bell size={16} /> Notifications &amp; Announcements
              {unreadCount > 0 && (
                <span className={styles.notifUnreadBadge}>{unreadCount} unread</span>
              )}
            </h2>
            <div className={styles.notifHeaderTools}>
              <Link href="/assignments" className={styles.secondaryBtn}>
                <ClipboardList size={14} /> Assignments
              </Link>
              {unreadCount > 0 && (
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    markAllAsRead();
                  }}
                >
                  <CheckCheck size={14} /> Mark all as read
                </button>
              )}
            </div>
          </div>

          {notifications.length === 0 ? (
            <p className={styles.mutedText}>
              No notifications yet. Application updates, published assignments, and admin announcements will appear here.
            </p>
          ) : (
            <div className={styles.notifCardsList}>
              {notifications.slice(0, 12).map((n) => {
                const { dateStr, timeStr } = formatNotificationDateTime(n.createdAt);
                return (
                  <div
                    key={n.id}
                    className={`${styles.notifRowCard} ${!n.isRead ? styles.notifRowUnread : ''}`}
                  >
                    <button
                      type="button"
                      className={styles.notifRowClickArea}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!n.isRead) markAsRead(n.id);
                        setSelectedNotif(n);
                      }}
                    >
                      <div className={styles.notifRowIcon}>
                        {n.type === 'APPLICATION_STATUS' ? (
                          <GraduationCap size={16} />
                        ) : n.type === 'ASSIGNMENT_PUBLISHED' ? (
                          <ClipboardList size={16} />
                        ) : (
                          <Megaphone size={16} />
                        )}
                      </div>
                      <div className={styles.notifRowBody}>
                        <div className={styles.notifRowTop}>
                          <span className={styles.notifCategoryPill}>
                            {n.type === 'APPLICATION_STATUS'
                              ? 'Join Us Application'
                              : n.type === 'ASSIGNMENT_PUBLISHED'
                              ? 'New Assignment'
                              : n.priority === 'URGENT' || n.priority === 'IMPORTANT'
                              ? 'Important Update'
                              : 'Announcement'}
                          </span>
                          <span className={styles.notifTimestamp}>
                            {dateStr} • {timeStr}
                          </span>
                        </div>
                        <strong className={styles.notifRowTitle}>{n.title}</strong>
                        <p className={styles.notifRowMsg}>{n.message}</p>
                      </div>
                    </button>
                    <div className={styles.notifRowAction}>
                      {!n.isRead ? (
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            markAsRead(n.id);
                          }}
                        >
                          <Check size={13} /> Mark read
                        </button>
                      ) : (
                        <span className={styles.readStatusTag}>Read</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <NotificationDetailModal
            notification={selectedNotif}
            studentId={portfolio.studentId}
            onClose={() => setSelectedNotif(null)}
          />
        </section>
      )}

      {/* Main Two-Column Profile Grid */}
      <div className={styles.contentGrid}>
        <div className={styles.colStack}>
          {/* Personal & Contact Information */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <User size={16} /> Personal &amp; Contact Details
              </h2>
            </div>
            <div className={styles.detailGrid}>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Full Name</div>
                <span className={styles.detailValue}>{portfolio.name}</span>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Student ID</div>
                <span className={`${styles.detailValue} ${styles.mono}`}>{portfolio.studentId}</span>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Father&apos;s Name</div>
                <span className={styles.detailValue}>{portfolio.fatherName || 'Not specified'}</span>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Mother&apos;s Name</div>
                <span className={styles.detailValue}>{portfolio.motherName || 'Not specified'}</span>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Date of Birth &amp; Gender</div>
                <span className={styles.detailValue}>
                  {portfolio.dob ? new Date(portfolio.dob).toLocaleDateString('en-IN') : 'N/A'} &bull; {portfolio.gender || 'N/A'}
                </span>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Email</div>
                <span className={styles.detailValue}>{portfolio.email}</span>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Mobile / WhatsApp</div>
                <span className={styles.detailValue}>
                  {phoneNumber ? `+91 ${phoneNumber}` : 'N/A'}
                  {whatsappNumber ? ` (WA: +91 ${whatsappNumber})` : ''}
                </span>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Residential Address</div>
                <span className={styles.detailValue}>{addressText}</span>
              </div>
            </div>
          </section>

          {/* Student Projects */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <FolderGit2 size={16} /> Projects ({(portfolio.projects || []).length})
              </h2>
              {canEditPortfolio && (
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setShowAddProject((v) => !v)}
                >
                  <Plus size={14} /> {showAddProject ? 'Close' : 'Add Project'}
                </button>
              )}
            </div>

            {(portfolio.projects || []).length === 0 ? (
              <p className={styles.mutedText}>No projects added yet.</p>
            ) : (
              <div className={styles.projectsGrid}>
                {(portfolio.projects || []).map((proj) => (
                  <div key={proj.id} className={styles.projectCard}>
                    <div className={styles.projectHead}>
                      <strong className={styles.projectTitle}>{proj.title}</strong>
                      {canEditPortfolio && (
                        <button type="button" className={styles.dangerBtn} onClick={() => deleteProject(proj.id)}>
                          <Trash2 size={12} /> Delete
                        </button>
                      )}
                    </div>
                    <p className={styles.projectDesc}>{proj.description}</p>
                    <div className={styles.projectTech}>{proj.techStack}</div>
                    {(safeHttpUrl(proj.repoUrl) || safeHttpUrl(proj.liveUrl)) && (
                      <div className={styles.projectLinks}>
                        {safeHttpUrl(proj.repoUrl) && (
                          <a
                            href={safeHttpUrl(proj.repoUrl)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.projectLink}
                          >
                            Repository <ExternalLink size={12} />
                          </a>
                        )}
                        {safeHttpUrl(proj.liveUrl) && (
                          <a
                            href={safeHttpUrl(proj.liveUrl)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.projectLink}
                          >
                            Live Demo <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {canEditPortfolio && showAddProject && (
              <form className={`${styles.editForm} ${styles.embeddedForm}`} onSubmit={addProject}>
                <strong className={`${styles.fieldLabel} ${styles.fullSpan}`}>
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
                <div className={styles.formActions}>
                  <button type="submit" className={styles.primaryBtn}>
                    <Plus size={14} /> Save Project
                  </button>
                  <button type="button" className={styles.secondaryBtn} onClick={() => setShowAddProject(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>

        <div className={styles.colStack}>
          {/* Programming Languages & Skills */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <Code2 size={16} /> Languages &amp; Skills
              </h2>
            </div>

            <div className={styles.skillGroup}>
              <div className={styles.detailLabel}>Programming Languages</div>
              <div className={styles.skillsWrap}>
                {(portfolio.programmingLanguages || []).length === 0 ? (
                  <span className={styles.mutedText}>No programming languages added yet.</span>
                ) : (
                  (portfolio.programmingLanguages || []).map((lang) => (
                    <span key={lang} className={styles.skillPill}>{lang}</span>
                  ))
                )}
              </div>
            </div>

            <div className={styles.skillGroup}>
              <div className={styles.detailLabel}>Skills &amp; Frameworks</div>
              <div className={styles.skillsWrap}>
                {(portfolio.skills || []).length === 0 ? (
                  <span className={styles.mutedText}>No skills listed yet.</span>
                ) : (
                  (portfolio.skills || []).map((sk) => (
                    <span key={sk} className={styles.skillPill}>{sk}</span>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* Certificates & Education */}
          <section id={challengeCertificate ? undefined : 'certificate'} className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <Award size={16} /> Certificates &amp; Education
              </h2>
            </div>

            {challengeCertificate ? (
              <div className={styles.certLockedBox}>
                <div>
                  <div className={styles.certLockedTitle}>Official SK Classes Certificate Unlocked</div>
                  <p className={styles.certLockedDesc}>
                    Certificate No: {challengeCertificate.certificateUuid}
                  </p>
                </div>
                <a href="#certificate" className={styles.secondaryBtn}>
                  View Certificate
                </a>
              </div>
            ) : (
              <div className={styles.certLockedBox}>
                <div>
                  <div className={styles.certLockedTitle}>
                    10-Challenge Completion Certificate ({Math.min(stats.totalSolved, 10)} / 10)
                  </div>
                  <p className={styles.certLockedDesc}>
                    Solve {Math.max(0, 10 - stats.totalSolved)} more challenge{10 - stats.totalSolved === 1 ? '' : 's'} to unlock your stamped certificate.
                  </p>
                </div>
                <Link href="/practice" className={styles.primaryBtn}>
                  Solve Challenges
                </Link>
              </div>
            )}

            <div className={styles.colStack}>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Certificates</div>
                {(portfolio.certificates || []).length === 0 ? (
                  <p className={styles.mutedText}>No certificates added yet.</p>
                ) : (
                  <div className={styles.subList}>
                    {(portfolio.certificates || []).map((cert, i) => (
                      <div key={`${cert.title}-${i}`} className={styles.subListItem}>
                        <strong>{cert.title}</strong>
                        <div className={styles.subListMeta}>
                          {cert.issuer} {cert.issueDate ? `• ${cert.issueDate}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>
                  <GraduationCap size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                  Education Details
                </div>
                {(portfolio.educationDetails || []).length === 0 ? (
                  <span className={styles.detailValue}>{portfolio.education || 'Not specified'}</span>
                ) : (
                  <div className={styles.subList}>
                    {(portfolio.educationDetails || []).map((ed, i) => (
                      <div key={`${ed.degree}-${i}`} className={styles.subListItem}>
                        <strong>{ed.degree}</strong>
                        <div className={styles.subListMeta}>
                          {[ed.institution, ed.year, ed.grade].filter(Boolean).join(' • ')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {challengeCertificate && (
        <section id="certificate" className={styles.section} style={{ marginTop: 14 }}>
          <CertificateCard data={challengeCertificate} />
        </section>
      )}
    </div>
  );
}
