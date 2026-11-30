import { describe, expect, it } from 'vitest';
import {
  formatSignUpErrorMessage,
  isUnconfirmedEmailError,
  parseEmailOtpType,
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
});
