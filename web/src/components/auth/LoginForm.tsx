'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { loginAction, type AuthState } from '@/lib/actions/auth';

const initialState: AuthState = {};

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="mt-6 space-y-5" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}

      {state.error ? (
        <div className="alert alert-error" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <p>{state.error}</p>
        </div>
      ) : null}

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
          autoFocus
          suppressHydrationWarning
        />
      </div>

      <div className="field">
        <div className="flex items-center justify-between">
          <label className="label" htmlFor="password">
            Password
          </label>
          <span className="text-[11px] text-warmgray/60">Case sensitive</span>
        </div>
        <div className="password-input">
          <input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            className="input !pr-11"
            required
            autoComplete="current-password"
            suppressHydrationWarning
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <label className="flex items-center gap-3 text-sm text-warmgray">
        <input type="checkbox" name="remember" value="1" className="checkbox" defaultChecked />
        <span>Keep me signed in on this device</span>
      </label>

      <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
        {pending ? 'Signing in…' : 'Log in'}
      </button>

      {next === '/admin' || next?.startsWith('/admin/') ? (
        <Link href="/login" className="block text-center text-sm text-coffee hover:underline">Customer login</Link>
      ) : (
      <p className="text-sm text-center text-warmgray">
        New here?{' '}
        <Link href={next ? `/register?next=${encodeURIComponent(next)}` : '/register'} className="text-coffee hover:underline">
          Create an account
        </Link>
      </p>
      )}
    </form>
  );
}
