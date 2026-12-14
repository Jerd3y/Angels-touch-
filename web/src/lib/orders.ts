import { randomBytes } from 'crypto';
import { prisma } from './prisma';
import type { PaymentMethod, Prisma } from '@prisma/client';
import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD, ORDER_STATUSES } from './constants';
import type { CartItem } from './cart';

/** A validation failure whose message is safe to show to the customer. */
export class CheckoutError extends Error {}

export const ORDER_STATUS_NOTE: Record<string, string> = {
  pending: 'Order received. Waiting for confirmation.',
  confirmed: 'Order confirmed and queued for packing.',
  processing: 'We are packing your items now.',
  shipped: 'Your order is on its way.',
  delivered: 'Delivered. Enjoy your Angel’s Touch pieces!',
  cancelled: 'This order was cancelled.',
};

export function isOrderStatus(value: string): value is keyof typeof ORDER_STATUSES {
  return Object.prototype.hasOwnProperty.call(ORDER_STATUSES, value);
}

export async function generateOrderNumber(tx: Prisma.TransactionClient): Promise<string> {
  const date = new Date();
  const stamp = `${String(date.getFullYear()).slice(2)}${String(date.getMonth() + 1).padStart(2, '0')}${String(
    date.getDate(),
  ).padStart(2, '0')}`;

  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = `AT-${stamp}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const exists = await tx.order.findUnique({ where: { orderNumber: candidate }, select: { id: true } });
    if (!exists) return candidate;
  }
  return `AT-${stamp}-${randomBytes(5).toString('hex').toUpperCase()}`;
}

export async function adjustOrderStock(
  tx: Prisma.TransactionClient,
  orderId: number,
  sign: 1 | -1,
): Promise<void> {
  const items = await tx.orderItem.findMany({
    where: { orderId },
    select: { productId: true, variantId: true, quantity: true },
  });

  for (const item of items) {
    // sign +1 returns reserved units to stock (cancellation);
    // sign -1 reserves them again (un-cancelling).
    const quantity = item.quantity * sign;
    if (item.productId) {
      await tx.$executeRaw`UPDATE products SET stock = GREATEST(stock + ${quantity}, 0) WHERE id = ${item.productId}`;
    }
    if (item.variantId) {
      await tx.$executeRaw`UPDATE product_variants SET stock = GREATEST(stock + ${quantity}, 0) WHERE id = ${item.variantId}`;
    }
  }
}

export type PlaceOrderCustomer = {
  fullName: string;
  email: string;
  phone: string;
  deliveryAddress: string;
  notes: string;
  paymentMethod: PaymentMethod;
};

export async function placeOrder(
  userId: number,
  customer: PlaceOrderCustomer,
  items: CartItem[],
): Promise<{ ok: true; orderNumber: string } | { ok: false; message: string }> {
  if (!items.length) return { ok: false, message: 'Your cart is empty.' };

  const paymentMethod: PaymentMethod =
    customer.paymentMethod === 'gcash'
      ? 'gcash'
      : customer.paymentMethod === 'online'
        ? 'online'
        : 'cod';

  for (const item of items) {
    if (!item.product) {
      return { ok: false, message: 'A product in your cart is no longer available. Please review your cart.' };
    }
    if (item.issue) {
      return { ok: false, message: `${item.product.name}: ${item.issueMessage}. Please update your cart.` };
    }
  }

  const subtotal = Math.round(items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100) / 100;
  const delivery = subtotal > 0 && subtotal < FREE_DELIVERY_THRESHOLD ? DELIVERY_FEE : 0;
  const total = Math.round((subtotal + delivery) * 100) / 100;

  try {
    const orderNumber = await prisma.$transaction(async (tx) => {
      for (const item of items) {
        const productId = item.product!.id;
        const locked = await tx.$queryRaw<{ id: number; stock: number; name: string }[]>`
          SELECT id, stock, name FROM products WHERE id = ${productId} FOR UPDATE
        `;
        if (!locked.length) {
          throw new CheckoutError(`${item.product!.name} is no longer available.`);
        }

        if (item.variant) {
          const variantId = item.variant.id;
          const lockedVariant = await tx.$queryRaw<{ id: number; stock: number; label: string }[]>`
            SELECT id, stock, label FROM product_variants
            WHERE id = ${variantId} AND product_id = ${productId} FOR UPDATE
          `;
          if (!lockedVariant.length) {
            throw new CheckoutError(
              `The option “${item.variant.label}” for ${item.product!.name} is no longer available.`,
            );
          }
          if (lockedVariant[0].stock < item.quantity) {
            throw new CheckoutError(
              `Only ${lockedVariant[0].stock} unit(s) of ${item.product!.name} (${lockedVariant[0].label}) remain. Please update your cart.`,
            );
          }
        } else if (locked[0].stock < item.quantity) {
          throw new CheckoutError(`Only ${locked[0].stock} unit(s) of ${item.product!.name} remain. Please update your cart.`);
        }
      }

      const number = await generateOrderNumber(tx);

      const order = await tx.order.create({
        data: {
          orderNumber: number,
          userId,
          fullName: customer.fullName,
          email: customer.email,
          phone: customer.phone,
          deliveryAddress: customer.deliveryAddress,
          subtotal,
          deliveryFee: delivery,
          total,
          paymentMethod,
          paymentStatus: paymentMethod === 'cod' ? 'unpaid' : 'awaiting_payment',
          status: 'pending',
          notes: customer.notes || null,
          items: {
            create: items.map((item) => ({
              productId: item.product!.id,
              variantId: item.variant?.id ?? null,
              productName: item.product!.name,
              variantLabel: item.variant?.label ?? null,
              categoryName: item.product!.category.name,
              image: item.product!.image,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              subtotal: Math.round(item.unitPrice * item.quantity * 100) / 100,
            })),
          },
          history: {
            create: {
              status: 'pending',
              note:
                paymentMethod === 'gcash'
                  ? 'Order received. Send your GCash payment and upload the receipt to confirm it.'
                  : paymentMethod === 'online'
                    ? 'Order received. Finish your online payment so we can pack it.'
                    : 'Order received. We will confirm by phone shortly.',
            },
          },
        },
      });

      for (const item of items) {
        await tx.product.update({
          where: { id: item.product!.id },
          data: { stock: { decrement: item.quantity } },
        });
        if (item.variant) {
          await tx.productVariant.update({
            where: { id: item.variant.id },
            data: { stock: { decrement: item.quantity } },
          });
        }
      }

      return order.orderNumber;
    });

    return { ok: true, orderNumber };
  } catch (error) {
    if (error instanceof CheckoutError) {
      return { ok: false, message: error.message };
    }
    console.error('[checkout] Failed to place order', error);
    return { ok: false, message: 'The order could not be placed. Please try again in a moment.' };
  }
}
