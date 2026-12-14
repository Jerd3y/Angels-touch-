import type { Metadata } from 'next';
import { Inbox, Mail, MailCheck, MailOpen, Send, Trash2 } from 'lucide-react';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { ConfirmForm } from '@/components/admin/ConfirmForm';
import { prisma } from '@/lib/prisma';
import { formatDate } from '@/lib/format';
import { updateMessageAction } from '@/lib/actions/admin';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Messages · Admin' };

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const filter = params.filter === 'read' ? 'read' : 'unread';
  const isRead = filter === 'read';

  const [messages, unread, read, subscribers] = await Promise.all([
    prisma.contactMessage.findMany({
      where: { isRead },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
    prisma.contactMessage.count({ where: { isRead: false } }),
    prisma.contactMessage.count({ where: { isRead: true } }),
    prisma.newsletterSubscriber.findMany({ orderBy: { subscribedAt: 'desc' }, take: 100 }),
  ]);

  const flash =
    params.saved === 'read'
      ? { tone: 'success' as const, message: isRead ? 'Message marked as unread.' : 'Message marked as read.' }
      : params.saved === 'delete'
        ? { tone: 'success' as const, message: 'Message deleted.' }
        : null;

  return (
    <>
      <AdminPageHeader title="Messages" subtitle="Questions from the contact form and newsletter sign-ups." action={null} />

      <main className="px-5 sm:px-8 py-7 pb-16">
        {flash ? <AdminFlash tone={flash.tone}>{flash.message}</AdminFlash> : null}

        <div className="grid sm:grid-cols-3 gap-5">
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-blush/40 text-coffee shrink-0">
              <Mail className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{unread}</span>
              <span className="block text-xs text-warmgray/60 mt-1">unread messages</span>
            </span>
          </div>
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-ivory text-coffee shrink-0">
              <MailOpen className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{read}</span>
              <span className="block text-xs text-warmgray/60 mt-1">already handled</span>
            </span>
          </div>
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-beige/50 text-coffee shrink-0">
              <Send className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{subscribers.length}</span>
              <span className="block text-xs text-warmgray/60 mt-1">newsletter subscribers</span>
            </span>
          </div>
        </div>

        <div className="grid xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 mt-6 items-start">
          <div>
            <div className="card p-4 flex flex-wrap gap-2">
              <Link href="/admin/messages?filter=unread" className={`chip ${filter === 'unread' ? 'is-active' : ''}`}>
                Unread
              </Link>
              <Link href="/admin/messages?filter=read" className={`chip ${filter === 'read' ? 'is-active' : ''}`}>
                Read
              </Link>
            </div>

            <div className="space-y-4 mt-4">
              {messages.map((message) => (
                <article key={message.id} className="card p-6">
                  <div className="flex flex-wrap items-start gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="font-medium">{message.name}</p>
                        <a className="text-xs text-coffee hover:underline" href={`mailto:${message.email}`}>
                          {message.email}
                        </a>
                        <span className="text-xs text-warmgray/60">{formatDate(message.createdAt, true)}</span>
                        {!message.isRead ? (
                          <span className="badge bg-blush/40 text-coffee border-blush">new</span>
                        ) : null}
                      </div>
                      <p className="mt-3 text-sm font-medium">{message.subject}</p>
                      <p className="mt-1.5 text-sm leading-relaxed text-navy/85 whitespace-pre-line">
                        {message.message}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <form action={updateMessageAction}>
                        <input type="hidden" name="filter" value={filter} />
                        <input type="hidden" name="message_id" value={message.id} />
                        <input type="hidden" name="intent" value="read" />
                        <button type="submit" className="btn btn-ghost btn-sm">
                          {message.isRead ? (
                            <>
                              <Mail className="w-4 h-4" /> Mark unread
                            </>
                          ) : (
                            <>
                              <MailCheck className="w-4 h-4" /> Mark read
                            </>
                          )}
                        </button>
                      </form>

                      <ConfirmForm
                        action={updateMessageAction}
                        confirmMessage="Delete this message?"
                      >
                        <input type="hidden" name="filter" value={filter} />
                        <input type="hidden" name="message_id" value={message.id} />
                        <input type="hidden" name="intent" value="delete" />
                        <button
                          type="submit"
                          className="btn btn-ghost btn-sm !px-2 text-coffee"
                          aria-label="Delete message"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </ConfirmForm>
                    </div>
                  </div>
                </article>
              ))}

              {!messages.length ? (
                <p className="card p-12 text-center text-sm text-warmgray">
                  <Inbox className="w-6 h-6 mx-auto mb-3 text-coffee/50" />
                  {filter === 'unread' ? 'No unread messages.' : 'Nothing here yet.'}
                </p>
              ) : null}
            </div>
          </div>

          <aside className="card p-6">
            <p className="label">Newsletter</p>
            {subscribers.length ? (
              <ul className="mt-3 space-y-2.5">
                {subscribers.map((subscriber) => (
                  <li key={subscriber.id} className="flex items-center gap-3 text-sm">
                    <Mail className="w-4 h-4 text-coffee/60 shrink-0" />
                    <a className="truncate hover:text-coffee" href={`mailto:${subscriber.email}`}>
                      {subscriber.email}
                    </a>
                    <span className="ml-auto text-[11px] text-warmgray/60 shrink-0">
                      {formatDate(subscriber.subscribedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-warmgray mt-3">No subscribers yet.</p>
            )}
          </aside>
        </div>
      </main>
    </>
  );
}
