'use client';

import { useState } from 'react';
import { computeInitialsFromName } from '@/lib/cloud/validation';

interface UserAvatarProps {
  name?: string | null;
  email: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export function UserAvatar({ name, email, avatarUrl, size = 'md' }: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const initials = computeInitialsFromName(name, email);

  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 text-[11px]'
      : size === 'lg'
        ? 'h-16 w-16 text-lg'
        : 'h-10 w-10 text-xs';

  const canRenderImg = Boolean(avatarUrl && failedSrc !== avatarUrl);

  if (canRenderImg && avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name || email}
        onError={() => setFailedSrc(avatarUrl)}
        className={`${sizeClass} shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full bg-sky-700 font-bold tracking-tight text-white dark:bg-sky-500 dark:text-slate-950`}
    >
      {initials}
    </span>
  );
}
