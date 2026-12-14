'use client';

import { useFormStatus } from 'react-dom';
import type { ReactNode } from 'react';

/**
 * Submit button that reacts the moment it is pressed: it disables itself and
 * shows a spinner while the server action runs. This gives instant feedback
 * and blocks a second click, without pretending the work is already done.
 */
export function SubmitButton({
  children,
  pendingLabel,
  className,
  disabled = false,
  ariaLabel,
}: {
  children: ReactNode;
  pendingLabel: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      className={className}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      aria-label={ariaLabel}
    >
      {pending ? (
        <>
          <span className="btn-spinner" aria-hidden="true" />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
