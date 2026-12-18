'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { cartKey, readCart, writeCart, availableStock } from '../cart';
import { withPerf } from '../perf';

function safeReturn(value: FormDataEntryValue | null, fallback = '/cart'): string {
  const next = typeof value === 'string' ? value : '';
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('://') || next.includes('..')) return fallback;
  return next;
}

function withFlag(path: string, key: string, value: string): string {
  const [base, hash] = path.split('#');
  const [pathname, query] = base.split('?');
  const params = new URLSearchParams(query ?? '');
  params.set(key, value);
  const search = params.toString();
  return `${pathname}${search ? `?${search}` : ''}${hash ? `#${hash}` : ''}`;
}

async function addToCartImpl(formData: FormData): Promise<void> {
  const productId = Number(formData.get('product_id'));
  const variantRaw = formData.get('variant_id');
  const variantId = variantRaw ? Number(variantRaw) : null;
  const requested = Math.floor(Number(formData.get('quantity') ?? 1));
  const quantity = Number.isFinite(requested) ? Math.min(99, Math.max(1, requested)) : 1;
  const returnTo = safeReturn(formData.get('return_to'));

  if (!Number.isInteger(productId) || productId <= 0) {
    redirect(withFlag(returnTo, 'cart_error', 'That product could not be found.'));
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { variants: true },
  });

  if (!product || product.status !== 'active') {
    redirect(withFlag(returnTo, 'cart_error', 'Sorry, that product is no longer available.'));
  }

  let variant = null;
  if (product.variants.length > 0) {
    if (!variantId) {
      redirect(withFlag(returnTo, 'cart_error', 'Please choose an option before adding to cart.'));
    }
    variant = product.variants.find((candidate) => candidate.id === variantId) ?? null;
    if (!variant) {
      redirect(withFlag(returnTo, 'cart_error', 'Please choose a valid option.'));
    }
  }

  const available = availableStock(product, variant);
  if (available <= 0) {
    redirect(withFlag(returnTo, 'cart_error', `${product.name} is out of stock.`));
  }

  const cart = await readCart();
  const key = cartKey(productId, variant?.id ?? null);
  const current = cart[key]?.quantity ?? 0;
  const wanted = current + quantity;

  if (wanted > available) {
    const room = Math.max(0, available - current);
    redirect(
      withFlag(
        returnTo,
        'cart_error',
        room === 0
          ? `You already have all available units of ${product.name} in your cart.`
          : `Only ${room} more unit(s) of ${product.name} are available.`,
      ),
    );
  }

  cart[key] = { productId, variantId: variant?.id ?? null, quantity: wanted };
  await writeCart(cart);
  revalidatePath('/', 'layout');
  redirect(withFlag(returnTo, 'cart', 'added'));
}

async function updateCartImpl(formData: FormData): Promise<void> {
  const key = String(formData.get('key') ?? '');
  const quantity = Number(formData.get('quantity') ?? 0);
  if (!key) redirect('/cart');

  const cart = await readCart();
  if (!cart[key]) redirect('/cart');

  if (!Number.isFinite(quantity) || quantity <= 0) {
    delete cart[key];
  } else {
    const product = await prisma.product.findUnique({
      where: { id: cart[key].productId },
      include: { variants: true },
    });
    if (!product) {
      delete cart[key];
    } else {
      const variant = cart[key].variantId
        ? product.variants.find((candidate) => candidate.id === cart[key].variantId) ?? null
        : null;
      const available = availableStock(product, variant);
      cart[key].quantity = Math.min(Math.max(1, Math.floor(quantity)), Math.max(1, available));
    }
  }

  await writeCart(cart);
  revalidatePath('/', 'layout');
  redirect('/cart');
}

async function removeCartImpl(formData: FormData): Promise<void> {
  const key = String(formData.get('key') ?? '');
  const cart = await readCart();
  delete cart[key];
  await writeCart(cart);
  revalidatePath('/', 'layout');
  redirect('/cart');
}

async function clearCartImpl(): Promise<void> {
  await writeCart({});
  revalidatePath('/', 'layout');
  redirect('/cart');
}

const timedaddToCartImpl = withPerf('action:cart.add', addToCartImpl);
export async function addToCartAction(formData: FormData) { return timedaddToCartImpl(formData); }
const timedupdateCartImpl = withPerf('action:cart.update', updateCartImpl);
export async function updateCartAction(formData: FormData) { return timedupdateCartImpl(formData); }
const timedremoveCartImpl = withPerf('action:cart.remove', removeCartImpl);
export async function removeCartAction(formData: FormData) { return timedremoveCartImpl(formData); }
const timedclearCartImpl = withPerf('action:cart.clear', clearCartImpl);
export async function clearCartAction() { return timedclearCartImpl(); }
