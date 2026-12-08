import { PageLoading } from '@/components/shared/page-loading';

export default function ResetPasswordLoading() {
  return (
    <PageLoading
      variant="auth"
      authFields={2}
      label="Preparing password reset…"
    />
  );
}
