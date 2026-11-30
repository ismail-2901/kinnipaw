import type { Metadata } from 'next';
import { Geist, Noto_Sans_Bengali } from 'next/font/google';
import { FloatingNav } from '@/components/layout/FloatingNav';
import { AppFooter } from '@/components/layout/AppFooter';
import './globals.css';

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
  display: 'swap',
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-bengali',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'KINNIPAW — One Platform. Every Animal. One Connected Ecosystem.',
  description:
    'Dedicated animal community, responsible care, adoption, lost-and-found, and rescue coordination ecosystem focused on Bangladesh.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${notoSansBengali.variable}`}>
      <body className="antialiased flex min-h-screen flex-col selection:bg-[#245B45]/20 selection:text-[#17211D]">
        <div className="liquid-ambient-bg" aria-hidden="true" />
        <FloatingNav />
        <div className="flex-1 flex flex-col">{children}</div>
        <AppFooter />
      </body>
    </html>
  );
}
