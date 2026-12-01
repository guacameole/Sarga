import type { Metadata, Viewport } from 'next';
import {
  JetBrains_Mono,
  Kalam,
  La_Belle_Aurore,
  Mrs_Saint_Delafield,
} from 'next/font/google';
import './globals.css';

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

const trikalaLetterFont = La_Belle_Aurore({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-trikala-letter',
  display: 'swap',
  adjustFontFallback: false,
});

const trikalaLatinFont = Mrs_Saint_Delafield({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-trikala-latin',
  display: 'swap',
  adjustFontFallback: false,
});

const trikalaDevaFont = Kalam({
  subsets: ['latin', 'devanagari'],
  weight: '400',
  variable: '--font-trikala-deva',
  display: 'swap',
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: ' ',
  description: '',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jetbrainsMono.variable} ${trikalaLetterFont.variable} ${trikalaLatinFont.variable} ${trikalaDevaFont.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
