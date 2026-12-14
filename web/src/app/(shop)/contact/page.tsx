import Link from 'next/link';
import { Banknote, CheckCircle2, Clock, Instagram, Mail, MapPin, Phone, Send } from 'lucide-react';
import { contactAction, subscribeNewsletterAction } from '@/lib/actions/public';
import {
  DELIVERY_FEE,
  FREE_DELIVERY_THRESHOLD,
  STORE_ADDRESS,
  STORE_EMAIL,
  STORE_HOURS,
  STORE_PHONE,
} from '@/lib/constants';
import { money } from '@/lib/format';
import { SubmitButton } from '@/components/SubmitButton';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Questions about an order, a scent, a gift deadline or a wholesale enquiry — write to us.',
};

const FAQS: [string, string][] = [
  [
    'How long does delivery take?',
    'Metro Manila orders are usually delivered within 2–4 days. You will get a confirmation, and you can follow the status from your account at any time.',
  ],
  [
    'What are the delivery fees?',
    `A flat ${money(DELIVERY_FEE)} anywhere in Metro Manila, and free on orders over ${money(
      FREE_DELIVERY_THRESHOLD,
    )}. Outside Metro Manila we arrange a courier and confirm the cost with you first.`,
  ],
  [
    'How can I pay?',
    'Choose GCash online payment or cash on delivery at checkout. For GCash you send the total, then upload the receipt so we can verify it. We never ask for card details, MPINs or OTPs.',
  ],
  [
    'Can I change or cancel an order?',
    'Send us a message with your order number within 24 hours of placing it and we will help. Once an order is out for delivery it is no longer possible.',
  ],
  ['My candle arrived damaged.', 'Photograph it and reply with your order number. We will replace it on the next batch, no questions asked.'],
];

const STATUS_MESSAGES: Record<string, string> = {
  sent: 'Thank you — we have your message and will reply within one to two days.',
  invalid: 'Please check the fields and try again.',
  'rate-limited': 'Too many messages from this connection. Please try again later.',
};

