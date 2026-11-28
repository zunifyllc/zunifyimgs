import type { Metadata } from 'next';
import { AuthPageView } from '@/components/account/AuthPageView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/forgot-password',
  title: 'Reset password — ZunifyImage',
  description: 'Request or complete a password reset for your ZunifyImage account.',
  indexable: false,
});

export default function ForgotPasswordPage() {
  return <AuthPageView locale="en" mode="forgot-password" />;
}
