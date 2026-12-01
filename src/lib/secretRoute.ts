import { timingSafeEqual } from 'node:crypto';

/**
 * Validates a candidate URL slug against the configured secret slug using
 * constant-time comparison to avoid timing side channels.
 */
export function isValidSecretSlug(
  candidate: string | undefined | null,
  expected: string | undefined | null
): boolean {
  if (!candidate || !expected) {
    return false;
  }

  const candidateBytes = Buffer.from(candidate, 'utf8');
  const expectedBytes = Buffer.from(expected, 'utf8');

  if (candidateBytes.length !== expectedBytes.length) {
    return false;
  }

  return timingSafeEqual(candidateBytes, expectedBytes);
}

/**
 * Reads the server-side secret route token from the environment.
 */
export function getConfiguredSecretSlug(): string | undefined {
  const raw = process.env.SURPRISE_SECRET_SLUG?.trim();
  return raw && raw.length > 0 ? raw : undefined;
}
