// Client-side validation for the auth forms. Supabase validates server-side
// too — this exists so a typo is caught before a round trip, and so the
// error lands on the field that caused it rather than as a generic failure.

// Deliberately not RFC 5322: that grammar accepts addresses no mail provider
// would issue, and the goal here is catching typos. Requires a local part, a
// domain, and a TLD of at least two letters, with no spaces or double dots.
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[A-Za-z]{2,}$/;

export const MIN_PASSWORD_LENGTH = 6;

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length === 0 || trimmed.length > 254) return false;
  if (trimmed.includes('..')) return false;
  return EMAIL_RE.test(trimmed);
}

/** Field-level message, or null when the value is acceptable. */
export function emailError(email: string): string | null {
  if (email.trim().length === 0) return null; // don't scold an untouched field
  return isValidEmail(email) ? null : 'Enter a valid email address, like you@example.com.';
}

export function passwordError(password: string): string | null {
  if (password.length === 0) return null;
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

export function confirmPasswordError(password: string, confirm: string): string | null {
  if (confirm.length === 0) return null;
  return password === confirm ? null : "Those passwords don't match.";
}
