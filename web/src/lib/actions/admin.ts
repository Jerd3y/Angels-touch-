'use server';

import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { redirect } from 'next/navigation';
import { revalidatePath, revalidateTag } from 'next/cache';
import { del, put } from '@vercel/blob';
import { prisma } from '../prisma';
import { requireAdmin } from '../session';
import { adjustOrderStock, isOrderStatus } from '../orders';
import { sniffImage } from '../upload';
import { withPerf } from '../perf';

// ---------------------------------------------------------------------------
//  Helpers
// ---------------------------------------------------------------------------

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const UPLOAD_PREFIX = '/uploads/products/';

async function storeImage(file: File): Promise<string> {
  if (!file.size) throw new Error('The uploaded file is empty.');
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Each image must be 2 MB or smaller.');

  const buffer = Buffer.from(await file.arrayBuffer());

  // Trust the bytes, not the client-supplied MIME type or file name.
  const kind = sniffImage(buffer);
  if (!kind) throw new Error('Images must be JPG, PNG, WEBP or GIF.');

  const filename = `${Date.now()}-${randomUUID().slice(0, 8)}.${kind.extension}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`products/${filename}`, buffer, {
      access: 'public',
      contentType: kind.mime,
      addRandomSuffix: false,
    });
    return blob.url;
  }

  const directory = path.join(process.cwd(), 'public', 'uploads', 'products');
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), buffer);
  return `${UPLOAD_PREFIX}${filename}`;
}

async function removeStoredImage(image: string | null | undefined): Promise<void> {
  if (!image) return;
  try {
    if (/^https?:\/\//i.test(image) && process.env.BLOB_READ_WRITE_TOKEN) {
      await del(image);
    } else if (image.startsWith(UPLOAD_PREFIX)) {
      const uploadsRoot = path.resolve(process.cwd(), 'public', 'uploads', 'products');
      const target = path.resolve(process.cwd(), 'public', image.replace(/^\//, ''));

      // Never unlink outside the uploads directory, even if the DB value is odd.
      if (target.startsWith(uploadsRoot + path.sep)) {
        await unlink(target);
      }
    }
  } catch {
    // A missing file should never block the database change.
  }
}

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? '').trim();
}

function integer(formData: FormData, key: string, fallback = 0): number {
  const value = Number(formData.get(key));
  return Number.isFinite(value) ? Math.trunc(value) : fallback;
}

// ---------------------------------------------------------------------------
//  Orders
// ---------------------------------------------------------------------------

const DEFAULT_STATUS_NOTES: Record<string, string> = {
  pending: 'Moved back to pending.',
  confirmed: 'Order confirmed by phone.',
  processing: 'Preparing your pieces.',
  shipped: 'Handed to the rider.',
  delivered: 'Delivered and paid in cash.',
  cancelled: 'Order cancelled.',
};

async function updateOrderStatusImpl(formData: FormData): Promise<void> {
  await requireAdmin();
  const orderNumber = text(formData, 'order_number');
  const status = text(formData, 'status');
  const note = text(formData, 'note').slice(0, 500);
  const back = `/admin/orders/${encodeURIComponent(orderNumber)}`;

  if (!orderNumber) redirect('/admin/orders');
  if (!isOrderStatus(status)) redirect(`${back}?notice=unknown`);

  const result = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: number; status: string }>>`
      SELECT id, status FROM orders WHERE order_number = ${orderNumber} FOR UPDATE
    `;
    if (!rows.length) return 'missing';

    const order = rows[0];
    if (order.status === status) return 'unchanged';

    const wasCancelled = order.status === 'cancelled';
    const becomesCancelled = status === 'cancelled';

    await tx.order.update({ where: { id: order.id }, data: { status } });
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        status,
        note: note || DEFAULT_STATUS_NOTES[status] || 'Order updated.',
      },
    });

    if (becomesCancelled && !wasCancelled) await adjustOrderStock(tx, order.id, 1);
    if (wasCancelled && !becomesCancelled) await adjustOrderStock(tx, order.id, -1);

    return 'saved';
  });

  revalidatePath('/admin/orders');
  revalidatePath(back);
  revalidatePath('/account/orders');
  redirect(`${back}?saved=${result}`);
}

export const updateOrderStatusAction = withPerf('action:admin.updateOrderStatus', updateOrderStatusImpl);

export async function addOrderNoteAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const orderNumber = text(formData, 'order_number');
  const note = text(formData, 'note').slice(0, 500);
  const back = `/admin/orders/${encodeURIComponent(orderNumber)}`;

  if (!orderNumber) redirect('/admin/orders');
  if (!note) redirect(`${back}?notice=note-empty`);

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    select: { id: true, status: true },
  });
  if (!order) redirect('/admin/orders?notice=missing');

  await prisma.orderStatusHistory.create({
    data: { orderId: order.id, status: order.status, note: note.slice(0, 500) },
  });

  revalidatePath(back);
  redirect(`${back}?saved=note`);
}

// ---------------------------------------------------------------------------
//  Inventory
// ---------------------------------------------------------------------------

export async function updateStockAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const kind = text(formData, 'kind');
  const id = integer(formData, 'id');
  const stock = Math.max(0, integer(formData, 'stock'));

  if (id > 0 && kind === 'variant') {
    await prisma.productVariant.updateMany({ where: { id }, data: { stock } });
  } else if (id > 0 && kind === 'product') {
    await prisma.product.updateMany({ where: { id }, data: { stock } });
  }

  revalidatePath('/admin/inventory');
  revalidatePath('/admin');
  redirect('/admin/inventory?saved=stock');
}

// ---------------------------------------------------------------------------
//  Products
// ---------------------------------------------------------------------------

export type ProductFormState = {
  errors?: Record<string, string>;
  values?: Record<string, string>;
  variants?: { id: number; label: string; price: number; stock: number; index: number }[];
  defaultIndex?: number;
  attempt?: number;
};

type VariantInput = { id: number; label: string; price: number; stock: number; index: number };

function slugify(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'product'
  );
}

export async function saveProductAction(
  _prev: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireAdmin();

  const productId = integer(formData, 'product_id');
  const isEdit = productId > 0;
  const categories = await prisma.category.findMany({ orderBy: { id: 'asc' } });

  const values: Record<string, string> = {
    category_id: text(formData, 'category_id') || String(categories[0]?.id ?? 1),
    name: text(formData, 'name'),
    slug: slugify(text(formData, 'slug') || text(formData, 'name')),
    short_description: text(formData, 'short_description'),
    description: text(formData, 'description'),
    price: text(formData, 'price'),
    stock: text(formData, 'stock'),
    scent_family: text(formData, 'scent_family'),
    design: text(formData, 'design'),
    status: text(formData, 'status') === 'inactive' ? 'inactive' : 'active',
    is_featured: formData.get('is_featured') === '1' ? '1' : '0',
    is_best_seller: formData.get('is_best_seller') === '1' ? '1' : '0',
    scent_profile: text(formData, 'scent_profile'),
    top_notes: text(formData, 'top_notes'),
    heart_notes: text(formData, 'heart_notes'),
    base_notes: text(formData, 'base_notes'),
    burn_time: text(formData, 'burn_time'),
    wax_type: text(formData, 'wax_type'),
    mug_design: text(formData, 'mug_design'),
    mug_color: text(formData, 'mug_color'),
    capacity: text(formData, 'capacity'),
    material: text(formData, 'material'),
    dishwasher_safe: formData.get('dishwasher_safe') === '1' ? '1' : '0',
  };

  const errors: Record<string, string> = {};

  const category = categories.find((item) => item.id === Number(values.category_id));
  if (!category) errors.category_id = 'Please choose a collection.';
  if (values.name.length < 2 || values.name.length > 160) errors.name = 'Name must be 2–160 characters.';
  if (!values.slug || values.slug.length > 180) errors.slug = 'Please provide a URL slug.';
  const price = Number(values.price);
  if (!Number.isFinite(price) || price <= 0) errors.price = 'Price must be greater than zero.';
  const stock = Math.max(0, Number(values.stock) || 0);
  if (values.stock === '' || Number(values.stock) < 0) errors.stock = 'Stock cannot be negative.';
  if (values.short_description.length > 255) {
    errors.short_description = 'Keep the short description under 255 characters.';
  }

  if (values.slug && !errors.slug) {
    const clash = await prisma.product.findFirst({
      where: { slug: values.slug, ...(isEdit ? { id: { not: productId } } : {}) },
      select: { id: true },
    });
    if (clash) errors.slug = 'That slug is already used by another product.';
  }

  // ---- variants
  const labels = formData.getAll('variant_label').map((value) => String(value).trim());
  const ids = formData.getAll('variant_id').map((value) => Number(value) || 0);
  const prices = formData.getAll('variant_price').map((value) => Number(value) || 0);
  const stocks = formData.getAll('variant_stock').map((value) => Math.max(0, Number(value) || 0));
  const defaultIndex = integer(formData, 'variant_default', -1);

  const submitted: VariantInput[] = [];
  const seen = new Set<string>();
  labels.forEach((label, index) => {
    if (!label) return;
    if (label.length > 80) errors.variants = 'Option names must be 80 characters or fewer.';
    const key = label.toLowerCase();
    if (seen.has(key)) errors.variants = `Every option needs its own name — “${label}” is used twice.`;
    seen.add(key);
    if (prices[index] <= 0) errors.variants = 'Every option needs a price greater than zero.';
    submitted.push({
      id: ids[index] ?? 0,
      label,
      price: Math.round(prices[index] * 100) / 100,
      stock: stocks[index] ?? 0,
      index,
    });
  });

  const validDefault = submitted.some((variant) => variant.index === defaultIndex)
    ? defaultIndex
    : submitted[0]?.index ?? -1;

  // ---- images
  let uploadedImage: string | null = null;
  const imageFile = formData.get('image');
  if (imageFile instanceof File && imageFile.size > 0 && !Object.keys(errors).length) {
    try {
      uploadedImage = await storeImage(imageFile);
    } catch (error) {
      errors.image = error instanceof Error ? error.message : 'The image could not be uploaded.';
    }
  }

  const galleryFiles = formData
    .getAll('gallery')
    .filter((value): value is File => value instanceof File && value.size > 0);
  if (galleryFiles.length > 6) errors.gallery = 'You can add up to 6 gallery images.';

  const galleryUploads: string[] = [];
  if (!Object.keys(errors).length && galleryFiles.length) {
    try {
      for (const file of galleryFiles) galleryUploads.push(await storeImage(file));
    } catch (error) {
      errors.gallery = error instanceof Error ? error.message : 'A gallery image could not be uploaded.';
    }
  }

  const attempt = (_prev.attempt ?? 0) + 1;

  if (Object.keys(errors).length) {
    return { errors, values, variants: submitted, defaultIndex: validDefault, attempt };
  }

  const details = {
    candle:
      category?.slug === 'candles'
        ? {
            scentProfile: values.scent_profile || null,
            topNotes: values.top_notes || null,
            heartNotes: values.heart_notes || null,
            baseNotes: values.base_notes || null,
            burnTime: values.burn_time || null,
            waxType: values.wax_type || null,
          }
        : null,
    mug:
      category?.slug === 'mugs'
        ? {
            design: values.mug_design || null,
            mugColor: values.mug_color || null,
            capacity: values.capacity || null,
            material: values.material || null,
            dishwasherSafe: values.dishwasher_safe === '1',
          }
        : null,
  };

  const data = {
    categoryId: category!.id,
    name: values.name,
    slug: values.slug,
    shortDescription: values.short_description || null,
    description: values.description || null,
    price,
    stock,
    scentFamily: values.scent_family || null,
    design: category?.slug === 'mugs' ? values.mug_design || null : values.design || null,
    status: values.status === 'inactive' ? ('inactive' as const) : ('active' as const),
    isFeatured: values.is_featured === '1',
    isBestSeller: values.is_best_seller === '1',
  };

  let savedId = productId;

  try {
    savedId = await prisma.$transaction(async (tx) => {
      let id = productId;

      if (isEdit) {
        await tx.product.update({
          where: { id },
          data: { ...data, ...(uploadedImage ? { image: uploadedImage } : {}) },
        });
      } else {
        const created = await tx.product.create({
          data: { ...data, image: uploadedImage },
        });
        id = created.id;
      }

      await tx.candleDetails.deleteMany({ where: { productId: id } });
      await tx.mugDetails.deleteMany({ where: { productId: id } });
      if (details.candle) {
        await tx.candleDetails.create({ data: { productId: id, ...details.candle } });
      }
      if (details.mug) {
        await tx.mugDetails.create({ data: { productId: id, ...details.mug } });
      }

      const keep: number[] = [];
      for (const [position, variant] of submitted.entries()) {
        const isDefault = variant.index === validDefault;
        if (variant.id > 0) {
          const updated = await tx.productVariant.updateMany({
            where: { id: variant.id, productId: id },
            data: {
              label: variant.label,
              price: variant.price,
              stock: variant.stock,
              isDefault,
              sortOrder: position + 1,
            },
          });
          if (updated.count) keep.push(variant.id);
        } else {
          const created = await tx.productVariant.create({
            data: {
              productId: id,
              label: variant.label,
              price: variant.price,
              stock: variant.stock,
              isDefault,
              sortOrder: position + 1,
            },
          });
          keep.push(created.id);
        }
      }

      if (isEdit) {
        const existing = await tx.productVariant.findMany({
          where: { productId: id },
          select: { id: true },
        });
        const remove = existing.map((row) => row.id).filter((variantId) => !keep.includes(variantId));
        if (remove.length) {
          await tx.productVariant.deleteMany({ where: { productId: id, id: { in: remove } } });
        }
      }

      if (galleryUploads.length) {
        const highest = await tx.productImage.aggregate({
          where: { productId: id },
          _max: { sortOrder: true },
        });
        let sortOrder = highest._max.sortOrder ?? 0;
        for (const image of galleryUploads) {
          sortOrder += 1;
          await tx.productImage.create({ data: { productId: id, image, sortOrder } });
        }
      }

      return id;
    });
  } catch {
    for (const image of galleryUploads) await removeStoredImage(image);
    if (uploadedImage) await removeStoredImage(uploadedImage);
    return {
      errors: { save: 'We could not save that product. Please check the values and try again.' },
      values,
      variants: submitted,
      defaultIndex: validDefault,
      attempt,
    };
  }

  revalidateTag('catalog');
  revalidatePath('/admin/products');
  revalidatePath('/admin/inventory');
  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath(`/admin/products/${savedId}`);
  redirect(`/admin/products/${savedId}?saved=product`);
}

export async function deleteGalleryImageAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = integer(formData, 'image_id');
  const productId = integer(formData, 'product_id');

  const image = await prisma.productImage.findUnique({ where: { id } });
  if (image && image.productId === productId) {
    await prisma.productImage.delete({ where: { id } });
    await removeStoredImage(image.image);
  }

  revalidatePath(`/admin/products/${productId}`);
  redirect(`/admin/products/${productId}?saved=gallery`);
}

export async function toggleProductArchiveAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const productId = integer(formData, 'product_id');
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) redirect('/admin/products?notice=missing');

  await prisma.product.update({
    where: { id: productId },
    data: { status: product.status === 'active' ? 'inactive' : 'active' },
  });

  revalidateTag('catalog');
  revalidatePath('/admin/products');
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath('/');
  redirect(`/admin/products/${productId}?saved=archive`);
}

export async function deleteProductAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const productId = integer(formData, 'product_id');
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { images: true },
  });
  if (!product) redirect('/admin/products?notice=missing');

  const ordered = await prisma.orderItem.count({ where: { productId } });
  if (ordered > 0) redirect(`/admin/products/${productId}?notice=ordered`);

  await prisma.product.delete({ where: { id: productId } });
  await removeStoredImage(product.image);
  for (const image of product.images) await removeStoredImage(image.image);

  revalidateTag('catalog');
  revalidatePath('/admin/products');
  revalidatePath('/');
  redirect('/admin/products?notice=deleted');
}

// ---------------------------------------------------------------------------
//  Reviews, messages and customers
// ---------------------------------------------------------------------------

export async function moderateReviewAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = integer(formData, 'review_id');
  const action = text(formData, 'intent');
  const filter = text(formData, 'filter') === 'approved' ? 'approved' : 'pending';

  if (id > 0 && action === 'approve') {
    await prisma.review.update({ where: { id }, data: { isApproved: true } });
  } else if (id > 0 && action === 'unapprove') {
    await prisma.review.update({ where: { id }, data: { isApproved: false } });
  } else if (id > 0 && action === 'delete') {
    await prisma.review.delete({ where: { id } });
  }

  revalidatePath('/admin/reviews');
  revalidatePath('/');
  redirect(`/admin/reviews?filter=${filter}&saved=${action}`);
}

export async function updateMessageAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = integer(formData, 'message_id');
  const action = text(formData, 'intent');
  const filter = text(formData, 'filter') === 'read' ? 'read' : 'unread';

  if (id > 0 && action === 'read') {
    const message = await prisma.contactMessage.findUnique({ where: { id }, select: { isRead: true } });
    if (message) await prisma.contactMessage.update({ where: { id }, data: { isRead: !message.isRead } });
  } else if (id > 0 && action === 'delete') {
    await prisma.contactMessage.delete({ where: { id } });
  }

  revalidatePath('/admin/messages');
  redirect(`/admin/messages?filter=${filter}&saved=${action}`);
}

export async function updateCustomerAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const userId = integer(formData, 'user_id');
  const action = text(formData, 'intent');
  const back = `/admin/customers?user_id=${userId}`;

  if (userId > 0 && action === 'notes') {
    const notes = text(formData, 'notes').slice(0, 1000);
    await prisma.user.updateMany({
      where: { id: userId, role: 'customer' },
      data: { adminNotes: notes || null },
    });
  } else if (userId > 0 && action === 'toggle_block') {
    const user = await prisma.user.findFirst({ where: { id: userId, role: 'customer' } });
    if (user) {
      await prisma.user.update({
        where: { id: userId },
        data: { status: user.status === 'blocked' ? 'active' : 'blocked' },
      });
    }
  }

  revalidatePath('/admin/customers');
  redirect(`${back}&saved=${action}`);
}
