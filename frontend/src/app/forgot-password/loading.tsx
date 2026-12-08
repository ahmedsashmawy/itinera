import { PageLoading } from '@/components/shared/page-loading';

export default function ForgotPasswordLoading() {
  return (
    <PageLoading
      variant="auth"
      authFields={1}
      label="Preparing password recovery…"
    />
  );
}
