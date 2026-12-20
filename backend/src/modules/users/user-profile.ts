import { Types } from 'mongoose';
import { ProviderType, User, UserRole, UserStatus } from '../../database/schemas/user.schema';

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

export const USER_PROFILE_EXAMPLE: UserProfile = {
  id: '6751f2a6b3c4d5e6f7a8b9c0',
  name: 'Nour Hassan',
  email: 'nour@example.com',
  role: 'user',
  providerType: null,
  providerId: null,
  status: 'active',
  phone: null,
  preferredCurrency: 'USD',
  mustChangePassword: false,
  emailVerifiedAt: '2026-11-18T09:00:00.000Z',
  createdAt: '2026-11-18T09:00:00.000Z',
};

/** The one wire shape for the current user; login, /auth/me and users/me share it. */
export function toUserProfile(user: User & { _id: Types.ObjectId | string }): UserProfile {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    providerType: user.providerType ?? null,
    providerId: user.providerId ? String(user.providerId) : null,
    status: user.status,
    phone: user.phone ?? null,
    preferredCurrency: user.preferredCurrency,
    mustChangePassword: user.mustChangePassword,
    emailVerifiedAt: user.emailVerifiedAt ? new Date(user.emailVerifiedAt).toISOString() : null,
    createdAt: safeIso(user.createdAt),
  };
}

/** A malformed legacy row must never turn a profile read into an unhandled 500. */
function safeIso(value: unknown): string {
  const date = value instanceof Date ? value : new Date(value as string);
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

/** ACC-12 / ACC-16: public display name shown for deactivated accounts. */
export const DELETED_USER = 'Deleted user';

/**
 * ACC-12 / ACC-16: deactivated authors appear as "Deleted user" on comments
 * and reviews, while suspended accounts keep their display name.
 */
export function displayUserName(user: Pick<User, 'name' | 'status'>): string {
  return user.status === 'deactivated' ? DELETED_USER : user.name;
}
