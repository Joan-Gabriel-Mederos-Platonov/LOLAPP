import './globals.css';
import { Barlow, Marcellus, Cinzel } from 'next/font/google';

const body = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-body' });
const brand = Cinzel({ subsets: ['latin'], weight: ['700', '900'], variable: '--font-brand' });
const head = Marcellus({ subsets: ['latin'], weight: '400', variable: '--font-head' });

export const metadata = { title: 'KBT · Estadísticas de League of Legends', description: 'Elos, winrates, campeones y duos del grupo KBT' };

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={`${body.variable} ${head.variable} ${brand.variable}`}>
      <body>{children}</body>
    </html>
  );
}
