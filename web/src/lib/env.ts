/**
 * Central place for security-sensitive environment values.
 *
 * The app never falls back to a hard-coded secret in production: a missing or
 * short AUTH_SECRET fails loudly instead of silently letting anyone forge a
 * session cookie with a publicly known key.
 */

const DEV_FALLBACK_SECRET = 'angels-touch-development-secret-please-change-me';
const MIN_SECRET_LENGTH = 32;

let warnedAboutDevSecret = false;

export function authSecret(): Uint8Array {
  const secret = (process.env.AUTH_SECRET ?? '').trim();

  if (secret.length >= MIN_SECRET_LENGTH) {
    return new TextEncoder().encode(secret);
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      `AUTH_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters in production. ` +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"',
    );
  }

  if (!warnedAboutDevSecret) {
    warnedAboutDevSecret = true;
    console.warn(
      '[security] AUTH_SECRET is missing or too short — using the development-only fallback. ' +
        'Set a 32+ character AUTH_SECRET before deploying.',
    );
  }

  return new TextEncoder().encode(DEV_FALLBACK_SECRET);
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}
