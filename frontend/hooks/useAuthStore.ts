import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface PortfolioProject {
  id: string;
  userId: string;
  title: string;
  description: string;
  techStack: string;
  repoUrl?: string | null;
  liveUrl?: string | null;
  createdAt?: string;
}

export interface PortfolioCertificate {
  id?: string;
  certificateUuid?: string;
  title: string;
  issuer: string;
  courseName?: string;
  teacherName?: string;
  issueDate?: string;
  solvedCount?: number;
  credentialUrl?: string;
}

export interface EducationDetail {
  id?: string;
  degree: string;
  institution?: string;
  year?: string;
  grade?: string;
}

export interface ContactInfo {
  phone?: string;
  whatsapp?: string;
  city?: string;
  state?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  websiteUrl?: string;
}

export interface AuthUser {
  id: string;
  userId?: string;
  studentId: string;
  registrationId?: string | null;
  officialStudentId?: string | null;
  isSelfRegistered?: boolean;
  isOfficialStudent?: boolean;
  officialRegisteredAt?: string | null;
  applicationId?: string | null;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  name: string;
  fatherName?: string | null;
  motherName?: string | null;
  dob?: string | null;
  gender?: string | null;
  email: string;
  role: string;
  status?: string;
  createdAt?: string;
  authProvider?: string;
  hasPassword?: boolean;
  course?: string | null;
  batchTiming?: string | null;
  education?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  source?: string | null;
  admissionMessage?: string | null;
  profilePhoto?: string | null;
  headline?: string | null;
  bio?: string | null;
  portfolioDescription?: string | null;
  skills?: string[];
  programmingLanguages?: string[];
  certificates?: PortfolioCertificate[];
  educationDetails?: EducationDetail[];
  contactInfo?: ContactInfo;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  websiteUrl?: string | null;
  isPublic?: boolean;
  projects?: PortfolioProject[];
  progress?: {
    xp: number;
    streakDays: number;
    totalNotesRead: number;
    totalSolved: number;
    lastActiveDate?: string;
  };
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  setAuth: (user: AuthUser, token: string) => void;
  updateUser: (user: AuthUser) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      setAuth: (user, token) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('sk_token', token);
        }
        set({ user, token });
      },
      updateUser: (user) => set({ user }),
      refreshSession: async () => {
        if (typeof window === 'undefined') return;
        try {
          const token = localStorage.getItem('sk_token');
          const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
          let res = await fetch('/svc/auth/api/auth/session', {
            credentials: 'include',
            headers,
          });
          if (res.status === 404) {
            if (!useAuthStore.getState().user) return;
            res = await fetch('/svc/auth/api/auth/me', {
              credentials: 'include',
              headers,
            });
            if (res.status === 401 || res.status === 403) {
              localStorage.removeItem('sk_token');
              set({ user: null, token: null });
              return;
            }
            if (!res.ok) return;
            const meData = await res.json();
            if (meData?.user) set({ user: meData.user });
            return;
          }
          if (!res.ok) return;
          const data = await res.json();
          if (data?.authenticated && data?.user) {
            set({ user: data.user });
          } else if (data?.authenticated === false) {
            localStorage.removeItem('sk_token');
            set({ user: null, token: null });
          }
        } catch {
          // ignore transient network errors during hydration
        }
      },
      logout: async () => {
        if (typeof window !== 'undefined') {
          try {
            const token = localStorage.getItem('sk_token');
            await fetch('/svc/auth/api/auth/logout', {
              method: 'POST',
              credentials: 'include',
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
          } catch {
            // ensure local cleanup runs even if offline
          }
          localStorage.removeItem('sk_token');
          set({ user: null, token: null });
          const p = window.location.pathname;
          if (
            ['/portfolio', '/admin', '/auth/set-password'].some((r) => p === r || p.startsWith(`${r}/`)) ||
            p.startsWith('/notes/')
          ) {
            window.location.assign('/auth/login');
          }
          return;
        }
        set({ user: null, token: null });
      },
    }),
    {
      name: 'sk-keycode-auth',
    }
  )
);
