'use client';

import { useActionState, useRef, useState, useTransition } from 'react';
import { AlertTriangle, Check, Coffee, Flame, ImageOff, Plus, X } from 'lucide-react';
import {
  deleteGalleryImageAction,
  saveProductAction,
  type ProductFormState,
} from '@/lib/actions/admin';
import { productImageUrl } from '@/lib/format';

export type AdminCategory = { id: number; name: string; slug: string };

export type AdminProductFormData = {
  id: number;
  categoryId: number;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  price: string;
  stock: number;
  image: string | null;
  scentFamily: string | null;
  design: string | null;
  status: 'active' | 'inactive';
  isFeatured: boolean;
  isBestSeller: boolean;
  variants: { id: number; label: string; price: string; stock: number; isDefault: boolean }[];
  images: { id: number; image: string }[];
  candleDetails: {
    scentProfile: string | null;
    topNotes: string | null;
    heartNotes: string | null;
    baseNotes: string | null;
    burnTime: string | null;
    waxType: string | null;
  } | null;
  mugDetails: {
    design: string | null;
    mugColor: string | null;
    capacity: string | null;
    material: string | null;
    dishwasherSafe: boolean;
  } | null;
};

type Row = { key: string; id: number; label: string; price: string; stock: string };

const SCENT_FAMILIES = ['Fresh & Clean', 'Floral', 'Woody & Earthy', 'Sweet & Warm', 'Citrus', 'Ocean & Air'];

function buildInitialRows(
  product: AdminProductFormData | null,
  state?: ProductFormState,
): { rows: Row[]; defaultKey: string | null } {
  if (state?.attempt && state.variants) {
    const restored: Row[] = state.variants.map((variant, index) => ({
      key: variant.id > 0 ? `v${variant.id}` : `row-${index}`,
      id: variant.id,
      label: variant.label,
      price: String(variant.price),
      stock: String(variant.stock),
    }));
    const defaultRow =
      state.defaultIndex !== undefined && state.defaultIndex >= 0
        ? restored[state.defaultIndex]
        : restored[0];
    return { rows: restored, defaultKey: defaultRow?.key ?? null };
  }

  const rows: Row[] = (product?.variants ?? []).map((variant, index) => ({
    key: variant.id > 0 ? `v${variant.id}` : `row-${index}`,
    id: variant.id,
    label: variant.label,
    price: String(variant.price),
    stock: String(variant.stock),
  }));

  const defaultVariant = product?.variants.find((variant) => variant.isDefault) ?? product?.variants[0];
  let defaultKey: string | null = null;
  if (defaultVariant) {
    const index = product!.variants.findIndex((variant) => variant.id === defaultVariant.id);
    defaultKey = defaultVariant.id > 0 ? `v${defaultVariant.id}` : `row-${index}`;
  }

  return { rows, defaultKey };
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="error">{message}</p>;
}

