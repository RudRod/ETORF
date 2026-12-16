import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { PwaRegister } from '@/components/PwaRegister';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://etorf.vercel.app'),
  title: {
    default: 'ETORF — Easy Traceability of Online Received Funds',
    template: '%s | ETORF',
  },
  description:
    "ETORF trace et valide automatiquement vos paiements mobiles reçus. Reçu certifié par code QR. N'encaisse aucun fonds. Filiale de Nour Enterprises BJ.",
  applicationName: 'ETORF',
  authors: [{ name: 'Nour Enterprises BJ' }],
  creator: 'Nour Enterprises BJ',
  publisher: 'Nour Enterprises BJ',
  manifest: '/manifest.json',
  keywords: [
    'ETORF',
    'paiement mobile',
    'traçabilité',
    'Mobile Money',
    'MTN',
    'Moov',
    'Celtiis',
    'Wave',
    'Bénin',
    'reçu certifié',
    'code QR',
    'Nour Enterprises BJ',
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'fr_BJ',
    alternateLocale: ['en_US'],
    url: '/',
    siteName: 'ETORF',
    title: 'ETORF — Easy Traceability of Online Received Funds',
    description:
      "Tracez et validez automatiquement vos paiements mobiles reçus. Reçu certifié par code QR. Filiale de Nour Enterprises BJ.",
    images: [
      {
        url: '/logo_etorf.jpg',
        width: 1200,
        height: 630,
        alt: 'ETORF',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ETORF — Easy Traceability of Online Received Funds',
    description:
      "Tracez et validez automatiquement vos paiements mobiles reçus. Reçu certifié par code QR.",
    images: ['/logo_etorf.jpg'],
  },
  icons: {
    icon: '/favicon.ico',
    apple: '/logo_etorf.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'ETORF',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#0E7C66',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={inter.variable}>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="ETORF" />
      </head>
      <body className="min-h-screen bg-etorf-neutral-50 text-etorf-neutral-900 antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
