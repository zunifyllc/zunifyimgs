import { ArrowRight, Crop, Minimize2, RefreshCcw, Scaling, Shield, SlidersHorizontal } from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';
import { getLocalizedGuides } from '@/lib/guides/content';
import { buildHomeJsonLdGraph } from '@/lib/seo';
import { ToolsDirectoryClient } from '@/components/directory/ToolsDirectoryClient';
import { ConsentBanner } from '@/components/consent/ConsentBanner';
import { OnclickaSlot } from '@/components/ads/OnclickaSlot';
import { OnclickaManager } from '@/components/ads/OnclickaManager';

interface HomePageViewProps {
  locale: Locale;
}

export function HomePageView({ locale }: HomePageViewProps) {
  const dict = getDictionary(locale);
  const guides = getLocalizedGuides(locale);
  const jsonLd = buildHomeJsonLdGraph(locale);

  const entryCards = [
    {
      slug: 'image-converter',
      icon: RefreshCcw,
      primary: true,
      title: dict.home.entryConvert.title,
      desc: dict.home.entryConvert.desc,
      cta: dict.home.entryConvert.cta,
    },
    {
      slug: 'image-compressor',
      icon: Minimize2,
      primary: false,
      title: dict.home.entryCompress.title,
      desc: dict.home.entryCompress.desc,
      cta: dict.home.entryCompress.cta,
    },
    {
      slug: 'resize-image',
      icon: Scaling,
      primary: false,
      title: dict.home.entryResize.title,
      desc: dict.home.entryResize.desc,
      cta: dict.home.entryResize.cta,
    },
    {
      slug: 'crop-image',
      icon: Crop,
      primary: false,
      title: dict.home.entryCrop.title,
      desc: dict.home.entryCrop.desc,
      cta: dict.home.entryCrop.cta,
    },
    {
      slug: 'image-editor',
      icon: SlidersHorizontal,
      primary: false,
      title: dict.home.entryEditor.title,
      desc: dict.home.entryEditor.desc,
      cta: dict.home.entryEditor.cta,
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Above-the-fold Hero + Working Entry Points */}
      <section className="relative overflow-hidden border-b border-white/75 bg-white/55 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/50">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
          <div className="max-w-3xl space-y-4">
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12] dark:text-white">
              {dict.home.headline}
            </h1>
            <p className="text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              {dict.home.subheadline}
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-3.5 py-1.5 font-medium text-slate-800 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-200">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>{dict.home.privacySummary}</span>
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <strong className="font-semibold text-slate-800 dark:text-slate-200">
                {dict.home.acceptedFormatsLabel}:
              </strong>{' '}
              <span className="font-mono">{dict.home.acceptedFormatsValue}</span>
            </p>
          </div>

          {/* 5 Working Entry Points Above the Fold (Convert Primary + Unified Photo Editor) */}
          <div className="mt-8">
            <h2 className="sr-only">{dict.home.entryPointsHeading}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {entryCards.map((card) => {
                const Icon = card.icon;
                return (
                  /* Native <a> ensures full-document navigation into clean workspace */
                  <a
                    key={card.slug}
                    href={localePath(locale, `/tools/${card.slug}`)}
                    data-testid={`home-entry-${card.slug}`}
                    className={`group flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                      card.primary
                        ? 'border-sky-700 bg-sky-700 text-white hover:bg-sky-800 dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400'
                        : 'border-slate-200 bg-slate-50 text-slate-950 hover:border-sky-600 hover:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:hover:border-sky-400'
                    }`}
                  >
                    <div>
                      <Icon
                        className={`h-5 w-5 ${
                          card.primary
                            ? 'text-white dark:text-slate-950'
                            : 'text-sky-700 dark:text-sky-400'
                        }`}
                        aria-hidden="true"
                      />
                      <h3 className="mt-3 text-lg font-bold">{card.title}</h3>
                      <p
                        className={`mt-1.5 text-sm leading-relaxed ${
                          card.primary
                            ? 'text-sky-50 dark:text-slate-900'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {card.desc}
                      </p>
                    </div>
                    <span
                      className={`mt-5 inline-flex items-center gap-1.5 text-sm font-semibold ${
                        card.primary
                          ? 'text-white dark:text-slate-950'
                          : 'text-sky-700 dark:text-sky-400'
                      }`}
                    >
                      <span>{card.cta}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Placement 1: Wide horizontal banner below introduction (900x250 desktop / 728x90 tablet / 300x100 mobile) */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <OnclickaSlot placement="wide-horizontal" slotId="home-top" fullBleedMobile />
      </div>

      {/* Searchable Tools Directory Section (+ Placement 5 desktop sidebar on wide screens) */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              {dict.home.directoryHeading}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {dict.home.directorySubheading}
            </p>
          </div>
          <a
            href={localePath(locale, '/tools')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:underline dark:text-sky-400"
          >
            <span>{dict.home.viewAllTools}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>

        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
          <div className="min-w-0">
            <ToolsDirectoryClient locale={locale} compactLimit={12} />
          </div>
          <aside className="hidden xl:block">
            <div className="sticky top-6">
              <OnclickaSlot placement="sidebar-wide" slotId="home-sidebar" />
            </div>
          </aside>
        </div>

        {/* Placement 2: In-content rectangle after tool directory (300x250) */}
        <OnclickaSlot placement="in-content" slotId="home-after-directory" fullBleedMobile />
      </section>

      {/* How Local Processing Works + Privacy Architecture */}
      <section className="border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            {dict.home.howItWorksHeading}
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {dict.home.howItWorksSteps.map((item) => (
              <div key={item.step} className="space-y-2">
                <p className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-400">
                  {item.step}.
                </p>
                <h3 className="text-base font-semibold text-slate-950 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 border-t border-slate-200 pt-8 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-950 dark:text-white">
              {dict.home.privacyGuaranteeTitle}
            </h3>
            <ul className="mt-3 grid gap-3 text-sm text-slate-600 md:grid-cols-3 dark:text-slate-400">
              {dict.home.privacyGuaranteePoints.map((pt, idx) => (
                <li key={idx} className="leading-relaxed">
                  {pt}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Placement 3: Leaderboard between content sections (728x90 desktop/tablet) */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <OnclickaSlot placement="leaderboard" slotId="home-mid-leaderboard" fullBleedMobile />
      </div>

      {/* Practical Guides Section */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              {dict.home.guidesHeading}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {dict.home.guidesSubheading}
            </p>
          </div>
          <a
            href={localePath(locale, '/guides')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:underline dark:text-sky-400"
          >
            <span>{dict.home.viewAllGuides}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {guides.slice(0, 6).map((guide) => (
            <a
              key={guide.slug}
              href={localePath(locale, `/guides/${guide.slug}`)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-sky-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-400"
            >
              <div>
                <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {guide.readingMinutes} {dict.guides.readingTimeUnit}
                </p>
                <h3 className="mt-1.5 text-base font-semibold text-slate-950 group-hover:text-sky-700 dark:text-white dark:group-hover:text-sky-400">
                  {guide.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {guide.summary}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 dark:text-sky-400">
                <span>{dict.guides.readGuide}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </a>
          ))}
        </div>

        {/* Placement 4: Compact banner before footer (300x100) */}
        <OnclickaSlot placement="compact" slotId="home-bottom" fullBleedMobile />
      </section>

      <OnclickaManager />
      <ConsentBanner locale={locale} />
    </>
  );
}