export function ProductForm({
  categories,
  product,
}: {
  categories: AdminCategory[];
  product: AdminProductFormData | null;
}) {
  const isEdit = Boolean(product);
  const [state, formAction, pending] = useActionState<ProductFormState, FormData>(saveProductAction, {});

  const initial = buildInitialRows(product, state);
  const [rows, setRows] = useState<Row[]>(initial.rows);
  const [defaultKey, setDefaultKey] = useState<string | null>(initial.defaultKey);
  const newCounter = useRef(0);

  const [categoryId, setCategoryId] = useState(String(product?.categoryId ?? categories[0]?.id ?? 1));
  const selectedCategory = categories.find((category) => String(category.id) === categoryId)?.slug ?? 'candles';

  const [preview, setPreview] = useState(productImageUrl(product?.image ?? null));
  const [galleryPending, startGallery] = useTransition();
  const [attempt, setAttempt] = useState(state.attempt ?? 0);

  // React resets the form after a server action. When validation fails, rebuild
  // the option rows and category from what the admin submitted.
  if ((state.attempt ?? 0) !== attempt) {
    setAttempt(state.attempt ?? 0);
    const next = buildInitialRows(product, state);
    setRows(next.rows);
    setDefaultKey(next.defaultKey);
    setCategoryId(state.values?.category_id ?? String(product?.categoryId ?? categories[0]?.id ?? 1));
    setPreview(productImageUrl(product?.image ?? null));
    newCounter.current = 0;
  }

  const errors = state.errors ?? {};
  const submitted = state.values;
  const value = (key: string, fallback: string) => submitted?.[key] ?? fallback;
  const checked = (key: string, fallback: boolean) => (submitted ? submitted[key] === '1' : fallback);

  const candle = product?.candleDetails ?? null;
  const mug = product?.mugDetails ?? null;

  function addRow() {
    const key = `new-${newCounter.current++}`;
    setRows((current) => [...current, { key, id: 0, label: '', price: '', stock: '0' }]);
    setDefaultKey((current) => current ?? key);
  }

  function removeRow(key: string) {
    setRows((current) => current.filter((row) => row.key !== key));
    setDefaultKey((current) => (current === key ? null : current));
  }

  function removeGallery(imageId: number) {
    if (!product) return;
    if (!window.confirm('Delete this gallery image?')) return;
    const data = new FormData();
    data.set('image_id', String(imageId));
    data.set('product_id', String(product.id));
    startGallery(() => {
      void deleteGalleryImageAction(data);
    });
  }

  const handledErrors = ['save', 'variants', 'name', 'slug', 'short_description', 'price', 'stock', 'image', 'gallery'];
  const otherErrors = Object.entries(errors).filter(([key]) => !handledErrors.includes(key));

  return (
    <form key={state.attempt ?? 0} action={formAction} className="grid xl:grid-cols-12 gap-6 items-start" noValidate>
      {product ? <input type="hidden" name="product_id" value={product.id} /> : null}

      {errors.save ? (
        <div className="alert alert-error xl:col-span-12" role="alert">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <p>{errors.save}</p>
        </div>
      ) : null}
      {errors.variants ? (
        <div className="alert alert-error xl:col-span-12" role="alert">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <p>{errors.variants}</p>
        </div>
      ) : null}
      {otherErrors.length ? (
        <div className="alert alert-error xl:col-span-12" role="alert">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <ul className="space-y-1">
            {otherErrors.map(([key, message]) => (
              <li key={key}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="xl:col-span-7 space-y-6">
        <div className="card p-6">
          <h2 className="font-display text-lg">Basics</h2>

          <div className="field mt-6">
            <label className="label" htmlFor="category_id">
              Collection <span className="text-red-700">*</span>
            </label>
            <select
              id="category_id"
              name="category_id"
              className="select"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              required
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <p className="hint">Candles and mugs are stored separately — this decides which details apply.</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div className="field">
              <label className="label" htmlFor="name">
                Product name <span className="text-red-700">*</span>
              </label>
              <input
                id="name"
                name="name"
                className="input"
                required
                maxLength={160}
                defaultValue={value('name', product?.name ?? '')}
              />
              <FieldError message={errors.name} />
            </div>
            <div className="field">
              <label className="label" htmlFor="slug">
                URL slug
              </label>
              <input
                id="slug"
                name="slug"
                className="input"
                maxLength={180}
                defaultValue={value('slug', product?.slug ?? '')}
                placeholder="auto from the name"
              />
              <FieldError message={errors.slug} />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="short_description">
              Short description
            </label>
            <input
              id="short_description"
              name="short_description"
              className="input"
              maxLength={255}
              defaultValue={value('short_description', product?.shortDescription ?? '')}
              placeholder="One line shown on cards and search results"
            />
            <FieldError message={errors.short_description} />
          </div>

          <div className="field">
            <label className="label" htmlFor="description">
              Full story
            </label>
            <textarea
              id="description"
              name="description"
              className="textarea"
              rows={7}
              defaultValue={value('description', product?.description ?? '')}
              placeholder="Leave a blank line between paragraphs."
              suppressHydrationWarning
            />
          </div>
        </div>

        {selectedCategory === 'candles' ? (
          <div className="card p-6">
            <div className="flex items-center gap-2">
              <span className="grid place-items-center w-8 h-8 rounded-full bg-beige/60 text-coffee">
                <Flame className="w-4 h-4" />
              </span>
              <h2 className="font-display text-lg">Candle details</h2>
              <span className="badge bg-beige/60 text-navy border-beige ml-auto">Candles only</span>
            </div>

            <div className="field mt-6">
              <label className="label" htmlFor="scent_family">
                Scent family
              </label>
              <input
                id="scent_family"
                name="scent_family"
                className="input"
                maxLength={60}
                list="scent-families"
                defaultValue={value('scent_family', product?.scentFamily ?? '')}
                placeholder="Woody & Earthy"
              />
              <datalist id="scent-families">
                {SCENT_FAMILIES.map((family) => (
                  <option key={family} value={family} />
                ))}
              </datalist>
              <p className="hint">Used by the scent filter on the candles page.</p>
            </div>

            <div className="field">
              <label className="label" htmlFor="scent_profile">
                Scent profile
              </label>
              <textarea
                id="scent_profile"
                name="scent_profile"
                className="textarea"
                rows={3}
                defaultValue={value('scent_profile', candle?.scentProfile ?? '')}
                suppressHydrationWarning
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-5">
              <div className="field">
                <label className="label" htmlFor="top_notes">
                  Top notes
                </label>
                <input id="top_notes" name="top_notes" className="input" maxLength={255} defaultValue={value('top_notes', candle?.topNotes ?? '')} />
              </div>
              <div className="field">
                <label className="label" htmlFor="heart_notes">
                  Heart notes
                </label>
                <input
                  id="heart_notes"
                  name="heart_notes"
                  className="input"
                  maxLength={255}
                  defaultValue={value('heart_notes', candle?.heartNotes ?? '')}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="base_notes">
                  Base notes
                </label>
                <input
                  id="base_notes"
                  name="base_notes"
                  className="input"
                  maxLength={255}
                  defaultValue={value('base_notes', candle?.baseNotes ?? '')}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div className="field">
                <label className="label" htmlFor="burn_time">
                  Burn time
                </label>
                <input
                  id="burn_time"
                  name="burn_time"
                  className="input"
                  maxLength={80}
                  defaultValue={value('burn_time', candle?.burnTime ?? '')}
                  placeholder="45 hours"
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="wax_type">
                  Wax
                </label>
                <input
                  id="wax_type"
                  name="wax_type"
                  className="input"
                  maxLength={80}
                  defaultValue={value('wax_type', candle?.waxType ?? '')}
                  placeholder="Coconut-soy blend"
                />
              </div>
            </div>
          </div>
        ) : null}

        {selectedCategory === 'mugs' ? (
          <div className="card p-6">
            <div className="flex items-center gap-2">
              <span className="grid place-items-center w-8 h-8 rounded-full bg-blush/40 text-coffee">
                <Coffee className="w-4 h-4" />
              </span>
              <h2 className="font-display text-lg">Mug details</h2>
              <span className="badge bg-blush/40 text-navy border-blush ml-auto">Mugs only</span>
            </div>

            <div className="grid sm:grid-cols-2 gap-5 mt-6">
              <div className="field">
                <label className="label" htmlFor="mug_design">
                  Design
                </label>
                <input
                  id="mug_design"
                  name="mug_design"
                  className="input"
                  maxLength={60}
                  defaultValue={value('mug_design', mug?.design ?? product?.design ?? '')}
                  placeholder="Minimalist"
                />
                <p className="hint">Used by the design filter on the mugs page.</p>
              </div>
              <div className="field">
                <label className="label" htmlFor="mug_color">
                  Default colour
                </label>
                <input
                  id="mug_color"
                  name="mug_color"
                  className="input"
                  maxLength={60}
                  defaultValue={value('mug_color', mug?.mugColor ?? '')}
                  placeholder="Cream White"
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="capacity">
                  Capacity
                </label>
                <input
                  id="capacity"
                  name="capacity"
                  className="input"
                  maxLength={60}
                  defaultValue={value('capacity', mug?.capacity ?? '')}
                  placeholder="350 ml"
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="material">
                  Material
                </label>
                <input
                  id="material"
                  name="material"
                  className="input"
                  maxLength={80}
                  defaultValue={value('material', mug?.material ?? '')}
                  placeholder="Stoneware ceramic"
                />
              </div>
            </div>

            <label className="flex items-center gap-3 text-sm text-warmgray mt-5">
              <input
                type="checkbox"
                name="dishwasher_safe"
                value="1"
                className="checkbox"
                defaultChecked={checked('dishwasher_safe', mug?.dishwasherSafe ?? true)}
              />
              Dishwasher safe
            </label>
          </div>
        ) : null}
      </div>

      <aside className="xl:col-span-5 space-y-6">
        <div className="card p-6">
          <h2 className="font-display text-lg">Price &amp; stock</h2>

          <div className="grid grid-cols-2 gap-5 mt-6">
            <div className="field">
              <label className="label" htmlFor="price">
                Base price <span className="text-red-700">*</span>
              </label>
              <input
                id="price"
                name="price"
                className="input"
                required
                type="number"
                step="0.01"
                min="0"
                defaultValue={value('price', product?.price ?? '')}
              />
              <FieldError message={errors.price} />
            </div>
            <div className="field">
              <label className="label" htmlFor="stock">
                Stock <span className="text-red-700">*</span>
              </label>
              <input
                id="stock"
                name="stock"
                className="input"
                required
                type="number"
                min="0"
                step="1"
                defaultValue={value('stock', String(product?.stock ?? 0))}
              />
              <FieldError message={errors.stock} />
            </div>
          </div>
          <p className="hint">When options exist, each option&rsquo;s own stock is what customers can buy.</p>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg">Options</h2>
            <span className="text-xs text-warmgray/60">{rows.length} option(s)</span>
          </div>
          <p className="text-xs text-warmgray/60 mt-2">
            Candles: sizes such as 220 g. Mugs: colours such as Cream White. Each option has its own price and
            stock.
          </p>

          <div className="mt-5 overflow-x-auto">
            <div className="min-w-0 space-y-3">
              {rows.map((row, index) => (
                <div key={row.key} className="grid grid-cols-[1fr_5.5rem_4.5rem_3.5rem_2rem] gap-2 items-end">
                  <div className="field !mt-0">
                    <label className="label !text-[10px]">Name</label>
                    <input
                      name="variant_label"
                      className="input !py-2 text-sm"
                      defaultValue={row.label}
                      placeholder="220 g"
                    />
                    <input type="hidden" name="variant_id" value={row.id} />
                  </div>
                  <div className="field !mt-0">
                    <label className="label !text-[10px]">Price</label>
                    <input
                      name="variant_price"
                      className="input !py-2 text-sm"
                      type="number"
                      step="0.01"
                      min="0"
                      defaultValue={row.price}
                    />
                  </div>
                  <div className="field !mt-0">
                    <label className="label !text-[10px]">Stock</label>
                    <input
                      name="variant_stock"
                      className="input !py-2 text-sm"
                      type="number"
                      min="0"
                      step="1"
                      defaultValue={row.stock}
                    />
                  </div>
                  <div className="field !mt-0 text-center">
                    <span className="label !text-[10px] block">Default</span>
                    <label
                      className="inline-flex items-center justify-center h-[38px] cursor-pointer"
                      title="Preselect this option on the product page"
                    >
                      <input
                        type="radio"
                        name="variant_default"
                        value={index}
                        className="checkbox !w-auto"
                        checked={defaultKey === row.key}
                        onChange={() => setDefaultKey(row.key)}
                      />
                      <span className="sr-only">Make this option the default</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm !px-2"
                    onClick={() => removeRow(row.key)}
                    aria-label="Remove option"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <p className="hint mt-2">The default option is preselected when a customer opens the product page.</p>

          <button type="button" className="btn btn-outline btn-sm mt-4" onClick={addRow}>
            <Plus className="w-3.5 h-3.5" /> Add option
          </button>
        </div>

        <div className="card p-6">
          <h2 className="font-display text-lg">Main image</h2>
          <div className="mt-5 flex items-start gap-4">
            {preview ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={preview}
                alt=""
                className="w-24 h-24 rounded-xl border border-beige/70 bg-white object-contain p-2 shrink-0"
              />
            ) : (
              <span className="w-24 h-24 rounded-xl border border-beige/70 bg-ivory grid place-items-center text-warmgray/30 shrink-0">
                <ImageOff className="w-6 h-6" />
              </span>
            )}
            <div className="field !mt-0 flex-1">
              <label className="label" htmlFor="image">
                {isEdit ? 'Replace image' : 'Product image'}
              </label>
              <input
                id="image"
                name="image"
                type="file"
                accept="image/*"
                className="input !py-2 text-xs"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) setPreview(URL.createObjectURL(file));
                }}
              />
              <p className="hint">JPG, PNG, WEBP or GIF · max 2 MB</p>
              <FieldError message={errors.image} />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="font-display text-lg">Gallery</h2>
          {product?.images.length ? (
            <ul className="grid grid-cols-3 gap-3 mt-5">
              {product.images.map((image) => (
                <li key={image.id} className="relative group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={productImageUrl(image.image)}
                    alt=""
                    className="w-full h-20 rounded-lg border border-beige/70 bg-white object-contain p-1.5"
                    loading="lazy"
                  />
                  <button
                    type="button"
                    onClick={() => removeGallery(image.id)}
                    disabled={galleryPending}
                    className="absolute top-1 right-1 grid place-items-center w-6 h-6 rounded-full bg-navy text-ivory opacity-0 group-hover:opacity-100 transition disabled:opacity-50"
                    aria-label="Delete gallery image"
                    title="Delete"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="field mt-5">
            <label className="label" htmlFor="gallery">
              Add images
            </label>
            <input id="gallery" name="gallery" type="file" accept="image/*" multiple className="input !py-2 text-xs" />
            <p className="hint">Up to 6 extra views, shown as thumbnails on the details page.</p>
            <FieldError message={errors.gallery} />
          </div>
        </div>

        <div className="card p-6">
          <h2 className="font-display text-lg">Visibility</h2>
          <div className="mt-5 space-y-3">
            <label className="flex items-center gap-3 text-sm text-warmgray">
              <input
                type="checkbox"
                name="is_featured"
                value="1"
                className="checkbox"
                defaultChecked={checked('is_featured', product?.isFeatured ?? false)}
              />
              Feature on the homepage
            </label>
            <label className="flex items-center gap-3 text-sm text-warmgray">
              <input
                type="checkbox"
                name="is_best_seller"
                value="1"
                className="checkbox"
                defaultChecked={checked('is_best_seller', product?.isBestSeller ?? false)}
              />
              Mark as best seller
            </label>
            <div className="field !mt-4">
              <label className="label" htmlFor="status">
                Status
              </label>
              <select id="status" name="status" className="select" defaultValue={value('status', product?.status ?? 'active')}>
                <option value="active">Live in the storefront</option>
                <option value="inactive">Hidden (draft)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="card p-6 sticky bottom-6">
          <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
            <Check className="w-4 h-4" /> {pending ? 'Saving…' : isEdit ? 'Save changes' : 'Create product'}
          </button>
          <a href="/admin/products" className="btn btn-ghost btn-block btn-sm mt-2">
            Cancel
          </a>
        </div>
      </aside>
    </form>
  );
}
