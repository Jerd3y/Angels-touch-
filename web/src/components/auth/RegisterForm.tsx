'use client';

import { useActionState, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { registerAction, type AuthState } from '@/lib/actions/auth';

const initialState: AuthState = {};
const REDIRECT_MS = 1400;

function PasswordInput({
  id,
  name,
  label,
  autoComplete = 'new-password',
  error,
}: {
  id: string;
  name: string;
  label: string;
  autoComplete?: string;
  error?: string;
}) {
  const [show, setShow] = useState(false);

  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="password-input">
        <input
          id={id}
          name={name}
          type={show ? 'text' : 'password'}
          className="input !pr-11"
          required
          minLength={8}
          autoComplete={autoComplete}
          aria-invalid={error ? 'true' : 'false'}
          suppressHydrationWarning
        />
        <button
          type="button"
          onClick={() => setShow((value) => !value)}
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState(registerAction, initialState);
  const errors = state.fieldErrors ?? {};
  const success = Boolean(state.success);
  const router = useRouter();
  // React resets an uncontrolled form after a server action. These three
  // fields stay controlled so a failed submit keeps what the user typed.
  const [details, setDetails] = useState({ full_name: '', email: '', phone: '', agree: false });
  const bind = (key: 'full_name' | 'email' | 'phone') => ({
    value: details[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      setDetails((current) => ({ ...current, [key]: event.target.value })),
  });

  useEffect(() => {
    if (!success) return;
    const go = window.setTimeout(() => router.push(state.redirectTo || '/account/profile'), REDIRECT_MS);
    return () => window.clearTimeout(go);
  }, [success, state.redirectTo, router]);

  return (
    <div className="auth-form-shell">
      <form
        action={formAction}
        className={`mt-7 space-y-5 ${success ? 'auth-form-leaving' : ''}`}
        aria-hidden={success || undefined}
        noValidate
      >
        {next ? <input type="hidden" name="next" value={next} /> : null}

        {state.error ? (
          <p className="error" role="alert">
            {state.error}
          </p>
        ) : null}

        <div className="field">
          <label className="label" htmlFor="full_name">
            Full name
          </label>
          <input
            id="full_name"
            name="full_name"
            className="input"
            required
            autoComplete="name"
            aria-invalid={errors.full_name ? 'true' : 'false'}
            suppressHydrationWarning
            {...bind('full_name')}
          />
          {errors.full_name ? <p className="error">{errors.full_name}</p> : null}
        </div>

        <div className="field">
          <label className="label" htmlFor="email">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="input"
            required
            autoComplete="email"
            aria-invalid={errors.email ? 'true' : 'false'}
            suppressHydrationWarning
            {...bind('email')}
          />
          {errors.email ? <p className="error">{errors.email}</p> : null}
        </div>

        <div className="field">
          <label className="label" htmlFor="phone">
            Mobile number
          </label>
          <input
            id="phone"
            name="phone"
            className="input"
            required
            autoComplete="tel"
            placeholder="+63 917 000 0000"
            aria-invalid={errors.phone ? 'true' : 'false'}
            suppressHydrationWarning
            {...bind('phone')}
          />
          <p className="hint">Used only for delivery updates.</p>
          {errors.phone ? <p className="error">{errors.phone}</p> : null}
        </div>

        <div className="field-row">
          <PasswordInput id="password" name="password" label="Password" error={errors.password} />
          <PasswordInput
            id="password_confirm"
            name="password_confirm"
            label="Confirm password"
            error={errors.password_confirm}
          />
        </div>

        <label className="flex items-start gap-3 text-sm text-warmgray">
          <input
            type="checkbox"
            name="agree"
            className="checkbox mt-0.5"
            checked={details.agree}
            onChange={(event) => setDetails((current) => ({ ...current, agree: event.target.checked }))}
          />
          <span>I agree to the terms of service and privacy policy of Angel&rsquo;s Touch.</span>
        </label>
        {errors.agree ? <p className="error">{errors.agree}</p> : null}

        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={pending || success}
          aria-busy={pending || undefined}
        >
          {pending ? (
            <>
              <span className="btn-spinner" aria-hidden="true" />
              Creating account…
            </>
          ) : (
            'Create account'
          )}
        </button>

        <p className="text-sm text-center text-warmgray">
          Already have an account?{' '}
          <Link href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'} className="text-coffee hover:underline">
            Log in
          </Link>
        </p>
      </form>

      {success ? (
        <div className="auth-success" role="status" aria-live="polite">
          <svg viewBox="0 0 52 52" className="success-check" fill="none" aria-hidden="true">
            <circle cx="26" cy="26" r="24" stroke="currentColor" strokeWidth="2" />
            <path
              d="M15 27l7 7 15-15"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <p className="font-display text-xl text-navy">Account created</p>
          <p className="text-sm text-warmgray">Taking you to your account…</p>
        </div>
      ) : null}
    </div>
  );
}
