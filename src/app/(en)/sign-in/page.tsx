import type { Metadata } from 'next';
import { AuthPageView } from '@/components/account/AuthPageView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/sign-in',
  title: 'Sign in — ZunifyImage',
  description: 'Sign in to your ZunifyImage account to open your private images and saved projects.',
  indexable: false,
});

export default function SignInPage() {
  return <AuthPageView locale="en" mode="sign-in" />;
}
