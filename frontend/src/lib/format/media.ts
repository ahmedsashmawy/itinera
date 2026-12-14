/**
 * Shared media URL normalizers (GEN-08).
 *
 * Stored media can carry the backend origin (`http://localhost:3000/uploads/...`
 * or a Render host) or be a relative `/uploads/...` path. All of them should
 * render from the same origin via the Next.js rewrite. Keeping the logic here
 * lets every feature agree on one definition of "a usable media URL".
 */

/** Base used only to parse relative URLs; it is never emitted. */
const MEDIA_URL_BASE = 'https://x.local';
const UPLOADS_PATH = '/uploads/';

function parseMediaUrl(raw: string | null | undefined): URL | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    return new URL(value, MEDIA_URL_BASE);
  } catch {
    return null;
  }
}

function uploadPath(url: URL): string | null {
  const at = url.pathname.indexOf(UPLOADS_PATH);
  return at >= 0 ? url.pathname.slice(at) : null;
}

/**
 * Canonical normalizer: rewrites any `/uploads/...` URL to its same-origin path
 * and keeps other absolute http(s) URLs (seed/CDN imagery) untouched.
 * Returns null for blank, relative non-upload, or non-http(s) values.
 */
export function normalizeMediaUrl(raw: string | null | undefined): string | null {
  const parsed = parseMediaUrl(raw);
  if (!parsed) return null;
  const uploads = uploadPath(parsed);
  if (uploads) return uploads;
  if (parsed.origin === MEDIA_URL_BASE) return `${parsed.pathname}${parsed.search}`;
  return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
}

/**
 * Upload-only normalizer: returns the `/uploads/...` path, or null for anything
 * else. Used where non-upload media must be excluded (blog post imagery).
 */
export function normalizeUploadPath(raw: string | null | undefined): string | null {
  const parsed = parseMediaUrl(raw);
  if (!parsed || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')) return null;
  const uploads = uploadPath(parsed);
  return uploads && uploads.length > UPLOADS_PATH.length ? uploads : null;
}

/**
 * Like {@link normalizeMediaUrl}, but falls back to the original string so a
 * `src` attribute is never left empty (activity galleries in the editor).
 */
export function normalizeMediaUrlWithFallback(src: string): string {
  return normalizeMediaUrl(src) ?? src;
}
