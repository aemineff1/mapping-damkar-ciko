import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { DASHBOARD_CONFIG } from '@/lib/config';
import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/filters.css';
import '../styles/map.css';
import '../styles/list.css';
import '../styles/stats.css';
import '../styles/mobile.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Peta Kejadian Kebakaran Kota Cirebon — DPKP',
  description: 'Dashboard pemetaan & analisis kejadian kebakaran DPKP Kota Cirebon',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

/**
 * Dijalankan sebelum render pertama agar tema tidak berkedip.
 * Urutan: pilihan tersimpan → preferensi sistem (prefers-color-scheme) → default config.
 */
const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement,t=null;try{t=localStorage.getItem('damkar-theme')}catch(e){}if(t!=='light'&&t!=='dark'){t=window.matchMedia?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):${JSON.stringify(
  DASHBOARD_CONFIG.defaultTheme
)}}d.setAttribute('data-theme',t)})();`;

/**
 * Dijalankan sebelum render pertama agar pilihan bahasa (ID/EN) tidak berkedip.
 */
const LANG_INIT_SCRIPT = `(function(){var l=null;try{l=localStorage.getItem('damkar-lang')}catch(e){}if(l==='en'||l==='id'){document.documentElement.setAttribute('lang',l)}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      data-theme="light"
      className={plusJakartaSans.variable}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: LANG_INIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
