import type { Metadata } from 'next';
import { AuthPageView } from '@/components/account/AuthPageView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/sign-up',
  title: 'Create account — ZunifyImage',
  description: 'Create a ZunifyImage account to save private images and reopen editable projects.',
  indexable: false,
});

export default function SignUpPage() {
  return <AuthPageView locale="en" mode="sign-up" />;
}
