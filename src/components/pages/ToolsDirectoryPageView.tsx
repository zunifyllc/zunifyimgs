import { getDictionary } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/types';
import { ToolsDirectoryClient } from '@/components/directory/ToolsDirectoryClient';
import { AdsterraSlot } from '@/components/ads/AdsterraSlot';
import { ConsentBanner } from '@/components/consent/ConsentBanner';

interface ToolsDirectoryPageViewProps {
  locale: Locale;
}

export function ToolsDirectoryPageView({ locale }: ToolsDirectoryPageViewProps) {
  const dict = getDictionary(locale);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="max-w-3xl space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          {dict.directory.heading}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">
          {dict.directory.subheading}
        </p>
      </div>

      {/* Consent-gated horizontal banner placement on eligible public directory */}
      <AdsterraSlot placement="horizontal" slotId="directory-top" />

      <div className="mt-8">
        <ToolsDirectoryClient locale={locale} />
      </div>

      {/* Single deduplicated native placement below directory */}
      <AdsterraSlot placement="native" slotId="directory-native" />

      <ConsentBanner locale={locale} />
    </div>
  );
}
