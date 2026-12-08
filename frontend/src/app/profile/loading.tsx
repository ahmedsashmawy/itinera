import { PageLoading } from '@/components/shared/page-loading';

export default function ProfileLoading() {
  return (
    <PageLoading
      variant="profile"
      label="Loading account & currency preferences…"
    />
  );
}
