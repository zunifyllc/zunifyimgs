import type { Metadata } from 'next';
import { ProfileView } from '@/components/account/ProfileView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/profile',
  title: 'Profile Settings — ZunifyImage',
  description: 'Manage your ZunifyImage profile details, avatar, and language or theme preferences.',
  indexable: false,
});

export default function ProfilePage() {
  return <ProfileView locale="en" />;
}
