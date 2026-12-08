import { PageLoading } from '@/components/shared/page-loading';

export default function VerifyEmailLoading() {
  return (
    <PageLoading variant="auth" authFields={1} label="Verifying email link…" />
  );
}
