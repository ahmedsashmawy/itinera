import { PageLoading } from '@/components/shared/page-loading';

export default function ChangePasswordLoading() {
  return (
    <PageLoading
      variant="auth"
      authFields={3}
      label="Checking account security…"
    />
  );
}
