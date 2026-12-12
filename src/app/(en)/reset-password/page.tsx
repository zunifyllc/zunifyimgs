import type { Metadata } from 'next';
import { AuthPageView } from '@/components/account/AuthPageView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/reset-password',
  title: 'Reset Password — ZunifyImage',
  description: 'Set a new password for your ZunifyImage account using your verification token.',
  indexable: false,
});

export default function ResetPasswordPage() {
  return <AuthPageView locale="en" mode="reset-password" />;
}
