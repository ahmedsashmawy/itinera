import type { UserRole, ProviderType } from '../api/types';

/**
 * ACC-10: Strict relative path sanitizer for `?next=` login returns.
 * Rejects protocol-relative (`//`), scheme URLs (`https:`, `javascript:`),
 * backslashes, and control characters so open redirects are impossible.
 */
export function sanitizeNextPath(
  next: string | null | undefined,
  fallback = '/',
): string {
  if (!next || typeof next !== 'string') return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (/[\r\n\0\\]/.test(trimmed)) return fallback;

  try {
    const parsed = new URL(trimmed, 'https://meridian.local');
    if (parsed.origin !== 'https://meridian.local') return fallback;
    if (parsed.pathname.startsWith('//') || parsed.pathname.startsWith('/\\')) return fallback;
    const decodedPath = decodeURIComponent(parsed.pathname);
    if (decodedPath.startsWith('//') || decodedPath.startsWith('/\\')) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function roleHomePath(
  role: UserRole,
  providerType?: ProviderType | null,
): string {
  if (role === 'admin') return '/admin';
  if (role === 'moderator') {
    if (providerType === 'airline') return '/moderator/airline';
    if (providerType === 'hotel') return '/moderator/hotel';
  }
  return '/';
}
