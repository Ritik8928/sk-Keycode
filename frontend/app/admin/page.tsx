'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Home,
  KeyRound,
  Layers,
  LogOut,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { INSTITUTE_CONFIG, SERVICE_URLS, apiFetch } from '@/lib/api';
import { AuthUser, useAuthStore } from '@/hooks/useAuthStore';
import { AdmissionPDFData, generateAdmissionPDF } from '@/components/PDFGenerator/PDFGenerator';
import styles from './page.module.css';

interface ContactMsg {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

interface CourseItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  level: string;
  duration: string;
}

interface SubjectItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  _count?: { topics: number };
  topics?: Array<{ id: string; slug: string; title: string; difficulty: string }>;
}

interface AssignmentItem {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  category: string;
  description: string;
  maxMarks?: number;
  isCodingChallenge?: boolean;
}

type AdminSection =
  | 'dashboard'
  | 'students'
  | 'admissions'
  | 'contacts'
  | 'courses'
  | 'lessons'
  | 'assignments'
  | 'email'
  | 'users'
  | 'reports'
  | 'settings'
  | 'security';

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`)
        .join(',')
    )
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function getAdminInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'AD';
}

export default function AdminPanelPage() {
  const { user, setAuth, logout } = useAuthStore();
  const [tab, setTab] = useState<AdminSection>('dashboard');

  // Gate login
  const [loginId, setLoginId] = useState('');
  const [loginPw, setLoginPw] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Admin Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [showAdminPw, setShowAdminPw] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  // Admin data
  const [students, setStudents] = useState<AuthUser[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionPDFData[]>([]);
  const [contacts, setContacts] = useState<ContactMsg[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [lastLoadedAt, setLastLoadedAt] = useState<Date | null>(null);

  const [studentQuery, setStudentQuery] = useState('');
  const [admFilter, setAdmFilter] = useState('ALL');
  const [showCreate, setShowCreate] = useState(false);

  // New student form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPw, setNewPw] = useState('Student@123');
  const [newCourse, setNewCourse] = useState('Full Stack');
  const [newBatch, setNewBatch] = useState('Evening');
  const [newCity, setNewCity] = useState('Pune');

  // New Course & Subject forms
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCat, setCourseCat] = useState('Full Stack');
  const [courseDuration, setCourseDuration] = useState('12 Weeks');
  const [subjName, setSubjName] = useState('');
  const [subjCat, setSubjCat] = useState('Languages');

  // New Note / Lesson form
  const [lessonSubjSlug, setLessonSubjSlug] = useState('javascript');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonDifficulty, setLessonDifficulty] = useState('Beginner');
  const [lessonSummary, setLessonSummary] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [lessonCode, setLessonCode] = useState('');

  // New Assignment form
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDiff, setAssignDiff] = useState('Medium');
  const [assignCat, setAssignCat] = useState('Coursework');
  const [assignDesc, setAssignDesc] = useState('');
  const [assignMarks, setAssignMarks] = useState('100');

  const isAdmin = user?.role === 'ADMIN';

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const results = await Promise.allSettled([
        apiFetch<{ students: AuthUser[] }>(`${SERVICE_URLS.auth}/api/auth/admin/students`),
        apiFetch<{ applications: AdmissionPDFData[] }>(`${SERVICE_URLS.admission}/api/admission/admin/list`),
        apiFetch<{ messages: ContactMsg[] }>(`${SERVICE_URLS.contact}/api/contact/admin/list`),
        apiFetch<{ courses: CourseItem[] }>(`${SERVICE_URLS.notes}/api/notes/courses`),
        apiFetch<{ subjects: SubjectItem[] }>(`${SERVICE_URLS.notes}/api/notes/subjects`),
        apiFetch<{ assignments: AssignmentItem[] }>(`${SERVICE_URLS.notes}/api/notes/assignments`),
      ]);

      if (results[0].status === 'fulfilled') setStudents(results[0].value.students || []);
      if (results[1].status === 'fulfilled') setAdmissions(results[1].value.applications || []);
      if (results[2].status === 'fulfilled') setContacts(results[2].value.messages || []);
      if (results[3].status === 'fulfilled') setCourses(results[3].value.courses || []);
      if (results[4].status === 'fulfilled') {
        const loadedSubjects = results[4].value.subjects || [];
        setSubjects(loadedSubjects);
        if (loadedSubjects.length > 0) {
          setLessonSubjSlug((prev) =>
            loadedSubjects.some((s) => s.slug === prev) ? prev : loadedSubjects[0].slug
          );
        }
      }
      if (results[5].status === 'fulfilled') setAssignments(results[5].value.assignments || []);

      const failedCount = results.filter((r) => r.status === 'rejected').length;
      if (failedCount > 0) {
        toast.error(`${failedCount} admin data source${failedCount === 1 ? '' : 's'} could not be loaded. Use Refresh to retry.`);
      }
      if (results.some((r) => r.status === 'fulfilled')) setLastLoadedAt(new Date());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load admin data');
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const res = await fetch(`${SERVICE_URLS.auth}/api/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: loginId.trim(), password: loginPw, loginType: 'ADMIN' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin login failed');
      if (data.user.role !== 'ADMIN') {
        throw new Error('This account is a Student account, not an Admin.');
      }
      setAuth(data.user, data.token);
      toast.success('Signed in to SK Classes Admin Panel!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Admin login failed');
    } finally {
      setLoggingIn(false);
    }
  }

  async function createStudent(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ student: AuthUser }>(
        `${SERVICE_URLS.auth}/api/auth/admin/students`,
        {
          method: 'POST',
          body: JSON.stringify({
            name: newName,
            email: newEmail,
            password: newPw,
            course: newCourse,
            batchTiming: newBatch,
            city: newCity,
          }),
        }
      );
      toast.success(`Created ${res.student.name} with ID ${res.student.studentId}!`);
      setNewName('');
      setNewEmail('');
      setShowCreate(false);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create student');
    }
  }

  async function toggleStudentStatus(s: AuthUser) {
    const next = s.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/auth/admin/students/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      toast.success(`${s.studentId} marked ${next}`);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed');
    }
  }

  async function grantAdminRole(s: AuthUser) {
    if (!window.confirm(`Grant administrator access to ${s.name}? This gives access to all admin controls.`)) return;
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/auth/admin/students/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: 'ADMIN' }),
      });
      toast.success(`Administrator access granted to ${s.name}`);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update user role');
    }
  }

  async function deleteStudent(s: AuthUser) {
    if (!window.confirm(`Permanently delete ${s.name} (${s.studentId}) and all their records?`)) return;
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/auth/admin/students/${s.id}`, {
        method: 'DELETE',
      });
      toast.success(`Removed ${s.studentId} and all isolated student records`);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  async function addCourse(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(`${SERVICE_URLS.notes}/api/notes/admin/courses`, {
        method: 'POST',
        body: JSON.stringify({ title: courseTitle, category: courseCat, duration: courseDuration }),
      });
      setCourseTitle('');
      toast.success('Course added!');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add course');
    }
  }

  async function deleteCourse(id: string) {
    try {
      await apiFetch(`${SERVICE_URLS.notes}/api/notes/admin/courses/${id}`, { method: 'DELETE' });
      toast.success('Course removed');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  async function addSubject(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(`${SERVICE_URLS.notes}/api/notes/admin/subjects`, {
        method: 'POST',
        body: JSON.stringify({ name: subjName, category: subjCat }),
      });
      setSubjName('');
      toast.success('Subject added!');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add subject');
    }
  }

  async function deleteSubject(id: string) {
    try {
      await apiFetch(`${SERVICE_URLS.notes}/api/notes/admin/subjects/${id}`, { method: 'DELETE' });
      toast.success('Subject removed');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  async function addLessonNote(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(`${SERVICE_URLS.notes}/api/notes/admin/lessons`, {
        method: 'POST',
        body: JSON.stringify({
          subjectSlug: lessonSubjSlug,
          title: lessonTitle,
          difficulty: lessonDifficulty,
          summary: lessonSummary || lessonTitle,
          contentMarkdown: lessonContent,
          codeExample: lessonCode || '// Try it in CodeLab',
        }),
      });
      setLessonTitle('');
      setLessonSummary('');
      setLessonContent('');
      setLessonCode('');
      toast.success('Programming note & lesson published!');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add lesson');
    }
  }

  async function deleteLessonNote(id: string) {
    try {
      await apiFetch(`${SERVICE_URLS.notes}/api/notes/admin/lessons/${id}`, { method: 'DELETE' });
      toast.success('Lesson deleted');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  async function addAssignment(e: React.FormEvent) {
    e.preventDefault();
    const maxMarks = Number(assignMarks);
    if (!assignMarks.trim() || !Number.isSafeInteger(maxMarks) || maxMarks <= 0) {
      toast.error('Maximum marks must be a positive whole number.');
      return;
    }

    try {
      await apiFetch(`${SERVICE_URLS.notes}/api/notes/admin/assignments`, {
        method: 'POST',
        body: JSON.stringify({
          title: assignTitle,
          difficulty: assignDiff,
          category: assignCat,
          description: assignDesc,
          maxMarks,
          isCodingChallenge: false,
        }),
      });
      setAssignTitle('');
      setAssignDesc('');
      setAssignMarks('100');
      toast.success('Assignment created!');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create assignment');
    }
  }

  async function deleteAssignment(id: string) {
    try {
      await apiFetch(`${SERVICE_URLS.notes}/api/notes/admin/assignments/${id}`, { method: 'DELETE' });
      toast.success('Assignment deleted');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  async function updateAdmissionStatus(applicationId: string, status: string) {
    try {
      await apiFetch(`${SERVICE_URLS.admission}/api/admission/admin/${applicationId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast.success(`${applicationId} -> ${status}`);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  }

  async function issueStudentFromAdmission(app: AdmissionPDFData) {
    try {
      const res = await apiFetch<{ student: AuthUser }>(
        `${SERVICE_URLS.auth}/api/auth/admin/students`,
        {
          method: 'POST',
          body: JSON.stringify({
            applicationId: app.applicationId,
            name: app.fullName,
            fatherName: app.fatherName,
            motherName: app.motherName || null,
            dob: app.dob,
            gender: app.gender,
            email: app.email,
            password: 'Student@123',
            course: app.course,
            batchTiming: app.batchTiming,
            education: app.education,
            phone: app.mobile,
            whatsapp: app.whatsapp || app.mobile,
            address: app.address,
            city: app.city,
            state: app.state,
            pincode: app.pincode,
          }),
        }
      );
      await updateAdmissionStatus(app.applicationId, 'APPROVED');
      toast.success(
        `Issued Student ID ${res.student.studentId} with all admission details locked! (Default pw: Student@123)`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not issue student ID');
    }
  }

  async function handleChangeAdminPassword(e: React.FormEvent) {
    e.preventDefault();
    if (newAdminPassword !== confirmAdminPassword) {
      toast.error('New password and confirm password do not match.');
      return;
    }
    if (
      newAdminPassword.length < 8 ||
      !/[A-Z]/.test(newAdminPassword) ||
      !/[a-z]/.test(newAdminPassword) ||
      !/[0-9]/.test(newAdminPassword)
    ) {
      toast.error('New password must be 8+ characters with uppercase, lowercase, and numbers.');
      return;
    }
    setChangingPw(true);
    try {
      const data = await apiFetch<{ message?: string }>(
        `${SERVICE_URLS.auth}/api/auth/admin/change-password`,
        {
          method: 'POST',
          body: JSON.stringify({
            currentPassword,
            newPassword: newAdminPassword,
            confirmPassword: confirmAdminPassword,
          }),
        }
      );
      setCurrentPassword('');
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      toast.success(data.message || 'Admin password changed! Please log in with your new password.');
      await logout();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update admin password');
    } finally {
      setChangingPw(false);
    }
  }

  async function toggleContactStatus(c: ContactMsg) {
    const next = c.status === 'NEW' ? 'RESOLVED' : 'NEW';
    try {
      await apiFetch(`${SERVICE_URLS.contact}/api/contact/admin/${c.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  }

  if (!isAdmin) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.gateCard}>
          <div className={styles.adminBadge} style={{ marginBottom: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={15} /> SK Classes Admin Access
          </div>
          <h1 style={{ fontSize: '1.35rem', fontWeight: 750, color: '#0f172a', marginBottom: 6 }}>Administration Login</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 20 }}>
            {user
              ? `Currently signed in as ${user.name} (${user.role}). Sign in with an ADMIN account to manage students & admissions.`
              : 'Sign in with your SK Classes administrator credentials.'}
          </p>

          <form onSubmit={handleAdminLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input
              className={styles.input}
              placeholder="Admin User ID"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              required
            />
            <input
              type="password"
              className={styles.input}
              placeholder="Admin Password"
              value={loginPw}
              onChange={(e) => setLoginPw(e.target.value)}
              required
            />
            <button type="submit" className={styles.primaryBtn} style={{ justifyContent: 'center' }} disabled={loggingIn}>
              {loggingIn ? 'Verifying...' : 'Sign In as Admin'}
            </button>
          </form>

          <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: '0.84rem' }}>
            <Link href="/auth/forgot-password?mode=admin" style={{ color: 'var(--primary)', fontWeight: 600 }}>
              Forgot Admin Password?
            </Link>
            <Link href="/auth/login?mode=admin" style={{ color: 'var(--text-secondary)' }}>
              Open Main Login Page
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const onlyStudents = students.filter((s) => s.role === 'STUDENT');
  const activeStudents = onlyStudents.filter((s) => (s.status || 'ACTIVE').toUpperCase() === 'ACTIVE').length;
  const pendingAdmissions = admissions.filter((a) => {
    const status = (a.status || 'IN_PROCESS').toUpperCase();
    return status === 'IN_PROCESS' || status === 'PENDING';
  }).length;
  const openContacts = contacts.filter((c) => c.status?.toUpperCase() === 'NEW').length;
  const filteredStudents = onlyStudents.filter(
    (s) =>
      !studentQuery.trim() ||
      s.name.toLowerCase().includes(studentQuery.toLowerCase()) ||
      s.studentId.toLowerCase().includes(studentQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(studentQuery.toLowerCase())
  );
  const filteredAdmissions = admissions.filter(
    (a) => {
      if (admFilter === 'ALL') return true;
      const status = (a.status || 'IN_PROCESS').toUpperCase();
      if (admFilter === 'IN_PROCESS') return status === 'IN_PROCESS' || status === 'PENDING';
      return status === admFilter;
    }
  );
  const activeSubjectObj = subjects.find((s) => s.slug === lessonSubjSlug);
  const adminUsers = students.filter((s) => s.role === 'ADMIN');
  const sectionTitles: Record<AdminSection, string> = {
    dashboard: 'Dashboard',
    students: 'Student Management',
    admissions: 'Registrations',
    contacts: 'Enquiry Management',
    courses: 'Course Management',
    lessons: 'Notes & Lessons',
    assignments: 'Assignments',
    email: 'Email & Notifications',
    users: 'User & Role Management',
    reports: 'Reports',
    settings: 'Settings',
    security: 'Password & Security',
  };
  const activityItems = [
    ...onlyStudents.map((s) => ({
      key: `student-${s.id}`,
      kind: 'Student',
      title: s.name,
      detail: `Student account · ${s.studentId}`,
      at: (s as AuthUser & { createdAt?: string }).createdAt || '',
    })),
    ...admissions.map((a) => ({
      key: `admission-${a.applicationId}`,
      kind: 'Registration',
      title: a.fullName,
      detail: `Application ${a.applicationId} · ${a.status || 'IN_PROCESS'}`,
      at: a.submittedAt || '',
    })),
    ...contacts.map((c) => ({
      key: `contact-${c.id}`,
      kind: 'Enquiry',
      title: c.name,
      detail: `${c.subject} · ${c.status}`,
      at: c.createdAt || '',
    })),
  ]
    .filter((item) => item.at && !Number.isNaN(Date.parse(item.at)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 8);

  return (
    <div className={styles.wrapper}>
      <div className={styles.adminLayout}>
        <aside className={styles.sidebar}>
          <div className={styles.brand}>
            <img className={styles.brandLogo} src="/logo.svg" alt="SK Classes logo" />
            <div className={styles.brandText}>
              <strong>SK - Key of Success</strong>
              <span>Hello Sahil Khan</span>
            </div>
          </div>
          <nav className={styles.sideNav} aria-label="Admin sections">
            <span className={styles.navCaption}>Workspace</span>
            <button className={`${styles.navItem} ${tab === 'dashboard' ? styles.navActive : ''}`} onClick={() => setTab('dashboard')}>
              <Home size={17} /> Dashboard
            </button>
            <span className={styles.navCaption}>People</span>
            <button className={`${styles.navItem} ${tab === 'students' ? styles.navActive : ''}`} onClick={() => setTab('students')}>
              <Users size={17} /> Students <span className={styles.navCount}>{onlyStudents.length}</span>
            </button>
            <button className={`${styles.navItem} ${tab === 'admissions' ? styles.navActive : ''}`} onClick={() => setTab('admissions')}>
              <UserPlus size={17} /> Registrations <span className={styles.navCount}>{admissions.length}</span>
            </button>
            <button className={`${styles.navItem} ${tab === 'contacts' ? styles.navActive : ''}`} onClick={() => setTab('contacts')}>
              <MessageSquare size={17} /> Enquiries <span className={styles.navCount}>{openContacts}</span>
            </button>
            <span className={styles.navCaption}>Learning</span>
            <button className={`${styles.navItem} ${tab === 'courses' ? styles.navActive : ''}`} onClick={() => setTab('courses')}>
              <Layers size={17} /> Courses &amp; Subjects
            </button>
            <button className={`${styles.navItem} ${tab === 'lessons' ? styles.navActive : ''}`} onClick={() => setTab('lessons')}>
              <BookOpen size={17} /> Notes &amp; Lessons
            </button>
            <button className={`${styles.navItem} ${tab === 'assignments' ? styles.navActive : ''}`} onClick={() => setTab('assignments')}>
              <ClipboardList size={17} /> Assignments
            </button>
            <span className={styles.navCaption}>Administration</span>
            <button className={`${styles.navItem} ${tab === 'email' ? styles.navActive : ''}`} onClick={() => setTab('email')}>
              <Mail size={17} /> Email &amp; Notifications
            </button>
            <button className={`${styles.navItem} ${tab === 'users' ? styles.navActive : ''}`} onClick={() => setTab('users')}>
              <ShieldCheck size={17} /> User &amp; Roles
            </button>
            <button className={`${styles.navItem} ${tab === 'reports' ? styles.navActive : ''}`} onClick={() => setTab('reports')}>
              <BarChart3 size={17} /> Reports
            </button>
            <button className={`${styles.navItem} ${tab === 'settings' || tab === 'security' ? styles.navActive : ''}`} onClick={() => setTab('settings')}>
              <Settings size={17} /> Settings
            </button>
          </nav>
          <div className={styles.sidebarBottom}>
            <div className={styles.adminIdentity}>
              <div className={styles.adminAvatar}>{getAdminInitials(user.name)}</div>
              <div className={styles.adminIdentityText}>
                <strong>{user.name}</strong>
                <span>{user.studentId}</span>
              </div>
            </div>
            <button className={styles.logoutBtn} onClick={logout}>
              <LogOut size={16} /> Secure logout
            </button>
          </div>
        </aside>

        <main className={styles.mainContent}>
          <header className={styles.header}>
            <div>
              <div className={styles.eyebrow}>Administration</div>
              <h1 className={styles.title}>{sectionTitles[tab]}</h1>
              {lastLoadedAt && (
                <div className={styles.updatedText}>
                  Data refreshed {lastLoadedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              )}
            </div>
            <div className={styles.actionRow}>
              <Link href="/" className={styles.miniBtn}><ExternalLink size={14} /> View website</Link>
              <button className={styles.miniBtn} onClick={loadAll} disabled={loadingData}>
                <RefreshCw size={14} className={loadingData ? styles.spinning : undefined} /> {loadingData ? 'Refreshing' : 'Refresh data'}
              </button>
            </div>
          </header>

          {tab === 'dashboard' && (
            <>
              <div className={styles.statsGrid}>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Total students</div>
                  <div className={styles.statVal}>{onlyStudents.length}</div>
                  <div className={styles.statNote}>{activeStudents} active accounts</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Registrations</div>
                  <div className={styles.statVal}>{admissions.length}</div>
                  <div className={styles.statNote}>{pendingAdmissions} awaiting review</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Enquiries</div>
                  <div className={styles.statVal}>{contacts.length}</div>
                  <div className={styles.statNote}>{openContacts} open enquiries</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Tracked records</div>
                  <div className={styles.statVal}>{onlyStudents.length + admissions.length + contacts.length}</div>
                  <div className={styles.statNote}>Students, registrations &amp; enquiries</div>
                </div>
              </div>
              <div className={styles.dashboardGrid}>
                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <h2>Recent activity</h2>
                      <p>Latest dated student, registration and enquiry records</p>
                    </div>
                  </div>
                  {activityItems.length ? (
                    <div className={styles.activityList}>
                      {activityItems.map((item) => (
                        <div className={styles.activityItem} key={item.key}>
                          <span className={styles.activityDot} />
                          <div className={styles.activityBody}>
                            <strong>{item.title}</strong>
                            <span>{item.detail}</span>
                          </div>
                          <time dateTime={item.at}>{new Date(item.at).toLocaleDateString()}</time>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={styles.emptyState}>No dated activity is available yet.</p>
                  )}
                </section>
                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <h2>Quick access</h2>
                      <p>Common administration tasks</p>
                    </div>
                  </div>
                  <div className={styles.quickLinks}>
                    <button onClick={() => setTab('students')}><Users size={17} /> Manage students</button>
                    <button onClick={() => setTab('admissions')}><UserPlus size={17} /> Review registrations</button>
                    <button onClick={() => setTab('contacts')}><MessageSquare size={17} /> View enquiries</button>
                    <button onClick={() => setTab('reports')}><FileText size={17} /> Download reports</button>
                  </div>
                </section>
              </div>
            </>
          )}

      {tab === 'email' && (
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <h2>Email &amp; notifications</h2>
              <p>Current email activity and configuration notes</p>
            </div>
          </div>
          <div className={styles.settingsGrid}>
            <div className={styles.settingsCard}>
              <span className={styles.settingsLabel}>Open enquiries</span>
              <strong>{openContacts}</strong>
              <span>New messages awaiting review</span>
            </div>
            <div className={styles.settingsCard}>
              <span className={styles.settingsLabel}>Pending registrations</span>
              <strong>{pendingAdmissions}</strong>
              <span>Applications awaiting review</span>
            </div>
          </div>
          <div className={styles.notice}>
            Signup verification and admission email delivery are configured by the backend service environment. This project does not expose notification templates or delivery toggles in its current admin API; no email settings are changed here.
          </div>
          <button className={styles.primaryBtn} onClick={() => setTab('contacts')}>
            <MessageSquare size={16} /> Review enquiries
          </button>
        </section>
      )}

      {tab === 'users' && (
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <h2>Administrator access</h2>
              <p>{adminUsers.length} administrator account{adminUsers.length === 1 ? '' : 's'} · {onlyStudents.length} student account{onlyStudents.length === 1 ? '' : 's'}</p>
            </div>
          </div>
          <div className={styles.notice}>
            Granting administrator access allows full access to student, registration and enquiry records. Dedicated administrator accounts are protected from role changes.
          </div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Name</th><th>Account ID</th><th>Email</th><th>Role</th><th>Access</th></tr></thead>
              <tbody>
                {students.map((account) => (
                  <tr key={account.id}>
                    <td><strong>{account.name}</strong></td>
                    <td>{account.studentId}</td>
                    <td>{account.email}</td>
                    <td>{account.role}</td>
                    <td>
                      {account.role === 'STUDENT' ? (
                        <button className={styles.miniBtn} onClick={() => grantAdminRole(account)}>Grant admin access</button>
                      ) : (
                        <span className={styles.pillOk}>Administrator</span>
                      )}
                    </td>
                  </tr>
                ))}
                {students.length === 0 && <tr><td colSpan={5} className={styles.emptyState}>No accounts are available.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'reports' && (
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <h2>Reports</h2>
              <p>Export the currently loaded records as CSV files</p>
            </div>
          </div>
          <div className={styles.reportGrid}>
            <div className={styles.reportCard}>
              <Users size={20} />
              <strong>Student report</strong>
              <span>{onlyStudents.length} student records</span>
              <button className={styles.miniBtn} onClick={() => downloadCsv('sk-classes-students.csv', [
                ['Student ID', 'Name', 'Email', 'Course', 'Batch', 'Status', 'XP', 'Notes completed', 'Problems solved'],
                ...onlyStudents.map((s) => [s.studentId, s.name, s.email, s.course || '', s.batchTiming || '', s.status || 'ACTIVE', String(s.progress?.xp ?? 0), String(s.progress?.totalNotesRead ?? 0), String(s.progress?.totalSolved ?? 0)]),
              ])}><Download size={14} /> Export CSV</button>
            </div>
            <div className={styles.reportCard}>
              <UserPlus size={20} />
              <strong>Registration report</strong>
              <span>{admissions.length} application records</span>
              <button className={styles.miniBtn} onClick={() => downloadCsv('sk-classes-registrations.csv', [
                ['Application ID', 'Name', 'Email', 'Mobile', 'Course', 'Batch', 'Status', 'Submitted'],
                ...admissions.map((a) => [a.applicationId, a.fullName, a.email, a.mobile, a.course, a.batchTiming, a.status || 'IN_PROCESS', a.submittedAt]),
              ])}><Download size={14} /> Export CSV</button>
            </div>
            <div className={styles.reportCard}>
              <MessageSquare size={20} />
              <strong>Enquiry report</strong>
              <span>{contacts.length} enquiry records</span>
              <button className={styles.miniBtn} onClick={() => downloadCsv('sk-classes-enquiries.csv', [
                ['Name', 'Email', 'Phone', 'Subject', 'Message', 'Status', 'Received'],
                ...contacts.map((c) => [c.name, c.email, c.phone || '', c.subject, c.message, c.status, c.createdAt]),
              ])}><Download size={14} /> Export CSV</button>
            </div>
          </div>
        </section>
      )}

      {tab === 'settings' && (
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <h2>Website &amp; admin settings</h2>
              <p>Current website details and account security</p>
            </div>
          </div>
          <div className={styles.settingsGrid}>
            <div className={styles.settingsCard}>
              <span className={styles.settingsLabel}>Website identity</span>
              <strong>{INSTITUTE_CONFIG.name}</strong>
              <span>{INSTITUTE_CONFIG.type}</span>
            </div>
            <div className={styles.settingsCard}>
              <span className={styles.settingsLabel}>Contact email</span>
              <strong>{INSTITUTE_CONFIG.email}</strong>
              <span>{INSTITUTE_CONFIG.phone}</span>
            </div>
            <div className={styles.settingsCard}>
              <span className={styles.settingsLabel}>Signed-in administrator</span>
              <strong>{user.name}</strong>
              <span>{user.studentId} · {user.email}</span>
            </div>
          </div>
          <div className={styles.notice}>
            Website identity and contact details are environment-configured; editing is not available in the existing admin API.
          </div>
          <button className={styles.primaryBtn} onClick={() => setTab('security')}>
            <KeyRound size={16} /> Password &amp; security
          </button>
        </section>
      )}

      {tab === 'students' && (
        <div className={styles.panel}>
          <div className={styles.toolbar}>
            <input
              className={styles.input}
              placeholder="Search by Student ID, name, or email..."
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
              style={{ minWidth: 280 }}
            />
            <button className={styles.primaryBtn} onClick={() => setShowCreate((v) => !v)}>
              <Plus size={16} /> Register New Student
            </button>
          </div>

          {showCreate && (
            <form className={styles.createForm} onSubmit={createStudent}>
              <input className={styles.input} required placeholder="Full Name" value={newName} onChange={(e) => setNewName(e.target.value)} />
              <input className={styles.input} required type="email" placeholder="Email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              <input className={styles.input} required placeholder="Initial Password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
              <select className={styles.select} value={newCourse} onChange={(e) => setNewCourse(e.target.value)}>
                <option value="Full Stack">Full Stack</option>
                <option value="DSA">DSA</option>
                <option value="Python">Python</option>
                <option value="Java">Java</option>
                <option value="C++">C++</option>
                <option value="Machine Learning">Machine Learning</option>
              </select>
              <select className={styles.select} value={newBatch} onChange={(e) => setNewBatch(e.target.value)}>
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
                <option value="Weekend">Weekend</option>
              </select>
              <div style={{ display: 'flex', gap: 8 }}>
                <input className={styles.input} placeholder="City" value={newCity} onChange={(e) => setNewCity(e.target.value)} style={{ flex: 1 }} />
                <button type="submit" className={styles.primaryBtn}>Issue ID</button>
              </div>
            </form>
          )}

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Course &amp; Batch</th>
                  <th>Learning Progress</th>
                  <th>Status</th>
                  <th>Portfolio</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#1e3a5f' }}>
                      {s.studentId}
                    </td>
                    <td><strong>{s.name}</strong></td>
                    <td>{s.email}</td>
                    <td>{s.course} &bull; {s.batchTiming || 'Evening'}</td>
                    <td>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <strong>{s.progress?.xp ?? 0} XP</strong> &bull; {s.progress?.totalNotesRead ?? 0} notes &bull; {s.progress?.totalSolved ?? 0} solved
                      </span>
                    </td>
                    <td>
                      <span className={s.status === 'ACTIVE' ? styles.pillOk : styles.pillDanger}>
                        {s.status || 'ACTIVE'}
                      </span>
                    </td>
                    <td>
                      <Link href={`/portfolio/${s.studentId}`} style={{ color: 'var(--primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        View <ExternalLink size={13} />
                      </Link>
                    </td>
                    <td>
                      <div className={styles.actionRow}>
                        <button className={styles.miniBtn} onClick={() => toggleStudentStatus(s)}>
                          {s.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className={styles.miniBtn} style={{ color: 'var(--danger)' }} onClick={() => deleteStudent(s)} aria-label={`Delete ${s.studentId}`}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'courses' && (
        <div className={styles.panel}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: 12 }}>Manage Courses ({courses.length})</h2>
          <form className={styles.createForm} onSubmit={addCourse}>
            <input required className={styles.input} placeholder="Course Title (e.g. Cloud & DevOps)" value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} />
            <input className={styles.input} placeholder="Category (e.g. Full Stack)" value={courseCat} onChange={(e) => setCourseCat(e.target.value)} />
            <div style={{ display: 'flex', gap: 8 }}>
              <input className={styles.input} placeholder="Duration (e.g. 12 Weeks)" value={courseDuration} onChange={(e) => setCourseDuration(e.target.value)} style={{ flex: 1 }} />
              <button type="submit" className={styles.primaryBtn}><Plus size={15} /> Add Course</button>
            </div>
          </form>

          <div className={styles.tableWrap} style={{ marginBottom: 28 }}>
            <table className={styles.table}>
              <thead>
                <tr><th>Course Title</th><th>Category</th><th>Duration</th><th>Action</th></tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.title}</strong></td>
                    <td>{c.category}</td>
                    <td>{c.duration}</td>
                    <td>
                      <button className={styles.miniBtn} style={{ color: 'var(--danger)' }} onClick={() => deleteCourse(c.id)}>
                        <Trash2 size={13} /> Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: 12 }}>Manage Subjects ({subjects.length})</h2>
          <form className={styles.createForm} onSubmit={addSubject}>
            <input required className={styles.input} placeholder="Subject Name (e.g. Go Programming)" value={subjName} onChange={(e) => setSubjName(e.target.value)} />
            <select className={styles.select} value={subjCat} onChange={(e) => setSubjCat(e.target.value)}>
              <option value="Languages">Languages</option>
              <option value="Web & Frontend">Web &amp; Frontend</option>
              <option value="Databases">Databases</option>
              <option value="CS & AI">CS &amp; AI</option>
            </select>
            <div>
              <button type="submit" className={styles.primaryBtn}><Plus size={15} /> Add Subject</button>
            </div>
          </form>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr><th>Subject</th><th>Slug</th><th>Category</th><th>Lessons</th><th>Action</th></tr>
              </thead>
              <tbody>
                {subjects.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td>
                    <td><code>{s.slug}</code></td>
                    <td>{s.category}</td>
                    <td>{s._count?.topics || 0} chapters</td>
                    <td>
                      <button className={styles.miniBtn} style={{ color: 'var(--danger)' }} onClick={() => deleteSubject(s.id)}>
                        <Trash2 size={13} /> Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'lessons' && (
        <div className={styles.panel}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: 12 }}>Add Programming Note / Lesson</h2>
          <form className={styles.createForm} onSubmit={addLessonNote}>
            <select className={styles.select} value={lessonSubjSlug} onChange={(e) => setLessonSubjSlug(e.target.value)}>
              {subjects.map((s) => (
                <option key={s.id} value={s.slug}>{s.name} ({s._count?.topics || 0})</option>
              ))}
            </select>
            <input required className={styles.input} placeholder="Lesson Title (e.g. Async Generators)" value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} />
            <select className={styles.select} value={lessonDifficulty} onChange={(e) => setLessonDifficulty(e.target.value)}>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
            <input className={styles.input} placeholder="Short summary..." value={lessonSummary} onChange={(e) => setLessonSummary(e.target.value)} style={{ gridColumn: '1 / -1' }} />
            <textarea required rows={4} className={styles.input} placeholder="Markdown study notes content..." value={lessonContent} onChange={(e) => setLessonContent(e.target.value)} style={{ gridColumn: '1 / -1' }} />
            <textarea rows={3} className={styles.input} placeholder="Code example (optional)..." value={lessonCode} onChange={(e) => setLessonCode(e.target.value)} style={{ gridColumn: '1 / -1', fontFamily: 'var(--font-mono)' }} />
            <div>
              <button type="submit" className={styles.primaryBtn}><Plus size={15} /> Publish Lesson Note</button>
            </div>
          </form>

          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 10 }}>
            Existing Lessons in {activeSubjectObj?.name || lessonSubjSlug} ({activeSubjectObj?.topics?.length || 0})
          </h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr><th>Title</th><th>Slug</th><th>Difficulty</th><th>Action</th></tr>
              </thead>
              <tbody>
                {(activeSubjectObj?.topics || []).slice(0, 40).map((t) => (
                  <tr key={t.id}>
                    <td><strong>{t.title}</strong></td>
                    <td><code>{t.slug}</code></td>
                    <td>{t.difficulty}</td>
                    <td>
                      <div className={styles.actionRow}>
                        <Link href={`/notes/${lessonSubjSlug}/${t.slug}`} className={styles.miniBtn}>View</Link>
                        <button className={styles.miniBtn} style={{ color: 'var(--danger)' }} onClick={() => deleteLessonNote(t.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'assignments' && (
        <div className={styles.panel}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: 12 }}>Create Course Assignment</h2>
          <form className={styles.createForm} onSubmit={addAssignment}>
            <input required className={styles.input} placeholder="Assignment Title" value={assignTitle} onChange={(e) => setAssignTitle(e.target.value)} />
            <select className={styles.select} value={assignDiff} onChange={(e) => setAssignDiff(e.target.value)}>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className={styles.input} placeholder="Category (e.g. React)" value={assignCat} onChange={(e) => setAssignCat(e.target.value)} style={{ flex: 1 }} />
              <input
                className={styles.input}
                type="number"
                min={1}
                step={1}
                required
                aria-label="Maximum marks"
                placeholder="Max Marks"
                value={assignMarks}
                onChange={(e) => setAssignMarks(e.target.value)}
                style={{ width: 95 }}
              />
            </div>
            <textarea required rows={3} className={styles.input} placeholder="Assignment instructions & deliverables..." value={assignDesc} onChange={(e) => setAssignDesc(e.target.value)} style={{ gridColumn: '1 / -1' }} />
            <div>
              <button type="submit" className={styles.primaryBtn}><Plus size={15} /> Create Assignment</button>
            </div>
          </form>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr><th>Title</th><th>Category</th><th>Difficulty</th><th>Max Marks</th><th>Action</th></tr>
              </thead>
              <tbody>
                {assignments.length === 0 ? (
                  <tr><td colSpan={5} style={{ color: 'var(--text-secondary)' }}>No custom coursework assignments created yet. (100 coding challenges live on Challenges Arena.)</td></tr>
                ) : (
                  assignments.map((a) => (
                    <tr key={a.id}>
                      <td><strong>{a.title}</strong></td>
                      <td>{a.category}</td>
                      <td>{a.difficulty}</td>
                      <td>{a.maxMarks ?? 100}</td>
                      <td>
                        <button className={styles.miniBtn} style={{ color: 'var(--danger)' }} onClick={() => deleteAssignment(a.id)}>
                          <Trash2 size={13} /> Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'admissions' && (
        <div className={styles.panel}>
          <div className={styles.toolbar}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['ALL', 'IN_PROCESS', 'APPROVED', 'REJECTED'].map((st) => (
                <button
                  key={st}
                  className={`${styles.tabBtn} ${admFilter === st ? styles.tabActive : ''}`}
                  onClick={() => setAdmFilter(st)}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Application ID</th>
                  <th>Applicant</th>
                  <th>Contact</th>
                  <th>Course &amp; Batch</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAdmissions.map((a) => (
                  <tr key={a.applicationId}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{a.applicationId}</td>
                    <td><strong>{a.fullName}</strong> ({a.city})</td>
                    <td>{a.email} &bull; +91 {a.mobile}</td>
                    <td>{a.course} &bull; {a.batchTiming}</td>
                    <td>
                      <span
                        className={
                          a.status === 'APPROVED'
                            ? styles.pillOk
                            : a.status === 'REJECTED'
                            ? styles.pillDanger
                            : styles.pillWarn
                        }
                      >
                        {a.status || 'IN_PROCESS'}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actionRow}>
                        <button className={styles.miniBtn} onClick={() => updateAdmissionStatus(a.applicationId, 'APPROVED')}>
                          <CheckCircle2 size={13} color="#10b981" /> Approve
                        </button>
                        <button className={styles.miniBtn} onClick={() => updateAdmissionStatus(a.applicationId, 'REJECTED')}>
                          <XCircle size={13} color="#ef4444" /> Reject
                        </button>
                        <button className={styles.miniBtn} onClick={() => issueStudentFromAdmission(a)}>
                          <UserPlus size={13} color="#6366f1" /> Issue Student ID
                        </button>
                        <button className={styles.miniBtn} onClick={() => generateAdmissionPDF(a)}>
                          <Download size={13} /> PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'contacts' && (
        <div className={styles.panel}>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email / Phone</th>
                  <th>Subject</th>
                  <th>Message</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.email} {c.phone ? `• ${c.phone}` : ''}</td>
                    <td>{c.subject}</td>
                    <td style={{ maxWidth: 320, whiteSpace: 'normal' }}>{c.message}</td>
                    <td>
                      <span className={c.status === 'RESOLVED' ? styles.pillOk : styles.pillWarn}>
                        {c.status}
                      </span>
                    </td>
                    <td>
                      <button className={styles.miniBtn} onClick={() => toggleContactStatus(c)}>
                        {c.status === 'NEW' ? 'Mark Resolved' : 'Reopen'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className={styles.panel}>
          <div style={{ maxWidth: 460 }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: 6 }}>
              Admin Security &amp; Change Password
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: 18 }}>
              Changing the password for fixed Admin User ID <code>{user.studentId}</code> updates MongoDB with bcrypt hashing and invalidates all active admin sessions.
            </p>

            <form onSubmit={handleChangeAdminPassword} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label htmlFor="admin-curr-pw" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 5 }}>
                  Current Password
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    id="admin-curr-pw"
                    type={showAdminPw ? 'text' : 'password'}
                    required
                    className={styles.input}
                    style={{ width: '100%', paddingRight: 38 }}
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPw((v) => !v)}
                    aria-label={showAdminPw ? 'Hide passwords' : 'Show passwords'}
                    style={{ position: 'absolute', right: 10, background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
                  >
                    {showAdminPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="admin-new-pw" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 5 }}>
                  New Password
                </label>
                <input
                  id="admin-new-pw"
                  type={showAdminPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  className={styles.input}
                  style={{ width: '100%' }}
                  placeholder="Min 8 chars (uppercase, lowercase, number)"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="admin-confirm-pw" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 5 }}>
                  Confirm New Password
                </label>
                <input
                  id="admin-confirm-pw"
                  type={showAdminPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  className={styles.input}
                  style={{ width: '100%' }}
                  placeholder="Re-enter new password"
                  value={confirmAdminPassword}
                  onChange={(e) => setConfirmAdminPassword(e.target.value)}
                />
              </div>

              <button type="submit" className={styles.primaryBtn} style={{ justifyContent: 'center', marginTop: 4 }} disabled={changingPw}>
                <KeyRound size={15} />
                {changingPw ? 'Updating Password...' : 'Change Admin Password'}
              </button>
            </form>
          </div>
        </div>
      )}
        </main>
      </div>
    </div>
  );
}
