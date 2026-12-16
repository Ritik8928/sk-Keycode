/**
 * Centralized API Configuration for SK KeyCode's 8 Backend Microservices
 */

export const SERVICE_URLS = {
  auth: '/svc/auth',
  notes: '/svc/notes',
  editor: '/svc/editor',
  progress: '/svc/progress',
  practice: '/svc/practice',
  contact: '/svc/contact',
  chatbot: '/svc/chatbot',
  admission: '/svc/admission',
};

export const INSTITUTE_CONFIG = {
  name: process.env.NEXT_PUBLIC_INSTITUTE_NAME || 'SK Classes',
  type: process.env.NEXT_PUBLIC_INSTITUTE_TYPE || 'Education',
  founderName: process.env.NEXT_PUBLIC_INSTITUTE_FOUNDER || 'Sahil Ibrahim Khan',
  designation: process.env.NEXT_PUBLIC_INSTITUTE_DESIGNATION || 'Professor',
  teacherShortName: 'Sahil Khan',
  tagline: 'Key of Success',
  address:
    process.env.NEXT_PUBLIC_INSTITUTE_ADDRESS ||
    'Patel Mohalla, Near Jama Masjid, Panvel, Navi Mumbai, 410206, India',
  phone: process.env.NEXT_PUBLIC_INSTITUTE_PHONE || '+91 98202 14679',
  mobile: '9820214679',
  email: process.env.NEXT_PUBLIC_INSTITUTE_EMAIL || 'skclassess1@gmail.com',
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '919820214679',
};

export function getWhatsAppEnquiryUrl(customText?: string): string {
  const defaultMsg =
    'Hi SK Classes, I would like to know more about your courses and classes. Could you please guide me?';
  const encoded = encodeURIComponent(customText || defaultMsg);
  return `https://wa.me/${INSTITUTE_CONFIG.whatsappNumber}?text=${encoded}`;
}

export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extra || {}),
  };
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('sk_token');
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

export async function apiFetch<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const headers = getAuthHeaders(options?.headers as Record<string, string>);

  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}
