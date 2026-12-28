'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Layers,
  LogOut,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { INSTITUTE_CONFIG, SERVICE_URLS, apiFetch } from '@/lib/api';
import { AuthUser, useAuthStore } from '@/hooks/useAuthStore';
import { AdmissionPDFData, generateAdmissionPDF } from '@/components/PDFGenerator/PDFGenerator';
import styles from './page.module.css';

interface RegistrationRecord extends AuthUser {
  registeredAt: string;
}

type CanonicalEnquiryStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED';

interface EnquiryHistoryItem {
  status: string;
  changedAt: string;
  changedBy: string;
  note: string;
}

interface EnquiryRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  course: string;
  message: string;
  status: CanonicalEnquiryStatus;
  statusHistory?: EnquiryHistoryItem[];
  createdAt: string;
  updatedAt?: string;
}

interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  priority: 'NORMAL' | 'IMPORTANT' | 'URGENT';
  readCount?: number;
  createdAt: string;
}

interface AdminActivity {
  id: string;
  type: string;
  description: string;
  relatedRecordId: string;
  actorUserId?: string | null;
  createdAt: string;
}

interface DashboardData {
  metrics: {
    totalRegistrations: number;
    officialStudents: number;
    activeStudents: number;
    totalEnquiries: number;
    pendingEnquiries: number;
    inProgressEnquiries: number;
    resolvedEnquiries: number;
    newEnquiries: number;
    convertedEnquiries: number;
    totalJoinUs: number;
    pendingJoinUs: number;
    approvedJoinUs?: number;
    rejectedJoinUs?: number;
  };
  enquiryStats?: {
    pending: number;
    approved?: number;
    rejected?: number;
    inProgress: number;
    resolved: number;
  };
  monthly: Array<{
    month: string;
    label: string;
    registrations: number;
    officialStudents?: number;
    enquiries: number;
    joinUs?: number;
  }>;
  recentRegistrations: Array<{
    id: string;
    studentId: string;
    registrationId?: string;
    firstName?: string | null;
    middleName?: string | null;
    lastName?: string | null;
    name: string;
    email: string;
    status: string;
    createdAt: string;
  }>;
  recentEnquiries: EnquiryRecord[];
  recentAdmissions?: AdmissionPDFData[];
}

function formatEnquiryStatusLabel(status: string) {
  const s = String(status || '').toUpperCase();
  if (s === 'IN_PROGRESS' || s === 'CONTACTED') return 'In Progress';
  if (s === 'RESOLVED' || s === 'CONVERTED' || s === 'CLOSED') return 'Resolved';
  return 'Pending';
}

function normalizeEnquiryStatusClient(status: string): CanonicalEnquiryStatus {
  const s = String(status || '').toUpperCase();
  if (s === 'IN_PROGRESS' || s === 'CONTACTED') return 'IN_PROGRESS';
  if (s === 'RESOLVED' || s === 'CONVERTED' || s === 'CLOSED') return 'RESOLVED';
  return 'PENDING';
}

