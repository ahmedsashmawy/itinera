import type { PageMeta } from '@/lib/api/types';

/** ACC-14 row (backend `AccountView` uses `_id`). */
export interface AccountView {
  _id: string;
  name: string;
  email: string;
  role: 'user' | 'moderator' | 'admin';
  status: 'active' | 'suspended' | 'deactivated';
  providerType?: 'airline' | 'hotel';
  providerId?: string;
  createdAt: string;
}

/** ACC-13/ACC-15 provider row. NOTE: this list uses `id`, not `_id`. */
export interface ProviderListItem {
  id: string;
  type: 'airline' | 'hotel';
  name: string;
  code?: string;
  cityId?: string;
  countryCode?: string;
  isActive: boolean;
}

export interface PagedRows<T> {
  data: T[];
  meta: PageMeta;
}
