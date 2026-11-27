import type { Metadata } from 'next';
import { PrivacyPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/privacy',
  title: 'Política de Privacidad — ZunifyImage',
  description: 'Cómo ZunifyImage mantiene tus fotos en tu dispositivo sin subidas y con espacios de herramientas aislados.',
});

export default function SpanishPrivacyPage() {
  return <PrivacyPageView locale="es" />;
}
