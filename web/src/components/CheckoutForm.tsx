'use client';

import { useActionState, useState } from 'react';
import { Check, Info, Loader2, MapPin } from 'lucide-react';
import { placeOrderAction, type CheckoutState } from '@/lib/actions/checkout';
import type { GcashDetails } from '@/lib/payments';

type Method = 'cod' | 'gcash' | 'online';
type LocateState = 'idle' | 'locating' | 'filled' | 'denied' | 'error' | 'unsupported';

const QUICK_NOTES = ['Call upon arrival', 'Leave at the gate', 'This is a gift', 'Please handle with care'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+\-\s()]{7,20}$/;

const PAYMENT_COPY: Record<Method, { title: string; note: string }> = {
  online: {
    title: 'What happens next',
    note: 'You go to a secure PayMongo page and pay with GCash, Maya, a card or QR Ph. The studio packs your order as soon as the payment is confirmed.',
  },
  gcash: {
    title: 'What happens next',
    note: 'The next screen shows our GCash number and your reference. Send the total, then upload the receipt. We check it before packing.',
  },
  cod: {
    title: 'What happens next',
    note: 'No payment is taken online. We call to confirm, then the rider collects the exact amount in cash at your door.',
  },
};

function FieldTick({ show }: { show: boolean }) {
  if (!show) return null;
  return <Check className="field-ok h-3.5 w-3.5" aria-label="Looks good" />;
}

