import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Mafia Online', description: 'بازی آنلاین مافیا' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="fa" dir="rtl"><body>{children}</body></html>; }
