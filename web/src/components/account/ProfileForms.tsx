'use client';

import { useActionState, useState } from 'react';
import { CheckCircle2, Eye, EyeOff } from 'lucide-react';
import {
  changePasswordAction,
  updateProfileAction,
  type FormState,
} from '@/lib/actions/account';

const initialState: FormState = {};

function Alert({ state }: { state: FormState }) {
  if (!state.success && !state.error) return null;
  return (
    <div className={`alert ${state.success ? 'alert-success' : 'alert-error'}`} role="status">
      {state.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : null}
      <p>{state.success ?? state.error}</p>
    </div>
  );
}

function PasswordInput({
  id,
  name,
  label,
  autoComplete,
  error,
}: {
  id: string;
  name: string;
  label: string;
  autoComplete: string;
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

export function ProfileForms({
  fullName,
  email,
  phone,
}: {
  fullName: string;
  email: string;
  phone: string;
}) {
  const [profileState, profileAction, profilePending] = useActionState(updateProfileAction, initialState);
  const [passwordState, passwordAction, passwordPending] = useActionState(changePasswordAction, initialState);

  const profileErrors = profileState.fieldErrors ?? {};
  const passwordErrors = passwordState.fieldErrors ?? {};

  return (
    <div className="grid md:grid-cols-2 gap-6 mt-6">
      <form action={profileAction} className="card p-7 space-y-5" noValidate>
        <h3 className="font-display text-lg">Your details</h3>
        <Alert state={profileState} />

        <div className="field">
          <label className="label" htmlFor="full_name">
            Full name
          </label>
          <input
            id="full_name"
            name="full_name"
            className="input"
            required
            defaultValue={fullName}
            aria-invalid={profileErrors.full_name ? 'true' : 'false'}
          />
          {profileErrors.full_name ? <p className="error">{profileErrors.full_name}</p> : null}
        </div>

        <div className="field">
          <label className="label" htmlFor="email-ro">
            Email address
          </label>
          <input id="email-ro" className="input" value={email} disabled />
          <p className="hint">Email is your sign-in name and cannot be changed here.</p>
        </div>

        <div className="field">
          <label className="label" htmlFor="phone">
            Mobile number
          </label>
          <input
            id="phone"
            name="phone"
            className="input"
            defaultValue={phone}
            placeholder="+63 917 000 0000"
            aria-invalid={profileErrors.phone ? 'true' : 'false'}
          />
          {profileErrors.phone ? <p className="error">{profileErrors.phone}</p> : null}
        </div>

        <button type="submit" className="btn btn-primary btn-block btn-sm" disabled={profilePending}>
          {profilePending ? 'Saving…' : 'Save details'}
        </button>
      </form>

      <form action={passwordAction} className="card p-7 space-y-5" noValidate>
        <h3 className="font-display text-lg">Change password</h3>
        <Alert state={passwordState} />

        <PasswordInput
          id="current_password"
          name="current_password"
          label="Current password"
          autoComplete="current-password"
          error={passwordErrors.current_password}
        />

        <PasswordInput
          id="new_password"
          name="new_password"
          label="New password"
          autoComplete="new-password"
          error={passwordErrors.new_password}
        />
        <p className="hint -mt-2">At least 8 characters.</p>

        <PasswordInput
          id="password_confirm"
          name="password_confirm"
          label="Confirm new password"
          autoComplete="new-password"
          error={passwordErrors.password_confirm}
        />

        <button type="submit" className="btn btn-outline btn-block btn-sm" disabled={passwordPending}>
          {passwordPending ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </div>
  );
}
