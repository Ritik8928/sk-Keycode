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

export type LogoutPhase = 'idle' | 'exiting' | 'clearing' | 'navigating';

let authNavigator: ((href: string) => void) | null = null;
let authPrefetcher: ((href: string) => void) | null = null;

export function registerAuthNavigation(
  navigate: ((href: string) => void) | null,
  prefetch?: ((href: string) => void) | null
) {
  authNavigator = navigate;
  authPrefetcher = prefetch || null;
}

const EXIT_ANIMATION_MS = 320;
const LOGOUT_API_TIMEOUT_MS = 3000;

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  logoutPhase: LogoutPhase;
  loginEntranceKey: number;
  setAuth: (user: AuthUser, token: string) => void;
  updateUser: (user: AuthUser) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  completeLogoutTransition: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      logoutPhase: 'idle',
      loginEntranceKey: 0,
      setAuth: (user, token) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('sk_token', token);
        }
        set({ user, token, logoutPhase: 'idle' });
      },
      updateUser: (user) => set({ user }),
      completeLogoutTransition: () => {
        if (get().logoutPhase !== 'idle') {
          set({ logoutPhase: 'idle' });
        }
      },
      refreshSession: async () => {
        if (typeof window === 'undefined' || get().logoutPhase !== 'idle') return;
        try {
          const token = localStorage.getItem('sk_token');
          const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
          let res = await fetch('/svc/auth/api/auth/session', {
            credentials: 'include',
            headers,
          });
          if (get().logoutPhase !== 'idle') return;
          if (res.status === 404) {
            if (!useAuthStore.getState().user) return;
            res = await fetch('/svc/auth/api/auth/me', {
              credentials: 'include',
              headers,
            });
            if (get().logoutPhase !== 'idle') return;
            if (res.status === 401 || res.status === 403) {
              localStorage.removeItem('sk_token');
              set({ user: null, token: null });
              return;
            }
            if (!res.ok) return;
            const meData = await res.json();
            if (meData?.user && get().logoutPhase === 'idle') set({ user: meData.user });
            return;
          }
          if (!res.ok) return;
          const data = await res.json();
          if (get().logoutPhase !== 'idle') return;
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
        if (typeof window === 'undefined') {
          set({ user: null, token: null, logoutPhase: 'idle' });
          return;
        }
        if (get().logoutPhase !== 'idle') return;

        const targetPath = '/auth/login';
        const prefersReduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const exitMs = prefersReduced ? 0 : EXIT_ANIMATION_MS;

        // 1. Preload login route and play smooth exit animation while current UI remains intact
        authPrefetcher?.(targetPath);
        set({ logoutPhase: 'exiting' });
        if (exitMs > 0) {
          await new Promise<void>((resolve) => setTimeout(resolve, exitMs));
        }

        // 2. After exit finishes (content at opacity: 0), clear server and local session
        set({ logoutPhase: 'clearing' });
        const controller = new AbortController();
        const abortTimer = setTimeout(() => controller.abort(), LOGOUT_API_TIMEOUT_MS);
        try {
          const token = localStorage.getItem('sk_token');
          await fetch('/svc/auth/api/auth/logout', {
            method: 'POST',
            credentials: 'include',
            signal: controller.signal,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
        } catch {
          // ensure local cleanup runs even if offline or timed out
        } finally {
          clearTimeout(abortTimer);
        }

        localStorage.removeItem('sk_token');
        localStorage.removeItem('sk-keycode-auth');
        window.scrollTo({ top: 0, behavior: 'auto' });

        // 3. Navigate cleanly to Login page, then release into Login entrance animation
        if (window.location.pathname === targetPath) {
          set((state) => ({
            user: null,
            token: null,
            logoutPhase: 'idle',
            loginEntranceKey: state.loginEntranceKey + 1,
          }));
          return;
        }

        set((state) => ({
          user: null,
          token: null,
          logoutPhase: 'navigating',
          loginEntranceKey: state.loginEntranceKey + 1,
        }));

        if (authNavigator) {
          authNavigator(targetPath);
        } else {
          window.location.assign(targetPath);
        }
      },
    }),
    {
      name: 'sk-keycode-auth',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
      }),
    }
  )
);