export function CheckoutForm({
  defaults,
  gcash,
  online,
}: {
  defaults: { fullName: string; email: string; phone: string };
  gcash: GcashDetails;
  online: boolean;
}) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(placeOrderAction, {});
  const available: Method[] = [...(online ? (['online'] as Method[]) : []), ...(gcash.configured ? (['gcash'] as Method[]) : []), 'cod'];
  const [method, setMethod] = useState<Method>(available[0] ?? 'cod');
  const [details, setDetails] = useState({ full_name: defaults.fullName, email: defaults.email, phone: defaults.phone });
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [locate, setLocate] = useState<LocateState>('idle');

  const errorFor = (field: string) => state.fieldErrors?.[field];

  const nameOk = details.full_name.trim().length >= 2;
  const emailOk = EMAIL_RE.test(details.email.trim());
  const phoneOk = PHONE_RE.test(details.phone.trim());
  const addressOk = address.trim().length >= 10;

  function setField(key: 'full_name' | 'email' | 'phone', value: string) {
    setDetails((current) => ({ ...current, [key]: value }));
  }

  function toggleSuggestion(text: string) {
    setNotes((current) => {
      if (current.includes(text)) {
        return current
          .replace(text, '')
          .replace(/\s{2,}/g, ' ')
          .replace(/^[.,\s]+|[.,\s]+$/g, '');
      }
      const base = current.trim();
      if (!base) return text;
      const joiner = /[.!?]$/.test(base) ? ' ' : '. ';
      return `${base}${joiner}${text}`.slice(0, 500);
    });
  }

  function useMyLocation() {
    if (!('geolocation' in navigator)) {
      setLocate('unsupported');
      return;
    }
    setLocate('locating');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 8000);
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1&accept-language=en`,
            { headers: { Accept: 'application/json' }, signal: controller.signal },
          );
          window.clearTimeout(timer);
          if (!response.ok) throw new Error('lookup failed');
          const data = (await response.json()) as {
            display_name?: string;
            name?: string;
            address?: Record<string, string | undefined>;
          };
          const part = data.address ?? {};
          const street = [part.house_number, part.road].filter(Boolean).join(' ') || data.name || '';
          const parts = [
            street,
            part.neighbourhood || part.quarter || part.suburb,
            part.barangay || part.village || part.hamlet,
            part.city || part.town || part.municipality,
            part.state || part.region,
            part.postcode,
          ]
            .filter((value): value is string => Boolean(value && value.trim()))
            .filter((value, index, list) => list.findIndex((other) => other.toLowerCase() === value.toLowerCase()) === index);
          const filled = parts.length > 1 ? parts.join(', ') : (data.display_name ?? '').split(',').slice(0, 6).join(',').trim();
          if (filled.length < 8) throw new Error('empty address');
          setAddress(filled);
          setLocate('filled');
        } catch {
          setLocate('error');
        }
      },
      (error) => setLocate(error.code === 1 ? 'denied' : 'error'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  const locateMessage: Record<Exclude<LocateState, 'idle'>, string> = {
    locating: 'Finding your spot…',
    filled: 'Address filled from your location. Check it and add your house or unit number if it is missing.',
    denied: 'Location permission was blocked. Please type your address, or allow location for this site in your browser.',
    error: 'We could not read your location. Please type your address below.',
    unsupported: 'This browser cannot share a location. Please type your address below.',
  };

  return (
    <form action={action} className="card p-6 lg:p-8" noValidate>
      {state.error ? (
        <div className="alert alert-error mb-6" role="alert">
          <p>{state.error}</p>
        </div>
      ) : null}

      <h2 className="font-display text-2xl">Delivery details</h2>
      <p className="hint mt-1">We confirm every order by phone before it is packed.</p>

      <div className="grid sm:grid-cols-2 gap-5 mt-6">
        <div className="field">
          <label htmlFor="full_name" className="label">
            Full name <FieldTick show={nameOk} />
          </label>
          <input
            id="full_name"
            name="full_name"
            className="input"
            value={details.full_name}
            onChange={(event) => setField('full_name', event.target.value)}
            autoComplete="name"
            aria-invalid={errorFor('full_name') ? 'true' : undefined}
            required
          />
          {errorFor('full_name') ? <p className="error">{errorFor('full_name')}</p> : null}
        </div>

        <div className="field">
          <label htmlFor="email" className="label">
            Email address <FieldTick show={emailOk} />
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="input"
            value={details.email}
            onChange={(event) => setField('email', event.target.value)}
            autoComplete="email"
            aria-invalid={errorFor('email') ? 'true' : undefined}
            required
          />
          {errorFor('email') ? <p className="error">{errorFor('email')}</p> : null}
        </div>
      </div>

      <div className="field mt-5">
        <label htmlFor="phone" className="label">
          Contact number <FieldTick show={phoneOk} />
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          className="input"
          value={details.phone}
          onChange={(event) => setField('phone', event.target.value)}
          autoComplete="tel"
          placeholder="+63 9xx xxx xxxx"
          aria-invalid={errorFor('phone') ? 'true' : undefined}
          required
        />
        {errorFor('phone') ? <p className="error">{errorFor('phone')}</p> : null}
      </div>

      <div className="field mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="delivery_address" className="label !mb-0">
            Delivery address <FieldTick show={addressOk} />
          </label>
          <button
            type="button"
            className="btn btn-ghost btn-sm !py-2"
            onClick={useMyLocation}
            disabled={locate === 'locating'}
          >
            {locate === 'locating' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {locate === 'locating' ? 'Finding you…' : 'Use my current location'}
          </button>
        </div>

        <textarea
          id="delivery_address"
          name="delivery_address"
          className="textarea !min-h-[7rem] mt-2"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          autoComplete="street-address"
          placeholder="House / unit, street, barangay, city, province, postal code"
          aria-invalid={errorFor('delivery_address') ? 'true' : undefined}
          aria-describedby="address-help"
          required
          suppressHydrationWarning
        />
        {locate !== 'idle' ? (
          <p
            className={`location-status ${locate === 'filled' ? 'is-ok' : locate === 'locating' ? '' : 'is-bad'}`}
            role="status"
          >
            {locateMessage[locate]}
          </p>
        ) : null}
        {errorFor('delivery_address') ? <p className="error">{errorFor('delivery_address')}</p> : null}
        <p className="hint" id="address-help">
          Example: 12 Coastal Lane, Barangay Fort Bonifacio, Taguig City, Metro Manila 1630. Location lookup by
          OpenStreetMap.
        </p>
      </div>

      <div className="field mt-5">
        <label htmlFor="notes" className="label">
          Order notes{' '}
          <span className="normal-case tracking-normal text-warmgray/60">(optional)</span>
        </label>
        <div className="flex flex-wrap gap-2 mb-2.5">
          {QUICK_NOTES.map((text) => {
            const on = notes.includes(text);
            return (
              <button
                key={text}
                type="button"
                className={`chip ${on ? 'is-on' : ''}`}
                aria-pressed={on}
                onClick={() => toggleSuggestion(text)}
              >
                {on ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                {text}
              </button>
            );
          })}
        </div>
        <textarea
          id="notes"
          name="notes"
          className="textarea !min-h-[5rem]"
          maxLength={500}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Gate code, preferred delivery time, gift note…"
          suppressHydrationWarning
        />
        <p className="hint">Tap a suggestion or write your own. You can use both.</p>
      </div>

      <fieldset className="mt-7">
        <legend className="label">Payment method</legend>
        <div className="mt-3 grid gap-3">
          {available.map((value) => {
            const isSelected = method === value;
            return (
              <label key={value} className={`payment-option ${isSelected ? 'is-selected' : ''}`}>
                <input
                  type="radio"
                  name="payment_method"
                  value={value}
                  className="checkbox mt-1"
                  checked={isSelected}
                  onChange={() => setMethod(value)}
                />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {value === 'online' ? 'Pay online now' : value === 'gcash' ? 'Pay with GCash' : 'Cash on Delivery'}
                    {value === 'online' ? (
                      <span className="badge bg-sage-soft text-moss border-sage/30 !px-2 !py-0.5 text-[9px]">Fastest</span>
                    ) : value === 'gcash' ? (
                      <span className="badge bg-sage-soft text-moss border-sage/30 !px-2 !py-0.5 text-[9px]">Pay online</span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-sm text-warmgray">
                    {value === 'online'
                      ? 'Pay with GCash, Maya, a card or QR Ph on a secure page. Your order is confirmed as soon as the payment is received.'
                      : value === 'gcash'
                        ? 'Send your total to our GCash number, then upload the receipt. We verify it before packing.'
                        : 'Pay the rider in cash when your parcel arrives. Nothing is charged online.'}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {errorFor('payment_method') ? <p className="error">{errorFor('payment_method')}</p> : null}
        <div className="checkout-note mt-3 flex gap-2.5" key={method} aria-live="polite">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sage-ink" aria-hidden="true" />
          <p>
            <span className="font-medium text-navy">{PAYMENT_COPY[method].title}:</span> {PAYMENT_COPY[method].note}
          </p>
        </div>
      </fieldset>

      <button type="submit" className="btn btn-primary btn-block mt-6" disabled={pending} aria-busy={pending || undefined}>
        {pending ? (
          <>
            <span className="btn-spinner" aria-hidden="true" />
            Placing order…
          </>
        ) : method === 'online' ? (
          'Pay securely online'
        ) : method === 'gcash' ? (
          'Continue to GCash payment'
        ) : (
          'Place order'
        )}
      </button>

      <p className="hint mt-3">Your details are used only for this delivery. Need help? Message the studio.</p>
    </form>
  );
}
