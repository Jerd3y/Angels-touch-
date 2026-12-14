'use client';

import { useState } from 'react';
import { productImageUrl } from '@/lib/format';

export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const gallery = images.length ? images : ['placeholder.svg'];
  const activeSrc = productImageUrl(gallery[active]);
  // Real photos fill the frame; drawn illustrations keep their margins.
  const activeIsPhoto = /\.(jpe?g|png|webp|gif)(\?|$)/i.test(activeSrc);

  return (
    <div>
      <figure className="relative overflow-hidden rounded-xl border border-beige/90 bg-gradient-to-br from-cream to-ivory shadow-soft">
        <div className="aspect-square">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeSrc}
            alt={alt}
            className={activeIsPhoto ? 'h-full w-full object-cover' : 'h-full w-full object-contain p-6 sm:p-10'}
          />
        </div>
        <span className="absolute left-4 top-4 badge border-beige/80 bg-cream/90 text-coffee backdrop-blur-sm">
          Angel&rsquo;s Touch
        </span>
      </figure>
      {gallery.length > 1 ? (
        <div className="no-scrollbar mt-4 flex items-center gap-3 overflow-x-auto">
          {gallery.map((image, index) => (
            <button
              key={`${image}-${index}`}
              type="button"
              className={`h-[4.5rem] w-[4.5rem] shrink-0 overflow-hidden rounded-lg border bg-cream p-1 transition sm:h-20 sm:w-20 ${
                index === active ? 'border-navy shadow-soft' : 'border-beige/70 hover:border-coffee'
              }`}
              onClick={() => setActive(index)}
              aria-label={`View image ${index + 1} of ${gallery.length}`}
              aria-pressed={index === active}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={productImageUrl(image)}
                alt={`${alt} thumbnail ${index + 1}`}
                className="h-full w-full object-contain"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
