import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { authSecret } from './env';
import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD } from './constants';

const CART_COOKIE = 'at_cart';
const MAX_AGE = 60 * 60 * 24 * 30;

export type CartLine = {
  productId: number;
  variantId: number | null;
  quantity: number;
};

export type Cart = Record<string, CartLine>;

function secret(): Uint8Array {
  return authSecret();
}

export function cartKey(productId: number, variantId: number | null): string {
  return `p${productId}-${variantId ? `v${variantId}` : 'x'}`;
}

export async function readCart(): Promise<Cart> {
  const token = (await cookies()).get(CART_COOKIE)?.value;
  if (!token) return {};
  try {
    const { payload } = await jwtVerify(token, secret());
    const raw = payload.cart as unknown;
    if (!raw || typeof raw !== 'object') return {};
    const cart: Cart = {};
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue;
      const line = value as Record<string, unknown>;
      const productId = Number(line.productId);
      const variantId = line.variantId == null ? null : Number(line.variantId);
      const quantity = Number(line.quantity);
      if (
        Number.isInteger(productId) &&
        productId > 0 &&
        (variantId === null || (Number.isInteger(variantId) && variantId > 0)) &&
        Number.isInteger(quantity) &&
        quantity > 0
      ) {
        cart[key] = { productId, variantId, quantity };
      }
    }
    return cart;
  } catch {
    return {};
  }
}

export async function writeCart(cart: Cart): Promise<void> {
  if (Object.keys(cart).length === 0) {
    (await cookies()).delete(CART_COOKIE);
    return;
  }
  const token = await new SignJWT({ cart })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());

  (await cookies()).set(CART_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function cartCount(cart?: Cart): Promise<number> {
  const data = cart ?? (await readCart());
  return Object.values(data).reduce((sum, line) => sum + line.quantity, 0);
}

export const productForCartInclude = Prisma.validator<Prisma.ProductInclude>()({
  category: true,
  variants: { orderBy: [{ isDefault: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }] },
});

export type ProductForCart = Awaited<ReturnType<typeof loadProductsForCart>>[number];

async function loadProductsForCart(ids: number[]) {
  if (!ids.length) return [];
  return prisma.product.findMany({
    where: { id: { in: ids } },
    include: productForCartInclude,
    relationLoadStrategy: 'join',
  });
}

export type CartItem = {
  key: string;
  product: ProductForCart | null;
  variant: ProductForCart['variants'][number] | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  available: number;
  issue: 'removed' | 'out_of_stock' | 'insufficient' | null;
  issueMessage: string;
};

export function availableStock(
  product: { stock: number; variants: { stock: number }[] },
  variant?: { stock: number } | null,
): number {
  if (variant) return Math.max(0, variant.stock);
  if (product.variants.length > 0) {
    return Math.max(0, product.variants.reduce((sum, v) => sum + v.stock, 0));
  }
  return Math.max(0, product.stock);
}

export async function getCartItems(cart?: Cart): Promise<CartItem[]> {
  const raw = cart ?? (await readCart());
  const lines = Object.entries(raw);
  if (!lines.length) return [];

  const productIds = [...new Set(lines.map(([, line]) => line.productId))];
  const products = await loadProductsForCart(productIds);
  const productMap = new Map(products.map((product) => [product.id, product]));

  return lines.map(([key, line]) => {
    const product = productMap.get(line.productId) ?? null;

    if (!product || product.status !== 'active') {
      return {
        key,
        product: null,
        variant: null,
        quantity: line.quantity,
        unitPrice: 0,
        lineTotal: 0,
        available: 0,
        issue: 'removed' as const,
        issueMessage: 'This product is no longer available and was removed.',
      };
    }

    let variant = line.variantId
      ? product.variants.find((candidate) => candidate.id === line.variantId) ?? null
      : null;
    if (variant && variant.productId !== product.id) variant = null;

    const available = availableStock(product, variant);
    const unitPrice = Number(variant ? variant.price : product.price);
    const quantity = line.quantity;
    let issue: CartItem['issue'] = null;
    let issueMessage = '';

    if (available <= 0) {
      issue = 'out_of_stock';
      issueMessage = 'Out of stock';
    } else if (quantity > available) {
      issue = 'insufficient';
      issueMessage = `Only ${available} available`;
    }

    return {
      key,
      product,
      variant,
      quantity,
      unitPrice,
      lineTotal: unitPrice * quantity,
      available,
      issue,
      issueMessage,
    };
  });
}

export function cartTotals(items: CartItem[]) {
  let subtotal = 0;
  let problems = 0;
  let count = 0;

  for (const item of items) {
    count += item.quantity;
    if (!item.product || item.issue !== null) {
      problems += 1;
      continue;
    }
    subtotal += item.lineTotal;
  }

  subtotal = Math.round(subtotal * 100) / 100;
  const delivery = subtotal > 0 && subtotal < FREE_DELIVERY_THRESHOLD ? DELIVERY_FEE : 0;
  const total = Math.round((subtotal + delivery) * 100) / 100;

  return {
    count,
    subtotal,
    delivery,
    total,
    freeShippingGap: Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal),
    problems,
  };
}

export async function getCartSummary() {
  const cart = await readCart();
  const items = await getCartItems(cart);
  return { cart, items, totals: cartTotals(items) };
}

export function defaultVariant<T extends { isDefault: boolean; stock: number }>(variants: T[]): T | null {
  for (const variant of variants) {
    if (variant.isDefault && variant.stock > 0) return variant;
  }
  for (const variant of variants) {
    if (variant.stock > 0) return variant;
  }
  return variants[0] ?? null;
}
