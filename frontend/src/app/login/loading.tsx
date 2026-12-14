import { PageLoading } from '@/components/shared/page-loading';

export default function LoginLoading() {
  return <PageLoading variant="auth" authFields={2} label="Preparing sign in…" />;
}
