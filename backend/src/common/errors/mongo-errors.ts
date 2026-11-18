/** Shared helpers for recognizing MongoDB duplicate-key errors across modules. */
export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export function extractDuplicateFields(error: unknown): string[] {
  if (typeof error !== 'object' || error === null || !('keyPattern' in error)) {
    return [];
  }
  const pattern = (error as { keyPattern?: unknown }).keyPattern;
  if (typeof pattern !== 'object' || pattern === null) return [];
  return Object.keys(pattern);
}
