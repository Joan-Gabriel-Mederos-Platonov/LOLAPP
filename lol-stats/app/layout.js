import './globals.css';
import { Barlow, Barlow_Condensed } from 'next/font/google';

const body = Barlow({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-body' });
const head = Barlow_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-head' });

export const metadata = { title: 'Estadísticas LoL del grupo', description: 'Elos, winrates, campeones y duos del grupo' };

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body className={`${body.variable} ${head.variable}`}>{children}</body>
    </html>
  );
}
