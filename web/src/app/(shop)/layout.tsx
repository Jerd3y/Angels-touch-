import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { ScrollReveal } from '@/components/ScrollReveal';
import { getCurrentUser } from '@/lib/session';
import { cartCount } from '@/lib/cart';

export const dynamic = 'force-dynamic';

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [user, count] = await Promise.all([getCurrentUser(), cartCount()]);

  return (
    <>
      <SiteHeader
        user={user ? { fullName: user.fullName, role: user.role } : null}
        cartCount={count}
      />
      <ScrollReveal />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
