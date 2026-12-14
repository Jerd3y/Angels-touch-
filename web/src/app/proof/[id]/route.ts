import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/session';
import { safeFileName } from '@/lib/upload';

/**
 * Authenticated receipt viewer.
 *
 * Receipts live in the database and are only ever streamed through this route.
 * A customer may open their own order's receipt; an admin may open any.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response('Sign in to view this receipt.', {
      status: 401,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  const proof = await prisma.paymentProof.findUnique({
    where: { id },
    select: {
      mimeType: true,
      fileName: true,
      sizeBytes: true,
      data: true,
      order: { select: { userId: true } },
    },
  });

  if (!proof) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  if (user.role !== 'admin' && proof.order.userId !== user.id) {
    // Do not reveal that the receipt exists.
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  const body = new Uint8Array(proof.data);

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': proof.mimeType,
      'Content-Length': String(body.byteLength || proof.sizeBytes),
      'Content-Disposition': `inline; filename="${safeFileName(proof.fileName, 'receipt')}"`,
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