const NEWSLETTER_MESSAGES: Record<string, string> = {
  ok: 'You are on the list. Watch your inbox for new pours.',
  exists: 'You are already on the list — thank you.',
  invalid: 'Please enter a valid email address for the newsletter.',
  'rate-limited': 'Too many sign-ups from this connection. Please try again later.',
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; newsletter?: string }>;
}) {
  const { status, newsletter } = await searchParams;
  const notice = (status ? STATUS_MESSAGES[status] : '') || (newsletter ? NEWSLETTER_MESSAGES[newsletter] : '');
  const noticeIsError = status === 'invalid' || newsletter === 'invalid' || status === 'rate-limited' || newsletter === 'rate-limited';

  return (
    <>
      <section className="border-b border-beige/60 paper">
        <div className="shell max-w-3xl py-16 lg:py-24">
          <p className="eyebrow eyebrow-line">Contact</p>
          <h1 className="font-display mt-5 text-[2.4rem] leading-[1.06] sm:text-5xl lg:text-[3.4rem]">
            We read <em className="italic text-sage-ink">every</em> message.
          </h1>
          <p className="lede mt-6">
            Questions about an order, a scent, a gift deadline or a wholesale enquiry — write to us and a real person
            answers, usually within one to two days.
          </p>
        </div>
      </section>

      <section className="shell py-16 lg:py-20">
        <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-beige/90 bg-cream p-7 shadow-soft lg:p-9" id="contact-form">
              <h2 className="font-display text-2xl">Send us a note</h2>
              <p className="mt-2 text-[11px] uppercase tracking-[0.12em] text-warmgray/60">
                Fields marked with * are required
              </p>

              {notice ? (
                <div className={`alert mt-6 ${noticeIsError ? 'alert-error' : 'alert-success'}`} role="status">
                  {noticeIsError ? <Mail className="w-5 h-5 shrink-0" /> : <CheckCircle2 className="w-5 h-5 shrink-0" />}
                  <p>{notice}</p>
                </div>
              ) : null}

              <form action={contactAction} className="mt-6">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="field">
                    <label className="label" htmlFor="name">Your name *</label>
                    <input id="name" name="name" className="input" required autoComplete="name" suppressHydrationWarning />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="email">Email *</label>
                    <input id="email" name="email" type="email" className="input" required autoComplete="email" suppressHydrationWarning />
                  </div>
                </div>

                <div className="field mt-5">
                  <label className="label" htmlFor="subject">Subject *</label>
                  <input id="subject" name="subject" className="input" required suppressHydrationWarning />
                </div>

                <div className="field mt-5">
                  <label className="label" htmlFor="message">Message *</label>
                  <textarea id="message" name="message" rows={6} className="textarea" required suppressHydrationWarning />
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <SubmitButton className="btn btn-primary" pendingLabel="Sending…">
                    <Send className="w-4 h-4" /> Send message
                  </SubmitButton>
                  <p className="text-[10px] uppercase tracking-[0.1em] text-warmgray/60">
                    We reply within 1–2 business days.
                  </p>
                </div>
              </form>
            </div>

            <div className="mt-6 overflow-hidden rounded-xl border border-navy bg-navy p-7 text-ivory lg:p-9">
              <h2 className="font-display text-2xl text-ivory">New pours, once in a while</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ivory/60">
                A short letter when we release a batch, restock a favourite, or have a small sale. No daily blasts.
              </p>
              <form action={subscribeNewsletterAction} className="mt-6 flex flex-col gap-3 sm:flex-row">
                <input type="hidden" name="redirect_to" value="/contact" />
                <label className="sr-only" htmlFor="newsletter-email">Email address</label>
                <input
                  id="newsletter-email"
                  name="email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  className="input flex-1 !border-ivory/20 !bg-ivory/10 !text-ivory placeholder:!text-ivory/40"
                  suppressHydrationWarning
                />
                <SubmitButton className="btn btn-blush shrink-0" pendingLabel="Subscribing…">
                  Subscribe
                </SubmitButton>
              </form>
            </div>
          </div>

          <aside className="space-y-6 lg:col-span-5">
            <div className="rounded-xl border border-beige/90 bg-cream p-7 shadow-soft">
              <h2 className="font-display text-xl">Studio details</h2>
              <ul className="mt-5 space-y-4 text-sm">
                <li className="flex gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-coffee" />
                  <span className="text-warmgray">{STORE_ADDRESS}</span>
                </li>
                <li className="flex gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-coffee" />
                  <a className="break-all text-warmgray transition hover:text-coffee" href={`mailto:${STORE_EMAIL}`}>{STORE_EMAIL}</a>
                </li>
                <li className="flex gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-coffee" />
                  <a className="text-warmgray transition hover:text-coffee" href={`tel:${STORE_PHONE.replace(/\s+/g, '')}`}>{STORE_PHONE}</a>
                </li>
                <li className="flex gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-coffee" />
                  <span className="text-warmgray">{STORE_HOURS}</span>
                </li>
                <li className="flex gap-3">
                  <Instagram className="mt-0.5 h-4 w-4 shrink-0 text-coffee" />
                  <a
                    className="text-warmgray transition hover:text-coffee"
                    href="https://instagram.com/angelstouch"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    @angelstouch
                  </a>
                </li>
              </ul>

              <div className="mt-6 border-t border-beige/60 pt-5 text-sm text-warmgray">
                <p className="flex items-center gap-2">
                  <Banknote className="h-4 w-4 text-coffee" />
                  GCash or cash on delivery — {money(DELIVERY_FEE)} fee, free over {money(FREE_DELIVERY_THRESHOLD)}.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-beige/90 bg-cream p-7 shadow-soft">
              <h2 className="font-display text-xl">Common questions</h2>
              <div className="mt-4 divide-y divide-beige/60">
                {FAQS.map(([question, answer]) => (
                  <details key={question} className="group py-4">
                    <summary className="flex cursor-pointer list-none items-start gap-3 text-sm font-medium">
                      <span className="flex-1">{question}</span>
                      <span className="shrink-0 text-lg leading-none text-coffee transition group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-3 text-sm leading-[1.85] text-warmgray">{answer}</p>
                  </details>
                ))}
              </div>
            </div>

            <p className="text-center text-[11px] text-warmgray/60">
              Prefer to browse first? <Link href="/candles" className="underline transition hover:text-coffee">Shop candles</Link> or{' '}
              <Link href="/mugs" className="underline transition hover:text-coffee">shop mugs</Link>.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
