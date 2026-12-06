export const ALLOWED_EMAIL_OTP_TYPES = [
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
] as const;

export type AllowedEmailOtpType = (typeof ALLOWED_EMAIL_OTP_TYPES)[number];

/**
 * Sanitizes a post-authentication redirect path to prevent open redirects.
 */
export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback = '/animals'
): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('://') ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

export function parseEmailOtpType(
  value: string | null | undefined
): AllowedEmailOtpType | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  return (ALLOWED_EMAIL_OTP_TYPES as readonly string[]).includes(normalized)
    ? (normalized as AllowedEmailOtpType)
    : null;
}

export function isUnconfirmedEmailError(message?: string | null): boolean {
  if (!message) return false;
  return /email\s*not\s*confirmed/i.test(message);
}

export function formatSignUpErrorMessage(
  message?: string | null,
  status?: number
): string {
  const msg = (message || '').trim();
  const lower = msg.toLowerCase();

  if (
    status === 429 ||
    lower.includes('rate limit') ||
    lower.includes('too many requests')
  ) {
    return 'Email sending rate limit reached on the auth mail server. Please wait a bit or configure custom SMTP in Supabase.';
  }

  if (
    lower.includes('not authorized') ||
    lower.includes('error sending confirmation email') ||
    lower.includes('smtp')
  ) {
    return 'Auth email server could not send the verification mail to this address yet. Custom SMTP with a verified sender domain is required in Supabase Auth.';
  }

  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'An account with this email already exists. Try signing in or resending the verification link.';
  }

  if (msg) return msg;
  return 'Registration could not be completed. Please try again.';
}

/**
 * Resolves the post-callback destination path, defaulting password recovery flows
 * to `/reset-password` when `next` is omitted.
 */
export function resolveAuthRedirectPath(
  nextPath: string | null | undefined,
  otpType: AllowedEmailOtpType | null
): string {
  const defaultPath = otpType === 'recovery' ? '/reset-password' : '/animals';
  return sanitizeRedirectPath(nextPath, defaultPath);
}

/**
 * Maps Supabase password recovery request errors to clear user-facing guidance.
 */
export function formatPasswordResetErrorMessage(
  message?: string | null,
  status?: number
): string {
  const msg = (message || '').trim();
  const lower = msg.toLowerCase();

  if (
    status === 429 ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('for security purposes')
  ) {
    return 'Too many reset requests. Please wait a minute before requesting another password reset email.';
  }

  if (lower.includes('smtp') || lower.includes('error sending recovery email')) {
    return 'Auth email server could not send the password reset email right now. Please try again shortly.';
  }

  if (msg) return msg;
  return 'Unable to send password reset email. Please try again.';
}

export const OTP_CODE_LENGTH = 6;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

/**
 * Extracts only numeric digits from an OTP input or pasted string, capped at `length`.
 */
export function extractOtpDigits(
  raw: string | null | undefined,
  length = OTP_CODE_LENGTH
): string {
  if (!raw) return '';
  return raw.replace(/\D/g, '').slice(0, length);
}

/**
 * Returns true when the provided string contains an exact `length`-digit numeric OTP code.
 */
export function isCompleteOtpCode(
  code: string | null | undefined,
  length = OTP_CODE_LENGTH
): boolean {
  if (!code) return false;
  return new RegExp(`^\\d{${length}}$`).test(code.trim());
}

/**
 * Maps Supabase OTP verification errors to clear, actionable messages.
 */
export function formatOtpVerifyErrorMessage(
  message?: string | null,
  status?: number
): string {
  const msg = (message || '').trim();
  const lower = msg.toLowerCase();

  if (
    status === 429 ||
    lower.includes('rate limit') ||
    lower.includes('too many')
  ) {
    return 'Too many verification attempts. Please wait a minute before trying again.';
  }

  if (
    lower.includes('expired') ||
    lower.includes('invalid') ||
    lower.includes('otp') ||
    lower.includes('token')
  ) {
    return 'Invalid or expired 6-digit code. Check your latest email or request a new code.';
  }

  if (msg) return msg;
  return 'Verification failed. Please double-check the 6-digit code and try again.';
}
