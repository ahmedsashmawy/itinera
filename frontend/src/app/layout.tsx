import type { Metadata, Viewport } from 'next';
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { AuthProvider } from '@/lib/auth/auth-context';
import { THEME_INIT_SCRIPT, ThemeProvider } from '@/lib/theme/theme-context';
import { QueryProvider } from '@/components/shared/query-provider';
import { MotionProvider } from '@/components/shared/motion-provider';
import { AppShell } from '@/components/shared/app-shell';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: 'variable',
  style: ['normal'],
  axes: ['opsz', 'SOFT'],
  variable: '--font-fraunces',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  preload: false,
  variable: '--font-jetbrains',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fffefa' },
    { media: '(prefers-color-scheme: dark)', color: '#1c1a17' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001'),
  title: {
    default: 'Meridian — Travel Planning & Booking Platform',
    template: '%s · Meridian',
  },
  description:
    'Search flights and boutique stays, coordinate multi-city itineraries with live FX budgeting, and share field notes across destinations.',
  openGraph: {
    type: 'website',
    siteName: 'Meridian',
    title: 'Meridian — Travel Planning & Booking Platform',
    description:
      'Search flights and boutique stays, coordinate multi-city itineraries with live FX budgeting, and share field notes across destinations.',
  },
  twitter: {
    card: 'summary',
    title: 'Meridian — Travel Planning & Booking Platform',
    description:
      'Search flights and boutique stays, coordinate multi-city itineraries with live FX budgeting, and share field notes across destinations.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <NuqsAdapter>
          <QueryProvider>
            <ThemeProvider>
              <MotionProvider>
                <AuthProvider>
                  <AppShell>{children}</AppShell>
                </AuthProvider>
              </MotionProvider>
            </ThemeProvider>
          </QueryProvider>
        </NuqsAdapter>
      </body>
    </html>
  );
}