function formatAdmissionStatusLabel(status?: string) {
  const s = String(status || 'IN_PROCESS').toUpperCase();
  if (s === 'APPROVED') return 'Approved';
  if (s === 'REJECTED') return 'Rejected';
  return 'Pending';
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
  | 'registrations'
  | 'enquiries'
  | 'courses'
  | 'lessons'
  | 'assignments'
  | 'announcements'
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
  const { user, logoutPhase, setAuth, logout } = useAuthStore();
  const isLoggingOut = logoutPhase !== 'idle';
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
  const [officialStudents, setOfficialStudents] = useState<AuthUser[]>([]);
  const [allAccounts, setAllAccounts] = useState<AuthUser[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionPDFData[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [activities, setActivities] = useState<AdminActivity[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [lastLoadedAt, setLastLoadedAt] = useState<Date | null>(null);

  // Filters
  const [studentQuery, setStudentQuery] = useState('');
  const [registrationQuery, setRegistrationQuery] = useState('');
  const [regStatusFilter, setRegStatusFilter] = useState('ALL');
  const [regDateFrom, setRegDateFrom] = useState('');
  const [regDateTo, setRegDateTo] = useState('');
  const [enquiryQuery, setEnquiryQuery] = useState('');
  const [enquirySourceFilter, setEnquirySourceFilter] = useState<'ALL' | 'JOIN_US' | 'CONTACT'>('ALL');
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState('ALL');
  const [enqDateFrom, setEnqDateFrom] = useState('');
  const [enqDateTo, setEnqDateTo] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [decidingAppId, setDecidingAppId] = useState<string | null>(null);

  // Admin Modals state
  const [selectedStudentView, setSelectedStudentView] = useState<AuthUser | null>(null);
  const [selectedRegistrationView, setSelectedRegistrationView] = useState<RegistrationRecord | null>(null);
  const [editingStudent, setEditingStudent] = useState<AuthUser | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    dob: '',
    course: '',
    batchTiming: '',
    city: '',
    state: '',
    status: 'ACTIVE',
  });
  const [savingStudentEdit, setSavingStudentEdit] = useState(false);
  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState<AuthUser | null>(null);
  const [deletingStudent, setDeletingStudent] = useState(false);
  const [selectedEnquiry, setSelectedEnquiry] = useState<EnquiryRecord | null>(null);
  const [enquiryNote, setEnquiryNote] = useState('');
  const [selectedAdmission, setSelectedAdmission] = useState<AdmissionPDFData | null>(null);

  // New official student form (New Student Register)
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPw, setNewPw] = useState('Student@123');
  const [newCourse, setNewCourse] = useState('Full Stack');
  const [newBatch, setNewBatch] = useState('Evening');
  const [newCity, setNewCity] = useState('Panvel');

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

  // New Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annPriority, setAnnPriority] = useState<'NORMAL' | 'IMPORTANT' | 'URGENT'>('IMPORTANT');
  const [annMessage, setAnnMessage] = useState('');
  const [publishingAnn, setPublishingAnn] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const results = await Promise.allSettled([
        apiFetch<{ students: AuthUser[] }>(`${SERVICE_URLS.auth}/api/auth/admin/students`),
        apiFetch<{ students: AuthUser[] }>(`${SERVICE_URLS.auth}/api/auth/admin/students?scope=all`),
        apiFetch<{ registrations: RegistrationRecord[] }>(`${SERVICE_URLS.auth}/api/auth/admin/registrations`),
        apiFetch<{ applications: AdmissionPDFData[] }>(`${SERVICE_URLS.admission}/api/admission/admin/list`),
        apiFetch<{ enquiries: EnquiryRecord[] }>(`${SERVICE_URLS.contact}/api/enquiry/admin/list`),
        apiFetch<{ courses: CourseItem[] }>(`${SERVICE_URLS.notes}/api/notes/courses`),
        apiFetch<{ subjects: SubjectItem[] }>(`${SERVICE_URLS.notes}/api/notes/subjects`),
        apiFetch<{ assignments: AssignmentItem[] }>(`${SERVICE_URLS.notes}/api/notes/assignments`),
        apiFetch<DashboardData>(`${SERVICE_URLS.auth}/api/auth/admin/dashboard`),
        apiFetch<{ activities: AdminActivity[] }>(`${SERVICE_URLS.auth}/api/auth/admin/activities?limit=12`),
        apiFetch<{ announcements: AnnouncementItem[] }>(`${SERVICE_URLS.auth}/api/auth/admin/announcements`),
      ]);

      if (results[0].status === 'fulfilled') setOfficialStudents(results[0].value.students || []);
      if (results[1].status === 'fulfilled') setAllAccounts(results[1].value.students || []);
      if (results[2].status === 'fulfilled') setRegistrations(results[2].value.registrations || []);
      if (results[3].status === 'fulfilled') {
        const apps = results[3].value.applications || [];
        setAdmissions(apps);
        setSelectedAdmission((prev) =>
          prev ? apps.find((item) => item.applicationId === prev.applicationId) || prev : null
        );
      }
      if (results[4].status === 'fulfilled') {
        const list = (results[4].value.enquiries || []).map((enq) => ({
          ...enq,
          subject: enq.subject || enq.course || 'General Enquiry',
          status: normalizeEnquiryStatusClient(enq.status),
        }));
        setEnquiries(list);
        setSelectedEnquiry((prev) =>
          prev ? list.find((item) => item.id === prev.id) || prev : null
        );
      }
      if (results[5].status === 'fulfilled') setCourses(results[5].value.courses || []);
      if (results[6].status === 'fulfilled') {
        const loadedSubjects = results[6].value.subjects || [];
        setSubjects(loadedSubjects);
        if (loadedSubjects.length > 0) {
          setLessonSubjSlug((prev) =>
            loadedSubjects.some((s) => s.slug === prev) ? prev : loadedSubjects[0].slug
          );
        }
      }
      if (results[7].status === 'fulfilled') setAssignments(results[7].value.assignments || []);
      if (results[8].status === 'fulfilled') setDashboard(results[8].value);
      if (results[9].status === 'fulfilled') setActivities(results[9].value.activities || []);
      if (results[10].status === 'fulfilled') setAnnouncements(results[10].value.announcements || []);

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
      const res = await apiFetch<{ student: AuthUser; promotedFromRegistration?: boolean }>(
        `${SERVICE_URLS.auth}/api/auth/admin/students`,
        {
          method: 'POST',
          body: JSON.stringify({
            name: newName,
            email: newEmail,
            phone: newPhone.trim() || null,
            password: newPw,
            course: newCourse,
            batchTiming: newBatch,
            city: newCity,
          }),
        }
      );
      const assignedId = res.student.officialStudentId || res.student.studentId;
      toast.success(
        res.promotedFromRegistration
          ? `Officially registered ${res.student.name} with Official Student ID ${assignedId} and notified them!`
          : `Officially registered ${res.student.name} with Official Student ID ${assignedId}!`
      );
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setShowCreate(false);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to register official student');
    }
  }

  async function toggleStudentStatus(s: AuthUser) {
    const next = s.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/auth/admin/students/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      toast.success(`${s.officialStudentId || s.registrationId || s.studentId} marked ${next}`);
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

  function openEditStudentModal(s: AuthUser) {
    setEditingStudent(s);
    setEditForm({
      name: s.name || '',
      email: s.email || '',
      phone: s.phone || '',
      dob: s.dob || '',
      course: s.course || '',
      batchTiming: s.batchTiming || '',
      city: s.city || '',
      state: s.state || '',
      status: s.status || 'ACTIVE',
    });
  }

  async function submitStudentEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent || savingStudentEdit) return;
    setSavingStudentEdit(true);
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/auth/admin/students/${editingStudent.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editForm),
      });
      toast.success(`Updated details for ${editForm.name}`);
      setEditingStudent(null);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update student details');
    } finally {
      setSavingStudentEdit(false);
    }
  }

  async function confirmStudentDeletion() {
    if (!confirmDeleteStudent || deletingStudent) return;
    setDeletingStudent(true);
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/auth/admin/students/${confirmDeleteStudent.id}`, {
        method: 'DELETE',
      });
      toast.success(`Removed ${confirmDeleteStudent.studentId} and all isolated records`);
      setConfirmDeleteStudent(null);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingStudent(false);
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
      toast.success('Assignment published & all students notified!');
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

  async function publishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (publishingAnn) return;
    setPublishingAnn(true);
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/auth/admin/announcements`, {
        method: 'POST',
        body: JSON.stringify({
          title: annTitle.trim(),
          priority: annPriority,
          message: annMessage.trim(),
        }),
      });
      setAnnTitle('');
      setAnnMessage('');
      setAnnPriority('IMPORTANT');
      toast.success('Announcement published & sent to all students!');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to publish announcement');
    } finally {
      setPublishingAnn(false);
    }
  }

  async function deleteAnnouncement(id: string) {
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/auth/admin/announcements/${id}`, { method: 'DELETE' });
      toast.success('Announcement removed');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove announcement');
    }
  }

  async function updateAdmissionStatus(applicationId: string, status: 'APPROVED' | 'REJECTED') {
    if (decidingAppId === applicationId) return;
    setDecidingAppId(applicationId);
    try {
      const res = await apiFetch<{ application: AdmissionPDFData }>(
        `${SERVICE_URLS.admission}/api/admission/admin/${applicationId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }
      );
      setAdmissions((prev) =>
        prev.map((item) => (item.applicationId === applicationId ? res.application : item))
      );
      if (selectedAdmission?.applicationId === applicationId) {
        setSelectedAdmission(res.application);
      }
      toast.success(
        `Application ${applicationId} ${status === 'APPROVED' ? 'approved' : 'rejected'} & applicant notified!`
      );
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setDecidingAppId(null);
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

  async function updateEnquiryStatus(enquiry: EnquiryRecord, status: CanonicalEnquiryStatus, note?: string) {
    try {
      const res = await apiFetch<{ enquiry: EnquiryRecord }>(`${SERVICE_URLS.contact}/api/enquiry/admin/${enquiry.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, note: note || '' }),
      });
      toast.success(`Enquiry marked ${formatEnquiryStatusLabel(status)}`);
      if (selectedEnquiry?.id === enquiry.id && res.enquiry) {
        setSelectedEnquiry({
          ...res.enquiry,
          subject: res.enquiry.subject || res.enquiry.course || 'General Enquiry',
          status: normalizeEnquiryStatusClient(res.enquiry.status),
        });
      }
      setEnquiryNote('');
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Enquiry status update failed');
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
              ? `Currently signed in as ${user.name} (${user.role}). Sign in with an ADMIN account to manage students & enquiries.`
              : 'Sign in with your SK Classes administrator credentials.'}
          </p>

          <form onSubmit={handleAdminLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input
              id="admin-gate-id"
              name="username"
              autoComplete="username"
              className={styles.input}
              placeholder="Admin User ID"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              required
            />
            <input
              id="admin-gate-pw"
              name="password"
              type="password"
              autoComplete="current-password"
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

  const pendingJoinUsCount = admissions.filter((a) => {
    const status = (a.status || 'IN_PROCESS').toUpperCase();
    return status === 'IN_PROCESS' || status === 'PENDING';
  }).length;
  const approvedJoinUsCount = admissions.filter(
    (a) => (a.status || '').toUpperCase() === 'APPROVED'
  ).length;
  const rejectedJoinUsCount = admissions.filter(
    (a) => (a.status || '').toUpperCase() === 'REJECTED'
  ).length;
  const pendingContactCount = enquiries.filter(
    (e) => normalizeEnquiryStatusClient(e.status) === 'PENDING'
  ).length;
  const totalPendingEnquiries = pendingJoinUsCount + pendingContactCount;

  const filteredStudents = officialStudents.filter((s) => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return true;
    const displayId = (s.officialStudentId || s.studentId).toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      displayId.includes(q) ||
      s.email.toLowerCase().includes(q) ||
      (s.course || '').toLowerCase().includes(q)
    );
  });

  const filteredRegistrations = registrations.filter((registration) => {
    const query = registrationQuery.trim().toLowerCase();
    const regId = (registration.registrationId || registration.studentId || '').toLowerCase();
    const matchesQuery =
      !query ||
      registration.name.toLowerCase().includes(query) ||
      (registration.firstName || '').toLowerCase().includes(query) ||
      (registration.lastName || '').toLowerCase().includes(query) ||
      registration.email.toLowerCase().includes(query) ||
      (registration.phone || '').toLowerCase().includes(query) ||
      regId.includes(query);
    const matchesStatus = regStatusFilter === 'ALL' || (registration.status || 'ACTIVE') === regStatusFilter;
    const regTime = new Date(registration.registeredAt || registration.createdAt || '').getTime();
    const afterFrom = !regDateFrom || (!Number.isNaN(regTime) && regTime >= new Date(`${regDateFrom}T00:00:00.000Z`).getTime());
    const beforeTo = !regDateTo || (!Number.isNaN(regTime) && regTime <= new Date(`${regDateTo}T23:59:59.999Z`).getTime());
    return matchesQuery && matchesStatus && afterFrom && beforeTo;
  });

  type UnifiedEnquiryRow =
    | { kind: 'JOIN_US'; id: string; sortTime: number; data: AdmissionPDFData }
    | { kind: 'CONTACT'; id: string; sortTime: number; data: EnquiryRecord };

  const unifiedEnquiryRows: UnifiedEnquiryRow[] = [
    ...admissions.map((adm) => ({
      kind: 'JOIN_US' as const,
      id: adm.applicationId,
      sortTime: new Date(adm.submittedAt || 0).getTime() || 0,
      data: adm,
    })),
    ...enquiries.map((enq) => ({
      kind: 'CONTACT' as const,
      id: enq.id,
      sortTime: new Date(enq.createdAt || 0).getTime() || 0,
      data: enq,
    })),
  ]
    .sort((a, b) => b.sortTime - a.sortTime)
    .filter((row) => {
      if (enquirySourceFilter === 'JOIN_US' && row.kind !== 'JOIN_US') return false;
      if (enquirySourceFilter === 'CONTACT' && row.kind !== 'CONTACT') return false;

      const query = enquiryQuery.trim().toLowerCase();
      const rowTime = row.sortTime;
      const afterFrom = !enqDateFrom || (rowTime > 0 && rowTime >= new Date(`${enqDateFrom}T00:00:00.000Z`).getTime());
      const beforeTo = !enqDateTo || (rowTime > 0 && rowTime <= new Date(`${enqDateTo}T23:59:59.999Z`).getTime());
      if (!afterFrom || !beforeTo) return false;

      if (row.kind === 'JOIN_US') {
        const a = row.data;
        const appStatus = (a.status || 'IN_PROCESS').toUpperCase();
        const matchesStatus =
          enquiryStatusFilter === 'ALL' ||
          (enquiryStatusFilter === 'PENDING' && (appStatus === 'IN_PROCESS' || appStatus === 'PENDING')) ||
          appStatus === enquiryStatusFilter;
        if (!matchesStatus) return false;
        if (!query) return true;
        return [a.applicationId, a.fullName, a.email, a.mobile, a.course, a.city, a.batchTiming]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(query));
      }

      const e = row.data;
      const enqStatus = normalizeEnquiryStatusClient(e.status);
      const matchesStatus = enquiryStatusFilter === 'ALL' || enqStatus === enquiryStatusFilter;
      if (!matchesStatus) return false;
      if (!query) return true;
      return [e.name, e.email, e.phone, e.subject, e.course, e.message]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(query));
    });

  const activeSubjectObj = subjects.find((s) => s.slug === lessonSubjSlug);
  const adminUsers = allAccounts.filter((s) => s.role === 'ADMIN');
  const sectionTitles: Record<AdminSection, string> = {
    dashboard: 'Dashboard',
    students: 'Official Students (New Student Register)',
    registrations: 'User Registrations',
    enquiries: 'Enquiry Management',
    courses: 'Course Management',
    lessons: 'Notes & Lessons',
    assignments: 'Assignments',
    announcements: 'Announcements & Updates',
    users: 'User & Role Management',
    reports: 'Reports',
    settings: 'Settings',
    security: 'Password & Security',
  };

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
              <Users size={17} /> New Student Register <span className={styles.navCount}>{officialStudents.length}</span>
            </button>
            <button className={`${styles.navItem} ${tab === 'registrations' ? styles.navActive : ''}`} onClick={() => setTab('registrations')}>
              <UserPlus size={17} /> Registrations <span className={styles.navCount}>{registrations.length}</span>
            </button>
            <button className={`${styles.navItem} ${tab === 'enquiries' ? styles.navActive : ''}`} onClick={() => setTab('enquiries')}>
              <MessageSquare size={17} /> Enquiry <span className={styles.navCount}>{admissions.length + enquiries.length}</span>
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
            <button className={`${styles.navItem} ${tab === 'announcements' ? styles.navActive : ''}`} onClick={() => setTab('announcements')}>
              <Megaphone size={17} /> Announcements <span className={styles.navCount}>{announcements.length}</span>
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
            <button className={styles.logoutBtn} onClick={() => void logout()} disabled={isLoggingOut}>
              <LogOut size={16} /> {isLoggingOut ? 'Signing out...' : 'Secure logout'}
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
              <Link href="/portfolio" className={styles.miniBtn}><Users size={14} /> SK Community</Link>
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
                  <div className={styles.statLabel}>User Registrations</div>
                  <div className={styles.statVal}>{dashboard?.metrics.totalRegistrations ?? registrations.length}</div>
                  <div className={styles.statNote}>Signup accounts (S###)</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Official Students</div>
                  <div className={styles.statVal}>{dashboard?.metrics.officialStudents ?? officialStudents.length}</div>
                  <div className={styles.statNote}>SK Community (SKS-####-YYYY)</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Total Enquiries</div>
                  <div className={styles.statVal}>{dashboard?.metrics.totalEnquiries ?? admissions.length + enquiries.length}</div>
                  <div className={styles.statNote}>{admissions.length} Join Us (APP) · {enquiries.length} Contact</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Pending Enquiries</div>
                  <div className={styles.statVal}>{dashboard?.metrics.pendingEnquiries ?? totalPendingEnquiries}</div>
                  <div className={styles.statNote}>{pendingJoinUsCount} Join Us awaiting review</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Approved Join Us</div>
                  <div className={styles.statVal}>{dashboard?.metrics.approvedJoinUs ?? approvedJoinUsCount}</div>
                  <div className={styles.statNote}>{rejectedJoinUsCount} rejected</div>
                </div>
              </div>

              <div className={styles.analyticsGrid}>
                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <h2>Monthly Registrations, Official Students &amp; Enquiries</h2>
                      <p>Live 12-month trend from MongoDB records</p>
                    </div>
                  </div>
                  {dashboard ? (
                    <div className={styles.chartWrap}>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={dashboard.monthly} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8edf3" />
                          <XAxis dataKey="label" tickLine={false} axisLine={false} />
                          <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="registrations" name="Signups (S###)" fill="#1e3a5f" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="officialStudents" name="Official Students" fill="#2563eb" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="enquiries" name="Enquiries (APP + Contact)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className={styles.emptyState}>Loading analytics…</p>
                  )}
                </section>
                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <h2>Enquiry Statistics</h2>
                      <p>Status breakdown across Join Us &amp; Contact enquiries</p>
                    </div>
                  </div>
                  <div className={styles.breakdownList}>
                    {[
                      {
                        label: 'Pending / In Process',
                        count: totalPendingEnquiries,
                        color: '#d97706',
                      },
                      {
                        label: 'Approved (Join Us)',
                        count: approvedJoinUsCount,
                        color: '#059669',
                      },
                      {
                        label: 'Rejected (Join Us)',
                        count: rejectedJoinUsCount,
                        color: '#dc2626',
                      },
                      {
                        label: 'Resolved (Contact)',
                        count: dashboard?.enquiryStats?.resolved ?? 0,
                        color: '#2563eb',
                      },
                    ].map((row) => {
                      const total = Math.max(admissions.length + enquiries.length, 1);
                      const pct = Math.round((row.count / total) * 100);
                      return (
                        <div className={styles.breakdownRow} key={row.label}>
                          <div className={styles.breakdownHead}>
                            <span><strong>{row.label}</strong></span>
                            <span>{row.count} ({admissions.length + enquiries.length ? pct : 0}%)</span>
                          </div>
                          <div className={styles.breakdownTrack}>
                            <div className={styles.breakdownFill} style={{ width: `${admissions.length + enquiries.length ? pct : 0}%`, background: row.color }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className={styles.notice} style={{ marginTop: 18 }}>
                    Signup Users (S###), Enquiries (APP#####), and Official Students (SKS-0001-2026) stay cleanly separated across all sections.
                  </div>
                </section>
              </div>

              <div className={styles.dashboardGrid}>
                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <h2>Recent user registrations</h2>
                      <p>Latest signup accounts (shown in Registrations only)</p>
                    </div>
                  </div>
                  {dashboard?.recentRegistrations.length ? (
                    <div className={styles.activityList}>
                      {dashboard.recentRegistrations.map((registration) => (
                        <div className={styles.activityItem} key={registration.id}>
                          <span className={styles.activityDot} />
                          <div className={styles.activityBody}>
                            <strong>{registration.name}</strong>
                            <span>{registration.registrationId || registration.studentId} · {registration.email} · {registration.status}</span>
                          </div>
                          <time dateTime={registration.createdAt}>{new Date(registration.createdAt).toLocaleDateString()}</time>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={styles.emptyState}>No user registrations are available yet.</p>
                  )}
                </section>
                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <h2>Recent Join Us &amp; Enquiries</h2>
                      <p>Latest applications &amp; enquiry submissions</p>
                    </div>
                  </div>
                  {unifiedEnquiryRows.slice(0, 5).length ? (
                    <div className={styles.activityList}>
                      {unifiedEnquiryRows.slice(0, 5).map((row) =>
                        row.kind === 'JOIN_US' ? (
                          <div className={styles.activityItem} key={`adm-${row.id}`}>
                            <span className={styles.activityDot} />
                            <div className={styles.activityBody}>
                              <strong>{row.data.fullName} ({row.data.applicationId})</strong>
                              <span>Join Us · {row.data.course} · {formatAdmissionStatusLabel(row.data.status)}</span>
                            </div>
                            <time dateTime={row.data.submittedAt}>{new Date(row.data.submittedAt).toLocaleDateString()}</time>
                          </div>
                        ) : (
                          <div className={styles.activityItem} key={`enq-${row.id}`}>
                            <span className={styles.activityDot} />
                            <div className={styles.activityBody}>
                              <strong>{row.data.name}</strong>
                              <span>{row.data.subject || row.data.course} · {formatEnquiryStatusLabel(row.data.status)}</span>
                            </div>
                            <time dateTime={row.data.createdAt}>{new Date(row.data.createdAt).toLocaleDateString()}</time>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <p className={styles.emptyState}>No enquiries are available yet.</p>
                  )}
                </section>
              </div>

              <div className={styles.dashboardGrid}>
                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <h2>Recent activity</h2>
                      <p>Persisted registration, enquiry, announcement &amp; admin events</p>
                    </div>
                  </div>
                  {activities.length ? (
                    <div className={styles.activityList}>
                      {activities.map((activity) => (
                        <div className={styles.activityItem} key={activity.id}>
                          <span className={styles.activityDot} />
                          <div className={styles.activityBody}>
                            <strong>{activity.type.replace(/_/g, ' ')}</strong>
                            <span>{activity.description}</span>
                          </div>
                          <time dateTime={activity.createdAt}>{new Date(activity.createdAt).toLocaleString()}</time>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={styles.emptyState}>No recorded activity is available yet.</p>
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
                    <button onClick={() => setTab('students')}><Users size={17} /> New Student Register (SKS)</button>
                    <button onClick={() => setTab('registrations')}><UserPlus size={17} /> User Registrations (S###)</button>
                    <button onClick={() => setTab('enquiries')}><MessageSquare size={17} /> Enquiry &amp; Join Us Review</button>
                    <button onClick={() => setTab('announcements')}><Megaphone size={17} /> Publish Announcement</button>
                    <button onClick={() => setTab('reports')}><Download size={17} /> Download Reports</button>
                  </div>
                </section>
              </div>
            </>
          )}

          {tab === 'announcements' && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <h2>Announcements &amp; Student Notifications</h2>
                  <p>Publish announcements or important updates — all students receive an instant notification with date and time.</p>
                </div>
              </div>

              <div className={styles.settingsGrid}>
                <div className={styles.settingsCard}>
                  <span className={styles.settingsLabel}>Pending Join Us Applications</span>
                  <strong>{pendingJoinUsCount}</strong>
                  <span>Applicants notified automatically when approved or rejected</span>
                </div>
                <div className={styles.settingsCard}>
                  <span className={styles.settingsLabel}>Published Assignments</span>
                  <strong>{assignments.length}</strong>
                  <span>Students are notified automatically upon creation</span>
                </div>
                <div className={styles.settingsCard}>
                  <span className={styles.settingsLabel}>Published Announcements</span>
                  <strong>{announcements.length}</strong>
                  <span>Institute-wide announcements &amp; updates</span>
                </div>
              </div>

              <form className={styles.createForm} onSubmit={publishAnnouncement}>
                <input
                  required
                  className={styles.input}
                  placeholder="Announcement Title (e.g. Holiday Notice / Mock Test Schedule)"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  style={{ gridColumn: 'span 2' }}
                />
                <select
                  className={styles.select}
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as 'NORMAL' | 'IMPORTANT' | 'URGENT')}
                  aria-label="Announcement priority"
                >
                  <option value="NORMAL">General Announcement</option>
                  <option value="IMPORTANT">Important Update</option>
                  <option value="URGENT">Urgent Notice</option>
                </select>
                <textarea
                  required
                  rows={3}
                  className={styles.input}
                  placeholder="Write the announcement or important update message for students..."
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  style={{ gridColumn: '1 / -1' }}
                />
                <div>
                  <button type="submit" className={styles.primaryBtn} disabled={publishingAnn}>
                    <Megaphone size={15} /> {publishingAnn ? 'Publishing...' : 'Publish Announcement'}
                  </button>
                </div>
              </form>

              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Priority</th>
                      <th>Message</th>
                      <th>Published Date &amp; Time</th>
                      <th>Read By</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {announcements.length === 0 ? (
                      <tr>
                        <td colSpan={6} className={styles.emptyState}>
                          No announcements published yet. Create one above to notify students.
                        </td>
                      </tr>
                    ) : (
                      announcements.map((a) => (
                        <tr key={a.id}>
                          <td><strong>{a.title}</strong></td>
                          <td>
                            <span
                              className={
                                a.priority === 'URGENT'
                                  ? styles.pillDanger
                                  : a.priority === 'IMPORTANT'
                                  ? styles.pillWarn
                                  : styles.pillInfo
                              }
                            >
                              {a.priority}
                            </span>
                          </td>
                          <td style={{ maxWidth: 340, whiteSpace: 'normal' }}>{a.message}</td>
                          <td>
                            {new Date(a.createdAt).toLocaleDateString('en-IN')}{' '}
                            ·{' '}
                            {new Date(a.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td>{a.readCount ?? 0}</td>
                          <td>
                            <button
                              className={styles.miniBtn}
                              style={{ color: 'var(--danger)' }}
                              onClick={() => deleteAnnouncement(a.id)}
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'users' && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <h2>Administrator access</h2>
                  <p>{adminUsers.length} administrator account{adminUsers.length === 1 ? '' : 's'} · {officialStudents.length} official student{officialStudents.length === 1 ? '' : 's'} · {registrations.length} user registration{registrations.length === 1 ? '' : 's'}</p>
                </div>
              </div>
              <div className={styles.notice}>
                Granting administrator access allows full access to student, registration and enquiry records. Dedicated administrator accounts are protected from role changes.
              </div>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>Name</th><th>Account ID</th><th>Type</th><th>Email</th><th>Role</th><th>Access</th></tr></thead>
                  <tbody>
                    {allAccounts.map((account) => (
                      <tr key={account.id}>
                        <td><strong>{account.name}</strong></td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{account.officialStudentId || account.registrationId || account.studentId}</td>
                        <td>
                          {account.role === 'ADMIN'
                            ? 'Admin'
                            : account.isOfficialStudent
                            ? 'Official Student'
                            : 'Registered User'}
                        </td>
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
                    {allAccounts.length === 0 && <tr><td colSpan={6} className={styles.emptyState}>No accounts are available.</td></tr>}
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
                  <strong>Official Student report (SKS)</strong>
                  <span>{officialStudents.length} official SK Community records</span>
                  <button className={styles.miniBtn} onClick={() => downloadCsv('sk-classes-official-students.csv', [
                    ['Official Student ID', 'Name', 'Email', 'Course', 'Batch', 'Status', 'XP', 'Notes completed', 'Problems solved'],
                    ...officialStudents.map((s) => [s.officialStudentId || s.studentId, s.name, s.email, s.course || '', s.batchTiming || '', s.status || 'ACTIVE', String(s.progress?.xp ?? 0), String(s.progress?.totalNotesRead ?? 0), String(s.progress?.totalSolved ?? 0)]),
                  ])}><Download size={14} /> Export CSV</button>
                </div>
                <div className={styles.reportCard}>
                  <UserPlus size={20} />
                  <strong>User Registration report (S###)</strong>
                  <span>{registrations.length} signup account records</span>
                  <button className={styles.miniBtn} onClick={() => downloadCsv('sk-classes-user-registrations.csv', [
                    ['Registration ID', 'First Name', 'Middle Name', 'Last Name', 'Full Name', 'DOB', 'Email', 'Mobile', 'Status', 'Registered'],
                    ...registrations.map((r) => [r.registrationId || r.studentId, r.firstName || '', r.middleName || '', r.lastName || '', r.name, r.dob || '', r.email, r.phone || '', r.status || 'ACTIVE', r.registeredAt]),
                  ])}><Download size={14} /> Export CSV</button>
                </div>
                <div className={styles.reportCard}>
                  <MessageSquare size={20} />
                  <strong>Enquiry report (APP##### &amp; Contact)</strong>
                  <span>{admissions.length + enquiries.length} total enquiry records</span>
                  <button className={styles.miniBtn} onClick={() => downloadCsv('sk-classes-enquiries.csv', [
                    ['Type', 'Reference / App ID', 'Name', 'Email', 'Mobile', 'Course / Subject', 'Status', 'Submitted'],
                    ...admissions.map((a) => ['Join Us', a.applicationId, a.fullName, a.email, a.mobile, `${a.course} (${a.batchTiming})`, formatAdmissionStatusLabel(a.status), a.submittedAt]),
                    ...enquiries.map((enquiry) => ['Contact', enquiry.id, enquiry.name, enquiry.email, enquiry.phone, enquiry.subject || enquiry.course, formatEnquiryStatusLabel(enquiry.status), enquiry.createdAt]),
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
                  placeholder="Search by Official ID (SKS-0001-2026), name, or email..."
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  style={{ minWidth: 300 }}
                />
                <button className={styles.primaryBtn} onClick={() => setShowCreate((v) => !v)}>
                  <Plus size={16} /> Register New Student
                </button>
              </div>

              {showCreate && (
                <form className={styles.createForm} onSubmit={createStudent}>
                  <input className={styles.input} required placeholder="Full Name *" value={newName} onChange={(e) => setNewName(e.target.value)} />
                  <input className={styles.input} required type="email" placeholder="Email Address *" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
                  <input className={styles.input} placeholder="Mobile Number (10 digits)" value={newPhone} onChange={(e) => setNewPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} />
                  <input className={styles.input} required placeholder="Initial Password *" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
                  <select className={styles.select} value={newCourse} onChange={(e) => setNewCourse(e.target.value)}>
                    <option value="Full Stack">Full Stack</option>
                    <option value="DSA">DSA</option>
                    <option value="Python">Python</option>
                    <option value="Java">Java</option>
                    <option value="C++">C++</option>
                    <option value="C Programming">C Programming</option>
                    <option value="Machine Learning">Machine Learning</option>
                    <option value="Web Dev">Web Dev</option>
                    <option value="SQL / MySQL">SQL / MySQL</option>
                  </select>
                  <select className={styles.select} value={newBatch} onChange={(e) => setNewBatch(e.target.value)}>
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                    <option value="Evening">Evening</option>
                    <option value="Weekend">Weekend</option>
                  </select>
                  <div style={{ display: 'flex', gap: 8, gridColumn: '1 / -1' }}>
                    <input className={styles.input} placeholder="City" value={newCity} onChange={(e) => setNewCity(e.target.value)} style={{ flex: 1 }} />
                    <button type="submit" className={styles.primaryBtn}>
                      <UserPlus size={15} /> Register Student
                    </button>
                  </div>
                </form>
              )}

              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Official Student ID</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Course &amp; Batch</th>
                      <th>Learning Progress</th>
                      <th>Status</th>
                      <th>SK Community</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((s) => {
                      const displayId = s.officialStudentId || s.studentId;
                      return (
                        <tr key={s.id}>
                          <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#1e3a5f' }}>
                            {displayId}
                          </td>
                          <td><strong>{s.name}</strong></td>
                          <td>{s.email}</td>
                          <td>{s.course || '—'} &bull; {s.batchTiming || 'Evening'}</td>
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
                            <Link href={`/portfolio/${displayId}`} style={{ color: 'var(--primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              View <ExternalLink size={13} />
                            </Link>
                          </td>
                          <td>
                            <div className={styles.actionRow}>
                              <button className={styles.miniBtn} onClick={() => setSelectedStudentView(s)}>
                                <Eye size={13} /> View
                              </button>
                              <button className={styles.miniBtn} onClick={() => openEditStudentModal(s)}>
                                <Edit3 size={13} /> Edit
                              </button>
                              <button className={styles.miniBtn} onClick={() => toggleStudentStatus(s)}>
                                {s.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                              </button>
                              <button className={styles.miniBtn} style={{ color: 'var(--danger)' }} onClick={() => setConfirmDeleteStudent(s)} aria-label={`Delete ${displayId}`}>
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredStudents.length === 0 && (
                      <tr>
                        <td colSpan={8} className={styles.emptyState}>
                          No official students registered yet. Use &ldquo;Register New Student&rdquo; above to assign an Official Student ID (SKS-0001-2026).
                        </td>
                      </tr>
                    )}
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

          {tab === 'registrations' && (
            <section className={styles.panel}>
              <div className={styles.toolbar}>
                <div className={styles.filterGroup}>
                  <input
                    className={styles.input}
                    type="search"
                    placeholder="Search name, email, mobile or ID (S001)"
                    value={registrationQuery}
                    onChange={(event) => setRegistrationQuery(event.target.value)}
                    aria-label="Search registrations"
                  />
                  <select
                    className={styles.select}
                    value={regStatusFilter}
                    onChange={(e) => setRegStatusFilter(e.target.value)}
                    aria-label="Filter registration status"
                  >
                    <option value="ALL">All statuses</option>
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="SUSPENDED">Suspended</option>
                  </select>
                  <input
                    type="date"
                    className={styles.dateInput}
                    value={regDateFrom}
                    onChange={(e) => setRegDateFrom(e.target.value)}
                    aria-label="Registration date from"
                    title="From registration date"
                  />
                  <input
                    type="date"
                    className={styles.dateInput}
                    value={regDateTo}
                    onChange={(e) => setRegDateTo(e.target.value)}
                    aria-label="Registration date to"
                    title="To registration date"
                  />
                  {(registrationQuery || regStatusFilter !== 'ALL' || regDateFrom || regDateTo) && (
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => {
                        setRegistrationQuery('');
                        setRegStatusFilter('ALL');
                        setRegDateFrom('');
                        setRegDateTo('');
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <span>{filteredRegistrations.length} of {registrations.length} user signups</span>
              </div>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Registration ID</th>
                      <th>Submitted Name</th>
                      <th>Date of Birth</th>
                      <th>Email / Mobile</th>
                      <th>Method</th>
                      <th>Status</th>
                      <th>Registered</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRegistrations.map((registration) => {
                      const regId = registration.registrationId || registration.studentId;
                      return (
                        <tr key={registration.id}>
                          <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#1e3a5f' }}>{regId}</td>
                          <td><strong>{registration.name}</strong></td>
                          <td>{registration.dob ? new Date(registration.dob).toLocaleDateString('en-IN') : '—'}</td>
                          <td>{registration.email}{registration.phone ? ` · ${registration.phone}` : ''}</td>
                          <td>{registration.authProvider === 'google' ? 'Google' : 'Email OTP'}</td>
                          <td>
                            <span className={registration.status === 'ACTIVE' ? styles.pillOk : styles.pillDanger}>
                              {registration.status || 'ACTIVE'}
                            </span>
                          </td>
                          <td>
                            {new Date(registration.registeredAt).toLocaleDateString('en-IN')}
                          </td>
                          <td>
                            <div className={styles.actionRow}>
                              <button className={styles.miniBtn} onClick={() => setSelectedRegistrationView(registration)}>
                                <Eye size={13} /> View
                              </button>
                              <button className={styles.miniBtn} onClick={() => toggleStudentStatus(registration)}>
                                {registration.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                              </button>
                              <button className={styles.miniBtn} style={{ color: 'var(--danger)' }} onClick={() => setConfirmDeleteStudent(registration)} aria-label={`Delete ${regId}`}>
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredRegistrations.length === 0 && (
                      <tr><td colSpan={8} className={styles.emptyState}>No user registrations match these filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'enquiries' && (
            <section className={styles.panel}>
              <div className={styles.toolbar}>
                <div className={styles.filterGroup}>
                  <input
                    className={styles.input}
                    type="search"
                    placeholder="Search APP ID, name, email, mobile, course or subject"
                    value={enquiryQuery}
                    onChange={(event) => setEnquiryQuery(event.target.value)}
                    aria-label="Search enquiries"
                  />
                  <select
                    className={styles.select}
                    value={enquirySourceFilter}
                    onChange={(e) => setEnquirySourceFilter(e.target.value as 'ALL' | 'JOIN_US' | 'CONTACT')}
                    aria-label="Filter enquiry type"
                  >
                    <option value="ALL">All Enquiries ({admissions.length + enquiries.length})</option>
                    <option value="JOIN_US">Join Us Applications ({admissions.length})</option>
                    <option value="CONTACT">Contact Enquiries ({enquiries.length})</option>
                  </select>
                  <select
                    className={styles.select}
                    value={enquiryStatusFilter}
                    onChange={(event) => setEnquiryStatusFilter(event.target.value)}
                    aria-label="Filter enquiries by status"
                  >
                    <option value="ALL">All statuses</option>
                    <option value="PENDING">Pending / In Process</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>
                  <input
                    type="date"
                    className={styles.dateInput}
                    value={enqDateFrom}
                    onChange={(e) => setEnqDateFrom(e.target.value)}
                    aria-label="Enquiry date from"
                    title="From enquiry date"
                  />
                  <input
                    type="date"
                    className={styles.dateInput}
                    value={enqDateTo}
                    onChange={(e) => setEnqDateTo(e.target.value)}
                    aria-label="Enquiry date to"
                    title="To enquiry date"
                  />
                  {(enquiryQuery || enquirySourceFilter !== 'ALL' || enquiryStatusFilter !== 'ALL' || enqDateFrom || enqDateTo) && (
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => {
                        setEnquiryQuery('');
                        setEnquirySourceFilter('ALL');
                        setEnquiryStatusFilter('ALL');
                        setEnqDateFrom('');
                        setEnqDateTo('');
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <span>{unifiedEnquiryRows.length} of {admissions.length + enquiries.length} enquiries</span>
              </div>

              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Application / Type</th>
                      <th>Applicant</th>
                      <th>Email / Mobile</th>
                      <th>Course / Subject</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unifiedEnquiryRows.map((row) => {
                      if (row.kind === 'JOIN_US') {
                        const a = row.data;
                        const statusUpper = String(a.status || 'IN_PROCESS').toUpperCase();
                        const isDecided = statusUpper === 'APPROVED' || statusUpper === 'REJECTED';
                        const isUpdating = decidingAppId === a.applicationId;
                        return (
                          <tr key={`adm-${a.applicationId}`}>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#1e3a5f' }}>
                                  {a.applicationId}
                                </span>
                                <span className={styles.typeTag}>Join Us</span>
                              </div>
                            </td>
                            <td>
                              <strong>{a.fullName}</strong>{a.city ? ` (${a.city})` : ''}
                            </td>
                            <td>{a.email} · {a.mobile}</td>
                            <td>{a.course} &bull; {a.batchTiming}</td>
                            <td>{a.submittedAt ? new Date(a.submittedAt).toLocaleDateString('en-IN') : '—'}</td>
                            <td>
                              <span
                                className={
                                  statusUpper === 'APPROVED'
                                    ? styles.pillOk
                                    : statusUpper === 'REJECTED'
                                    ? styles.pillDanger
                                    : styles.pillWarn
                                }
                              >
                                {formatAdmissionStatusLabel(statusUpper)}
                              </span>
                            </td>
                            <td>
                              <div className={styles.actionRow}>
                                <button className={styles.miniBtn} onClick={() => setSelectedAdmission(a)}>
                                  <Eye size={13} /> View
                                </button>
                                <button
                                  type="button"
                                  className={styles.miniBtn}
                                  disabled={isDecided || isUpdating}
                                  title={isDecided ? 'Decision finalized — action disabled permanently' : 'Approve application'}
                                  onClick={() => updateAdmissionStatus(a.applicationId, 'APPROVED')}
                                >
                                  <CheckCircle2 size={13} color={isDecided ? '#94a3b8' : '#10b981'} /> Approve
                                </button>
                                <button
                                  type="button"
                                  className={styles.miniBtn}
                                  disabled={isDecided || isUpdating}
                                  title={isDecided ? 'Decision finalized — action disabled permanently' : 'Reject application'}
                                  onClick={() => updateAdmissionStatus(a.applicationId, 'REJECTED')}
                                >
                                  <XCircle size={13} color={isDecided ? '#94a3b8' : '#ef4444'} /> Reject
                                </button>
                                <button className={styles.miniBtn} onClick={() => generateAdmissionPDF(a)}>
                                  <Download size={13} /> PDF
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      const enquiry = row.data;
                      return (
                        <tr key={`enq-${enquiry.id}`}>
                          <td>
                            <span className={styles.typeTagMuted}>Contact Enquiry</span>
                          </td>
                          <td><strong>{enquiry.name}</strong></td>
                          <td>{enquiry.email} · {enquiry.phone || '—'}</td>
                          <td><strong>{enquiry.subject || enquiry.course}</strong></td>
                          <td>{new Date(enquiry.createdAt).toLocaleDateString('en-IN')}</td>
                          <td>
                            <span
                              className={
                                enquiry.status === 'RESOLVED'
                                  ? styles.pillOk
                                  : enquiry.status === 'IN_PROGRESS'
                                  ? styles.pillInfo
                                  : styles.pillWarn
                              }
                            >
                              {formatEnquiryStatusLabel(enquiry.status)}
                            </span>
                          </td>
                          <td>
                            <div className={styles.actionRow}>
                              <button
                                className={styles.miniBtn}
                                onClick={() => {
                                  setSelectedEnquiry(enquiry);
                                  setEnquiryNote('');
                                }}
                              >
                                <Eye size={13} /> Details
                              </button>
                              <select
                                className={styles.select}
                                value={enquiry.status}
                                onChange={(event) => updateEnquiryStatus(enquiry, event.target.value as CanonicalEnquiryStatus)}
                                aria-label={`Update status for ${enquiry.name}`}
                              >
                                <option value="PENDING">Pending</option>
                                <option value="IN_PROGRESS">In Progress</option>
                                <option value="RESOLVED">Resolved</option>
                              </select>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {unifiedEnquiryRows.length === 0 && (
                      <tr><td colSpan={7} className={styles.emptyState}>No enquiries or Join Us applications match the current filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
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

          {selectedRegistrationView && (
            <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Submitted Signup Details">
              <div className={styles.modalCard}>
                <div className={styles.modalHeader}>
                  <div>
                    <h3>{selectedRegistrationView.name}</h3>
                    <p>
                      Registration ID: {selectedRegistrationView.registrationId || selectedRegistrationView.studentId} · Registered{' '}
                      {selectedRegistrationView.registeredAt
                        ? new Date(selectedRegistrationView.registeredAt).toLocaleString('en-IN')
                        : '—'}
                    </p>
                  </div>
                  <button type="button" className={styles.modalCloseBtn} onClick={() => setSelectedRegistrationView(null)} aria-label="Close modal">
                    <X size={16} />
                  </button>
                </div>
                <div className={styles.detailGrid}>
                  <div className={styles.detailItem}><span>First Name</span><strong>{selectedRegistrationView.firstName || '—'}</strong></div>
                  <div className={styles.detailItem}><span>Middle Name</span><strong>{selectedRegistrationView.middleName || '—'}</strong></div>
                  <div className={styles.detailItem}><span>Last Name</span><strong>{selectedRegistrationView.lastName || '—'}</strong></div>
                  <div className={styles.detailItem}><span>Date of Birth</span><strong>{selectedRegistrationView.dob ? new Date(selectedRegistrationView.dob).toLocaleDateString('en-IN') : 'Not provided'}</strong></div>
                  <div className={styles.detailItem}><span>Email Address</span><strong>{selectedRegistrationView.email}</strong></div>
                  <div className={styles.detailItem}><span>Mobile Number</span><strong>{selectedRegistrationView.phone || 'Not provided'}</strong></div>
                  <div className={styles.detailItem}><span>Signup Method</span><strong>{selectedRegistrationView.authProvider === 'google' ? 'Google Sign-In' : 'Email OTP Verification'}</strong></div>
                  <div className={styles.detailItem}><span>Account Status</span><strong>{selectedRegistrationView.status || 'ACTIVE'}</strong></div>
                </div>
                <div className={styles.modalFooter}>
                  <button type="button" className={styles.miniBtn} onClick={() => setSelectedRegistrationView(null)}>
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {selectedStudentView && (
            <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Official Student Profile Details">
              <div className={styles.modalCard}>
                <div className={styles.modalHeader}>
                  <div>
                    <h3>{selectedStudentView.name}</h3>
                    <p>{selectedStudentView.officialStudentId || selectedStudentView.studentId} · Official Student</p>
                  </div>
                  <button type="button" className={styles.modalCloseBtn} onClick={() => setSelectedStudentView(null)} aria-label="Close modal">
                    <X size={16} />
                  </button>
                </div>
                <div className={styles.detailGrid}>
                  <div className={styles.detailItem}><span>Email</span><strong>{selectedStudentView.email}</strong></div>
                  <div className={styles.detailItem}><span>Mobile</span><strong>{selectedStudentView.phone || 'Not provided'}</strong></div>
                  <div className={styles.detailItem}><span>Date of Birth</span><strong>{selectedStudentView.dob || 'Not provided'}</strong></div>
                  <div className={styles.detailItem}><span>Account Status</span><strong>{selectedStudentView.status || 'ACTIVE'}</strong></div>
                  <div className={styles.detailItem}><span>Course</span><strong>{selectedStudentView.course || 'Not enrolled'}</strong></div>
                  <div className={styles.detailItem}><span>Batch Timing</span><strong>{selectedStudentView.batchTiming || 'Not assigned'}</strong></div>
                  <div className={styles.detailItem}><span>City / State</span><strong>{[selectedStudentView.city, selectedStudentView.state].filter(Boolean).join(', ') || 'Not provided'}</strong></div>
                  <div className={styles.detailItem}><span>Official ID</span><strong>{selectedStudentView.officialStudentId || selectedStudentView.studentId}</strong></div>
                </div>
                <div className={styles.modalFooter}>
                  <Link href={`/portfolio/${selectedStudentView.officialStudentId || selectedStudentView.studentId}`} className={styles.miniBtn}>
                    <ExternalLink size={14} /> Open Full Portfolio
                  </Link>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={() => {
                      const target = selectedStudentView;
                      setSelectedStudentView(null);
                      openEditStudentModal(target);
                    }}
                  >
                    <Edit3 size={14} /> Edit Student Details
                  </button>
                </div>
              </div>
            </div>
          )}

          {editingStudent && (
            <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Edit Student Details">
              <div className={styles.modalCard}>
                <div className={styles.modalHeader}>
                  <div>
                    <h3>Edit Student Details</h3>
                    <p>{editingStudent.officialStudentId || editingStudent.studentId}</p>
                  </div>
                  <button type="button" className={styles.modalCloseBtn} onClick={() => setEditingStudent(null)} aria-label="Close modal">
                    <X size={16} />
                  </button>
                </div>
                <form onSubmit={submitStudentEdit}>
                  <div className={styles.formGrid2}>
                    <div className={styles.formField}>
                      <label htmlFor="edit-st-name">Full Name</label>
                      <input id="edit-st-name" className={styles.input} required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
                    </div>
                    <div className={styles.formField}>
                      <label htmlFor="edit-st-email">Email Address</label>
                      <input id="edit-st-email" className={styles.input} type="email" required value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
                    </div>
                    <div className={styles.formField}>
                      <label htmlFor="edit-st-phone">Mobile Number</label>
                      <input id="edit-st-phone" className={styles.input} value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
                    </div>
                    <div className={styles.formField}>
                      <label htmlFor="edit-st-dob">Date of Birth</label>
                      <input id="edit-st-dob" type="date" className={styles.input} value={editForm.dob} onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })} />
                    </div>
                    <div className={styles.formField}>
                      <label htmlFor="edit-st-course">Course</label>
                      <input id="edit-st-course" className={styles.input} value={editForm.course} onChange={(e) => setEditForm({ ...editForm, course: e.target.value })} />
                    </div>
                    <div className={styles.formField}>
                      <label htmlFor="edit-st-batch">Batch Timing</label>
                      <select id="edit-st-batch" className={styles.select} value={editForm.batchTiming} onChange={(e) => setEditForm({ ...editForm, batchTiming: e.target.value })}>
                        <option value="">Not assigned</option>
                        <option value="Morning">Morning</option>
                        <option value="Afternoon">Afternoon</option>
                        <option value="Evening">Evening</option>
                        <option value="Weekend">Weekend</option>
                      </select>
                    </div>
                    <div className={styles.formField}>
                      <label htmlFor="edit-st-city">City</label>
                      <input id="edit-st-city" className={styles.input} value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} />
                    </div>
                    <div className={styles.formField}>
                      <label htmlFor="edit-st-status">Account Status</label>
                      <select id="edit-st-status" className={styles.select} value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="INACTIVE">INACTIVE</option>
                        <option value="SUSPENDED">SUSPENDED</option>
                      </select>
                    </div>
                  </div>
                  <div className={styles.modalFooter}>
                    <button type="button" className={styles.miniBtn} onClick={() => setEditingStudent(null)}>Cancel</button>
                    <button type="submit" className={styles.primaryBtn} disabled={savingStudentEdit}>
                      {savingStudentEdit ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {confirmDeleteStudent && (
            <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Confirm Account Deletion">
              <div className={styles.modalCard} style={{ maxWidth: 460 }}>
                <div className={styles.modalHeader}>
                  <div>
                    <h3>Confirm Account Removal</h3>
                    <p>{confirmDeleteStudent.officialStudentId || confirmDeleteStudent.registrationId || confirmDeleteStudent.studentId}</p>
                  </div>
                  <button type="button" className={styles.modalCloseBtn} onClick={() => setConfirmDeleteStudent(null)} aria-label="Close modal">
                    <X size={16} />
                  </button>
                </div>
                <p style={{ fontSize: '0.88rem', lineHeight: 1.55, color: '#334155' }}>
                  Are you sure you want to permanently remove <strong>{confirmDeleteStudent.name}</strong> ({confirmDeleteStudent.email}) and all of their isolated profile, progress, and session records? This action cannot be undone.
                </p>
                <div className={styles.modalFooter}>
                  <button type="button" className={styles.miniBtn} onClick={() => setConfirmDeleteStudent(null)}>Cancel</button>
                  <button type="button" className={styles.dangerBtn} onClick={confirmStudentDeletion} disabled={deletingStudent}>
                    <Trash2 size={14} /> {deletingStudent ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {selectedEnquiry && (
            <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Enquiry Details">
              <div className={styles.modalCard}>
                <div className={styles.modalHeader}>
                  <div>
                    <h3>{selectedEnquiry.subject || selectedEnquiry.course}</h3>
                    <p>Received {new Date(selectedEnquiry.createdAt).toLocaleString()}</p>
                  </div>
                  <button type="button" className={styles.modalCloseBtn} onClick={() => setSelectedEnquiry(null)} aria-label="Close modal">
                    <X size={16} />
                  </button>
                </div>
                <div className={styles.detailGrid}>
                  <div className={styles.detailItem}><span>Name</span><strong>{selectedEnquiry.name}</strong></div>
                  <div className={styles.detailItem}><span>Mobile</span><strong>{selectedEnquiry.phone || 'Not provided'}</strong></div>
                  <div className={styles.detailItem}><span>Email</span><strong>{selectedEnquiry.email}</strong></div>
                  <div className={styles.detailItem}><span>Course / Topic</span><strong>{selectedEnquiry.course}</strong></div>
                </div>
                <div className={styles.messageBox}>{selectedEnquiry.message}</div>
                <div className={styles.formGrid2}>
                  <div className={styles.formField}>
                    <label htmlFor="modal-enq-status">Enquiry Status</label>
                    <select
                      id="modal-enq-status"
                      className={styles.select}
                      value={selectedEnquiry.status}
                      onChange={(e) => updateEnquiryStatus(selectedEnquiry, e.target.value as CanonicalEnquiryStatus, enquiryNote)}
                    >
                      <option value="PENDING">Pending</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="RESOLVED">Resolved</option>
                    </select>
                  </div>
                  <div className={styles.formField}>
                    <label htmlFor="modal-enq-note">Add Status Note (Optional)</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        id="modal-enq-note"
                        className={styles.input}
                        style={{ flex: 1 }}
                        placeholder="e.g. Called student, batch shared"
                        value={enquiryNote}
                        onChange={(e) => setEnquiryNote(e.target.value)}
                      />
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={() => updateEnquiryStatus(selectedEnquiry, selectedEnquiry.status, enquiryNote)}
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
                <div style={{ marginTop: 16 }}>
                  <strong style={{ fontSize: '0.82rem', color: '#334155' }}>Status History</strong>
                  <div className={styles.historyList}>
                    {(selectedEnquiry.statusHistory && selectedEnquiry.statusHistory.length > 0
                      ? selectedEnquiry.statusHistory
                      : [{ status: selectedEnquiry.status, changedAt: selectedEnquiry.createdAt, changedBy: 'SYSTEM', note: 'Enquiry logged' }]
                    ).map((h, idx) => (
                      <div className={styles.historyItem} key={`${h.changedAt}-${idx}`}>
                        <div>
                          <strong>{formatEnquiryStatusLabel(h.status)}</strong>
                          {h.note && <div style={{ color: '#475569', marginTop: 2 }}>{h.note}</div>}
                        </div>
                        <div style={{ textAlign: 'right', color: '#64748b' }}>
                          <div>{new Date(h.changedAt).toLocaleString()}</div>
                          <div>{h.changedBy}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {selectedAdmission && (() => {
            const modalStatus = String(selectedAdmission.status || 'IN_PROCESS').toUpperCase();
            const modalDecided = modalStatus === 'APPROVED' || modalStatus === 'REJECTED';
            const modalUpdating = decidingAppId === selectedAdmission.applicationId;
            return (
              <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Join Us Application Details">
                <div className={styles.modalCard}>
                  <div className={styles.modalHeader}>
                    <div>
                      <h3>{selectedAdmission.fullName}</h3>
                      <p>Application {selectedAdmission.applicationId} · Submitted {selectedAdmission.submittedAt ? new Date(selectedAdmission.submittedAt).toLocaleString('en-IN') : '—'}</p>
                    </div>
                    <button type="button" className={styles.modalCloseBtn} onClick={() => setSelectedAdmission(null)} aria-label="Close modal">
                      <X size={16} />
                    </button>
                  </div>
                  <div className={styles.detailGrid}>
                    <div className={styles.detailItem}><span>Father&apos;s Name</span><strong>{selectedAdmission.fatherName}</strong></div>
                    <div className={styles.detailItem}><span>Email</span><strong>{selectedAdmission.email}</strong></div>
                    <div className={styles.detailItem}><span>Mobile / WhatsApp</span><strong>{selectedAdmission.mobile} / {selectedAdmission.whatsapp || selectedAdmission.mobile}</strong></div>
                    <div className={styles.detailItem}><span>Course &amp; Batch</span><strong>{selectedAdmission.course} ({selectedAdmission.batchTiming})</strong></div>
                    <div className={styles.detailItem}><span>Education</span><strong>{selectedAdmission.education}</strong></div>
                    <div className={styles.detailItem}><span>Status</span><strong>{formatAdmissionStatusLabel(modalStatus)}</strong></div>
                    <div className={styles.detailItem} style={{ gridColumn: '1 / -1' }}>
                      <span>Address</span>
                      <strong>{selectedAdmission.address}, {selectedAdmission.city}, {selectedAdmission.state} - {selectedAdmission.pincode}</strong>
                    </div>
                  </div>
                  {selectedAdmission.message && (
                    <div className={styles.messageBox}>{selectedAdmission.message}</div>
                  )}
                  {modalDecided && (
                    <div className={styles.notice} style={{ marginTop: 0 }}>
                      This Join Us application has been <strong>{formatAdmissionStatusLabel(modalStatus).toLowerCase()}</strong>. Action buttons are permanently locked to prevent duplicate actions.
                    </div>
                  )}
                  <div className={styles.modalFooter}>
                    <button type="button" className={styles.miniBtn} onClick={() => generateAdmissionPDF(selectedAdmission)}>
                      <Download size={14} /> Download PDF
                    </button>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      disabled={modalDecided || modalUpdating}
                      onClick={() => updateAdmissionStatus(selectedAdmission.applicationId, 'APPROVED')}
                    >
                      <CheckCircle2 size={14} color={modalDecided ? '#94a3b8' : '#10b981'} /> Approve
                    </button>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      disabled={modalDecided || modalUpdating}
                      onClick={() => updateAdmissionStatus(selectedAdmission.applicationId, 'REJECTED')}
                    >
                      <XCircle size={14} color={modalDecided ? '#94a3b8' : '#ef4444'} /> Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </main>
      </div>
    </div>
  );
}
