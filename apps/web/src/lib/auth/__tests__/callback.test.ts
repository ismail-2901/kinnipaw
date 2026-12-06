import { describe, expect, it } from 'vitest';
import {
  extractOtpDigits,
  formatOtpVerifyErrorMessage,
  formatPasswordResetErrorMessage,
  formatSignUpErrorMessage,
  isCompleteOtpCode,
  isUnconfirmedEmailError,
  parseEmailOtpType,
  resolveAuthRedirectPath,
  sanitizeRedirectPath,
} from '../callback';

describe('auth callback and registration helpers', () => {
  it('allows safe internal redirect paths and blocks open redirects', () => {
    expect(sanitizeRedirectPath('/animals')).toBe('/animals');
    expect(sanitizeRedirectPath('/adoption/apply/123?step=2')).toBe('/adoption/apply/123?step=2');
    expect(sanitizeRedirectPath(null)).toBe('/animals');
    expect(sanitizeRedirectPath('')).toBe('/animals');
    expect(sanitizeRedirectPath('//evil.com')).toBe('/animals');
    expect(sanitizeRedirectPath('/\\evil.com')).toBe('/animals');
    expect(sanitizeRedirectPath('https://evil.com/phish')).toBe('/animals');
    expect(sanitizeRedirectPath('javascript:alert(1)')).toBe('/animals');
    expect(sanitizeRedirectPath('/animals\r\nLocation: https://evil.com')).toBe('/animals');
  });

  it('validates allowed email OTP verification types', () => {
    expect(parseEmailOtpType('signup')).toBe('signup');
    expect(parseEmailOtpType('EMAIL')).toBe('email');
    expect(parseEmailOtpType('recovery')).toBe('recovery');
    expect(parseEmailOtpType('sms')).toBeNull();
    expect(parseEmailOtpType(undefined)).toBeNull();
  });

  it('detects unconfirmed email login errors accurately', () => {
    expect(isUnconfirmedEmailError('Email not confirmed')).toBe(true);
    expect(isUnconfirmedEmailError('Invalid login credentials')).toBe(false);
    expect(isUnconfirmedEmailError(null)).toBe(false);
  });

  it('maps Supabase auth SMTP and rate-limit errors cleanly', () => {
    expect(formatSignUpErrorMessage('email rate limit exceeded', 429)).toContain(
      'rate limit'
    );
    expect(formatSignUpErrorMessage('Error sending confirmation email', 500)).toContain(
      'Custom SMTP'
    );
    expect(formatSignUpErrorMessage('Email address user@example.com is not authorized')).toContain(
      'Custom SMTP'
    );
    expect(formatSignUpErrorMessage('User already registered')).toContain(
      'already exists'
    );
  });

  it('defaults password recovery redirects to /reset-password when next is missing', () => {
    expect(resolveAuthRedirectPath(null, 'recovery')).toBe('/reset-password');
    expect(resolveAuthRedirectPath('/reset-password', 'recovery')).toBe('/reset-password');
    expect(resolveAuthRedirectPath('https://evil.com', 'recovery')).toBe('/reset-password');
    expect(resolveAuthRedirectPath(null, 'signup')).toBe('/animals');
    expect(resolveAuthRedirectPath('/profile', 'signup')).toBe('/profile');
  });

  it('formats password reset rate-limit and SMTP errors clearly', () => {
    expect(formatPasswordResetErrorMessage('For security purposes, you can only request this after 52 seconds.')).toContain(
      'wait a minute'
    );
    expect(formatPasswordResetErrorMessage('Error sending recovery email', 500)).toContain(
      'email server'
    );
  });

  it('extracts numeric OTP digits and validates 6-digit completion', () => {
    expect(extractOtpDigits('12 34-56')).toBe('123456');
    expect(extractOtpDigits('abc987654321')).toBe('987654');
    expect(extractOtpDigits('')).toBe('');
    expect(isCompleteOtpCode('123456')).toBe(true);
    expect(isCompleteOtpCode(' 123456 ')).toBe(true);
    expect(isCompleteOtpCode('12345')).toBe(false);
    expect(isCompleteOtpCode('12345a')).toBe(false);
    expect(isCompleteOtpCode(null)).toBe(false);
  });

  it('maps Supabase OTP verification errors to actionable user copy', () => {
    expect(formatOtpVerifyErrorMessage('Token has expired or is invalid', 403)).toContain(
      'Invalid or expired 6-digit code'
    );
    expect(formatOtpVerifyErrorMessage('Too many requests', 429)).toContain(
      'Too many verification attempts'
    );
    expect(formatOtpVerifyErrorMessage(null)).toContain('Verification failed');
  });
});
