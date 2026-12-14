import Link from 'next/link';
import { PackageX } from 'lucide-react';

export default function NotFound() {
  return (
    <section className="shell py-24 text-center">
      <span className="mx-auto grid place-items-center w-20 h-20 rounded-full bg-ivory text-coffee">
        <PackageX className="w-8 h-8" aria-hidden="true" />
      </span>
      <p className="eyebrow mt-7">404</p>
      <h1 className="font-display text-3xl mt-3">We could not find that page</h1>
      <p className="lede mt-4 max-w-md mx-auto">
        The link may be old, or the page may have moved. Browse the collections or head back home.
      </p>
      <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className="btn btn-primary">Back home</Link>
        <Link href="/candles" className="btn btn-outline">Shop candles</Link>
      </div>
    </section>
  );
}
