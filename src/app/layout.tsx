import type { Metadata, Viewport } from 'next';
import { Baloo_2, Nunito, JetBrains_Mono } from 'next/font/google';
import './globals.css';

// Tipografía de LoroAPI: Baloo 2 en títulos y cifras, Nunito en el cuerpo, JetBrains Mono solo para datos de código.
const baloo = Baloo_2({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-baloo', display: 'swap' });
const nunito = Nunito({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-nunito', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-jetbrains', display: 'swap' });

export const metadata: Metadata = {
  title: 'Registro de Autos · AGP Representaciones',
  description: 'Asignación, inspección, entrega y revisión mensual de vehículos bajo norma ISO 9001:2015 para Grupo AGP',
  manifest: '/manifest.webmanifest',
  applicationName: 'Vehículos AGP',
  appleWebApp: { capable: true, title: 'Vehículos AGP', statusBarStyle: 'default' },
  icons: {
    icon: '/assets/branding/logo.png',
    apple: '/assets/branding/icon-192.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#f4f7fb',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${baloo.variable} ${nunito.variable} ${mono.variable}`}>
      <head>
        <link rel="stylesheet" href="/vendor/glass-sidebar.css" />
      </head>
      <body className="min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
