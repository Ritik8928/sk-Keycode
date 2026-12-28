import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import localFont from 'next/font/local';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/components/ui/ThemeProvider';
import { PageTransition } from '@/components/ui/MotionPrimitives';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ChatWidget from '@/components/ChatWidget/ChatWidget';
import EnquiryButton from '@/components/EnquiryButton/EnquiryButton';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });
const serif = localFont({
  src: [
    {
      path: './fonts/playfair-display/playfair-display-latin-500-normal.woff2',
      weight: '500',
      style: 'normal',
    },
    {
      path: './fonts/playfair-display/playfair-display-latin-600-normal.woff2',
      weight: '600',
      style: 'normal',
    },
    {
      path: './fonts/playfair-display/playfair-display-latin-700-normal.woff2',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--font-serif',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'SK KeyCode | SK Classes — Key of Success',
  description:
    'Complete coding education platform by SK Classes featuring 50+ notes, Monaco code editor, DSA practice, AI Mentor, WhatsApp enquiry, and instant admission PDF.',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/logo.svg', type: 'image/svg+xml' },
    ],
    shortcut: '/logo.svg',
    apple: '/logo.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`light ${inter.variable} ${jakarta.variable} ${mono.variable} ${serif.variable}`}>
      <body>
        <ThemeProvider>
          <Navbar />
          <main style={{ minHeight: 'calc(100vh - 200px)' }}>
            <PageTransition>{children}</PageTransition>
          </main>
          <Footer />
          <EnquiryButton />
          <ChatWidget />
          <Toaster
            position="top-center"
            richColors
            closeButton
            duration={4200}
            expand={false}
            visibleToasts={3}
            offset={86}
            mobileOffset={{ top: 76, left: 12, right: 12 }}
            toastOptions={{
              style: {
                borderRadius: '12px',
                fontSize: '0.88rem',
                fontWeight: 500,
                boxShadow: '0 14px 36px rgba(15, 23, 42, 0.22)',
              },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
