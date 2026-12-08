import { PageLoading } from '@/components/shared/page-loading';

export default function RegisterLoading() {
  return (
    <PageLoading variant="auth" authFields={3} label="Preparing registration…" />
  );
}
