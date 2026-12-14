export type UserRole = 'user' | 'moderator' | 'admin';
export type ProviderType = 'airline' | 'hotel';
export type UserStatus = 'active' | 'suspended' | 'deactivated';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  providerType: ProviderType | null;
  providerId: string | null;
  status: UserStatus;
  phone: string | null;
  preferredCurrency: string;
  mustChangePassword: boolean;
  emailVerifiedAt: string | null;
  createdAt: string;
}

export interface ApiErrorDetail {
  field?: string;
  issue?: string;
  [key: string]: unknown;
}

export interface ApiErrorEnvelope {
  statusCode: number;
  error: string;
  message: string;
  details: ApiErrorDetail[];
  timestamp?: string;
  path?: string;
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(envelope: Partial<ApiErrorEnvelope> & { message: string; statusCode?: number }) {
    super(envelope.message);
    this.name = 'ApiRequestError';
    this.status = envelope.statusCode ?? 500;
    this.code = envelope.error ?? 'INTERNAL';
    this.details = Array.isArray(envelope.details) ? envelope.details : [];
  }
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PagedResponse<T> {
  data: T[];
  meta: PageMeta;
}

export interface CountryRow {
  _id: string;
  name: string;
  currency: string;
}

export interface CityRow {
  _id: string;
  name: string;
  countryCode: string;
}

export interface CurrencyRow {
  code: string;
  exponent: number;
}

export interface AirportRow {
  _id: string;
  name: string;
  cityId: string;
  countryCode: string;
  timeZone: string;
}
