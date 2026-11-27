import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { RootShell } from '@/components/layout/RootShell';
import { siteConfig } from '@/lib/config';

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.canonicalOrigin),
  title: {
    default: `${siteConfig.brandName} — Herramientas de Imagen Todo en Uno`,
    template: `%s | ${siteConfig.brandName}`,
  },
  applicationName: siteConfig.brandName,
  authors: [{ name: siteConfig.publisher }],
  creator: siteConfig.publisher,
  publisher: siteConfig.publisher,
};

export default function SpanishRootLayout({ children }: { children: ReactNode }) {
  return <RootShell locale="es">{children}</RootShell>;
}
