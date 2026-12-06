import type { Metadata, Viewport } from 'next';
import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/filters.css';
import '../styles/map.css';
import '../styles/list.css';
import '../styles/mobile.css';

export const metadata: Metadata = {
  title: 'Peta Kejadian Kebakaran Kota Cirebon — DPKP',
  description: 'Dashboard pemetaan & analisis kejadian kebakaran DPKP Kota Cirebon',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" data-theme="light">
      <body>{children}</body>
    </html>
  );
}