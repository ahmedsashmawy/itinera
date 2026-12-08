import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircleIcon, WarningCircleIcon } from '@phosphor-icons/react/dist/ssr';
import { serverApiFetch } from '@/lib/api/server';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { VerifyEmailActions } from '@/features/auth/verify-email-actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Verify email',
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  const result = token
    ? await serverApiFetch<{ verified: boolean }>(
        `/api/auth/verify-email?token=${encodeURIComponent(token)}`,
      )
    : null;

  const verified = Boolean(result?.ok && result.data?.verified);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-7xl items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <Card className="w-full max-w-md animate-meridian-in">
        <CardHeader>
          <h1 className="font-display flex items-center gap-2 text-2xl font-semibold leading-tight tracking-tight">
            {verified ? (
              <CheckCircleIcon aria-hidden="true" weight="duotone" className="size-6 text-status-confirmed" />
            ) : (
              <WarningCircleIcon aria-hidden="true" weight="duotone" className="size-6 text-status-pending" />
            )}
            <span>{verified ? 'Email address verified' : 'Verification link needed'}</span>
          </h1>
          <CardDescription>
            {verified
              ? 'Your account is confirmed and ready to reserve flights and hotel stays.'
              : result?.error?.message ??
                'This verification token is missing, invalid, or already consumed.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <VerifyEmailActions verified={verified} />
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href={verified ? '/flights' : '/profile'}>
                {verified ? 'Browse flights' : 'Open profile'}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
