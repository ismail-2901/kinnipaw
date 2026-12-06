'use client';

import React, {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  extractOtpDigits,
  formatOtpVerifyErrorMessage,
  formatPasswordResetErrorMessage,
  formatSignUpErrorMessage,
  isCompleteOtpCode,
  OTP_CODE_LENGTH,
  OTP_RESEND_COOLDOWN_SECONDS,
} from '@/lib/auth/callback';
import { GlassAlert, GlassButton } from '@/components/ui/liquid';
import { AlertTriangleIcon, CheckCircleIcon, KeyIcon } from '@/components/ui/icons';

export type OtpVerificationPurpose = 'signup' | 'recovery';

export interface OtpVerificationFormProps {
  email: string;
  purpose: OtpVerificationPurpose;
  initialCooldownSeconds?: number;
  onVerified: (hasSession: boolean) => void;
  onChangeEmail?: () => void;
}

export function OtpVerificationForm({
  email,
  purpose,
  initialCooldownSeconds = OTP_RESEND_COOLDOWN_SECONDS,
  onVerified,
  onChangeEmail,
}: OtpVerificationFormProps) {
  const cleanEmail = email.trim().toLowerCase();
  const [digits, setDigits] = useState<string[]>(() => Array(OTP_CODE_LENGTH).fill(''));
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(initialCooldownSeconds);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    inputRefs.current[0]?.focus();
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleDigitChange = (index: number, rawValue: string) => {
    const cleaned = extractOtpDigits(rawValue, OTP_CODE_LENGTH);

    // Handle multi-digit autofill (e.g. mobile OS one-time-code suggestion)
    if (cleaned.length > 1) {
      const next = Array(OTP_CODE_LENGTH).fill('');
      for (let i = 0; i < cleaned.length; i += 1) {
        next[i] = cleaned[i];
      }
      setDigits(next);
      setErrorMsg(null);
      const focusIdx = Math.min(cleaned.length, OTP_CODE_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    setErrorMsg(null);
    if (cleaned && index < OTP_CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_CODE_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = extractOtpDigits(e.clipboardData.getData('text'), OTP_CODE_LENGTH);
    if (!pasted) return;
    const next = Array(OTP_CODE_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setDigits(next);
    setErrorMsg(null);
    const focusIdx = Math.min(pasted.length, OTP_CODE_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = digits.join('');
    if (!isCompleteOtpCode(code)) {
      setErrorMsg(`Enter all ${OTP_CODE_LENGTH} digits from your email.`);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: code,
        type: purpose,
      });

      if (error) {
        setErrorMsg(formatOtpVerifyErrorMessage(error.message, error.status));
        return;
      }

      setVerified(true);
      const hasSession = Boolean(data?.session);
      redirectTimerRef.current = setTimeout(() => {
        onVerified(hasSession);
      }, 900);
    } catch {
      setErrorMsg('Unable to verify code right now. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resending) return;
    setResending(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const supabase = createClient();
      if (purpose === 'recovery') {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
        if (error) {
          setErrorMsg(formatPasswordResetErrorMessage(error.message, error.status));
          return;
        }
      } else {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: cleanEmail,
        });
        if (error) {
          setErrorMsg(formatSignUpErrorMessage(error.message, error.status));
          return;
        }
      }

      setDigits(Array(OTP_CODE_LENGTH).fill(''));
      setResendCooldown(OTP_RESEND_COOLDOWN_SECONDS);
      setInfoMsg(`A fresh ${OTP_CODE_LENGTH}-digit code was sent to ${cleanEmail}.`);
      inputRefs.current[0]?.focus();
    } catch {
      setErrorMsg('Unable to resend verification code right now. Please try again.');
    } finally {
      setResending(false);
    }
  };

  if (verified) {
    return (
      <GlassAlert tone="success" icon={<CheckCircleIcon size={16} />} className="mb-2">
        <p className="font-semibold">
          {purpose === 'recovery' ? 'Code verified!' : 'Email verified!'}
        </p>
        <p className="mt-1 text-sm">
          {purpose === 'recovery'
            ? 'Opening the password reset form...'
            : 'Your KINNIPAW account is now active. Redirecting...'}
        </p>
      </GlassAlert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="rounded-2xl liquid-glass-subtle px-4 py-3.5 text-center text-sm text-[#36453E]">
        We sent a <strong>{OTP_CODE_LENGTH}-digit verification code</strong> to{' '}
        <strong className="break-all text-[#17211D]">{cleanEmail}</strong>. Check your inbox and spam folder.
      </div>

      {errorMsg && (
        <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />}>
          {errorMsg}
        </GlassAlert>
      )}

      {infoMsg && (
        <GlassAlert tone="success" icon={<CheckCircleIcon size={16} />}>
          {infoMsg}
        </GlassAlert>
      )}

      <fieldset className="space-y-2">
        <legend className="block w-full text-center text-xs font-bold uppercase tracking-wider text-[#36453E]">
          Enter {OTP_CODE_LENGTH}-digit code
        </legend>
        <div className="grid grid-cols-6 gap-1.5 sm:gap-2.5">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={OTP_CODE_LENGTH}
              value={digit}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              aria-label={`Verification code digit ${index + 1} of ${OTP_CODE_LENGTH}`}
              className="h-12 w-full min-w-0 rounded-xl border border-[#245B45]/25 bg-white/90 text-center font-mono text-lg font-bold text-[#17211D] shadow-xs transition focus-visible:border-[#245B45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#245B45]/40"
            />
          ))}
        </div>
      </fieldset>

      <GlassButton
        type="submit"
        variant="primary"
        size="lg"
        disabled={loading || !isCompleteOtpCode(digits.join(''))}
        className="w-full"
      >
        <KeyIcon size={17} />
        <span>
          {loading
            ? 'Verifying...'
            : purpose === 'recovery'
              ? 'Verify Reset Code'
              : 'Verify Email'}
        </span>
      </GlassButton>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#4E5D55]">
        <button
          type="button"
          onClick={handleResend}
          disabled={resendCooldown > 0 || resending}
          className="font-bold text-[#245B45] underline underline-offset-4 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          {resending
            ? 'Sending new code...'
            : resendCooldown > 0
              ? `Resend code in ${resendCooldown}s`
              : 'Resend code'}
        </button>

        {onChangeEmail && (
          <button
            type="button"
            onClick={onChangeEmail}
            className="font-semibold text-[#36453E] underline underline-offset-4 cursor-pointer hover:text-[#17211D]"
          >
            Use a different email
          </button>
        )}
      </div>
    </form>
  );
}
