import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Onest, Schibsted_Grotesk } from 'next/font/google';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import { AuthProvider } from '@/lib/auth/auth-context';
import { THEME_INIT_SCRIPT, ThemeProvider } from '@/lib/theme/theme-context';
import { QueryProvider } from '@/components/shared/query-provider';
import { MotionProvider } from '@/components/shared/motion-provider';
import { AppShell } from '@/components/shared/app-shell';
import './globals.css';

/** Display: headings, prices, the voice of the brand. */
const schibsted = Schibsted_Grotesk({
  subsets: ['latin'],
  weight: 'variable',
  variable: '--font-schibsted',
  display: 'swap',
});

/** UI and reading text. */
const onest = Onest({
  subsets: ['latin'],
  weight: 'variable',
  variable: '--font-onest',
  display: 'swap',
});

/** Codes only: IATA, booking references, flight numbers, times, money. */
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
    { media: '(prefers-color-scheme: light)', color: '#f8fafc' },
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001'),
  title: {
    default: 'Itinera — Flights, stays and trip planning in one place',
    template: '%s · Itinera',
  },
  description:
    'Book flights and hotels, build day-by-day itineraries with live currency budgets, and share travel stories, all in one trip workspace.',
  openGraph: {
    type: 'website',
    siteName: 'Itinera',
    title: 'Itinera — Flights, stays and trip planning in one place',
    description:
      'Book flights and hotels, build day-by-day itineraries with live currency budgets, and share travel stories, all in one trip workspace.',
  },
  twitter: {
    card: 'summary',
    title: 'Itinera — Flights, stays and trip planning in one place',
    description:
      'Book flights and hotels, build day-by-day itineraries with live currency budgets, and share travel stories, all in one trip workspace.',
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // F2: resolve the session once on the server so the shell never paints a
  // guest skeleton while a guest cookie is being re-checked in the browser.
  // A backend outage leaves `initialUser` undefined so the client retries.
  const session = await serverApiFetch<UserProfile>('/api/auth/me');
  const initialUser =
    session.status === 503 ? undefined : session.ok ? session.data : null;

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${schibsted.variable} ${onest.variable} ${jetbrainsMono.variable}`}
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
                <AuthProvider initialUser={initialUser}>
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
