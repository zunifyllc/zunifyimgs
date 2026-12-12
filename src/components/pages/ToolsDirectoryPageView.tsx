import { getDictionary } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/types';
import { ToolsDirectoryClient } from '@/components/directory/ToolsDirectoryClient';
import { OnclickaSlot } from '@/components/ads/OnclickaSlot';
import { OnclickaManager } from '@/components/ads/OnclickaManager';
import { ConsentBanner } from '@/components/consent/ConsentBanner';
import { buildToolsDirectoryJsonLd } from '@/lib/seo';

interface ToolsDirectoryPageViewProps {
  locale: Locale;
}

export function ToolsDirectoryPageView({ locale }: ToolsDirectoryPageViewProps) {
  const dict = getDictionary(locale);
  const jsonLd = buildToolsDirectoryJsonLd(locale);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="max-w-3xl space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          {dict.directory.heading}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">
          {dict.directory.subheading}
        </p>
      </div>

      {/* Placement 1: Wide horizontal banner below introduction (900x250 / 728x90 / 300x100) */}
      <OnclickaSlot placement="wide-horizontal" slotId="directory-top" fullBleedMobile />

      <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
        <div className="min-w-0">
          <ToolsDirectoryClient
            locale={locale}
            midSlot={
              /* Placement 2: Rectangle between tool groups (300x250) */
              <OnclickaSlot placement="in-content" slotId="directory-mid" fullBleedMobile />
            }
          />
        </div>

        {/* Placement 5: Wide desktop sidebar (300x600) */}
        <aside className="hidden xl:block">
          <div className="sticky top-6">
            <OnclickaSlot placement="sidebar-wide" slotId="directory-sidebar" />
          </div>
        </aside>
      </div>

      {/* Placement 3: Leaderboard below directory (728x90) */}
      <OnclickaSlot placement="leaderboard" slotId="directory-leaderboard" fullBleedMobile />

      {/* Placement 4: Compact horizontal banner before footer (300x100) */}
      <OnclickaSlot placement="compact" slotId="directory-bottom" fullBleedMobile />

      <OnclickaManager />
      <ConsentBanner locale={locale} />
    </div>
  );
}
