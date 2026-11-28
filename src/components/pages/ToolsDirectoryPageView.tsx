import { getDictionary } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/types';
import { ToolsDirectoryClient } from '@/components/directory/ToolsDirectoryClient';
import { AdsterraSlot } from '@/components/ads/AdsterraSlot';
import { AdsterraStandaloneScripts } from '@/components/ads/AdsterraStandaloneScripts';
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

      {/* Placement 1: Horizontal banner below introduction */}
      <AdsterraSlot placement="horizontal" slotId="directory-top" />

      <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_180px] xl:items-start">
        <div className="min-w-0">
          <ToolsDirectoryClient
            locale={locale}
            midSlot={
              /* Placement 2: Rectangle after the first content group */
              <AdsterraSlot placement="in-content" slotId="directory-mid" />
            }
          />
        </div>

        {/* Placement 5: Desktop sidebar on wide screens */}
        <aside className="hidden xl:block">
          <div className="sticky top-6">
            <AdsterraSlot placement="sidebar-tall" slotId="directory-sidebar" />
          </div>
        </aside>
      </div>

      {/* Placement 3: Single deduplicated native placement below directory */}
      <AdsterraSlot placement="native" slotId="directory-native" />

      {/* Placement 4: Horizontal banner before footer */}
      <AdsterraSlot placement="horizontal" slotId="directory-bottom" />

      <AdsterraStandaloneScripts />
      <ConsentBanner locale={locale} />
    </div>
  );
}
