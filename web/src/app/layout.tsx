import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: "Angel's Touch — Scented Candles & Ceramic Mugs",
    template: "%s | Angel's Touch",
  },
  description:
    'Hand-poured scented candles and aesthetic ceramic mugs made to brighten your everyday moments. Every Light Has a Purpose.',
  icons: { icon: '/images/logo.svg' },
};

export const viewport: Viewport = {
  themeColor: '#20364D',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400&display=swap"
        />
      </head>
      <body className="bg-ivory text-navy antialiased">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
