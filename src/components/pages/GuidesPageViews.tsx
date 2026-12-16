import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';
import { getLocalizedGuides, type GuideDefinition } from '@/lib/guides/content';
import { buildGuideJsonLd, buildGuidesDirectoryJsonLd } from '@/lib/seo';
import { OnclickaSlot } from '@/components/ads/OnclickaSlot';
import { NativeAdSlot } from '@/components/ads/NativeAdSlot';

export function GuidesIndexPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const guides = getLocalizedGuides(locale);
  const directoryJsonLd = buildGuidesDirectoryJsonLd(locale, guides);
  const firstGroup = guides.slice(0, 2);
  const restGroup = guides.slice(2);

  const renderCard = (guide: (typeof guides)[number]) => (
    <article
      key={guide.slug}
      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div>
        <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
          <span>
            {guide.readingMinutes} {dict.guides.readingTimeUnit}
          </span>
          <span aria-hidden="true"> · </span>
          <span>{guide.updatedAt}</span>
        </p>
        <h2 className="mt-2 text-xl font-bold text-slate-950 dark:text-white">
          <a
            href={localePath(locale, `/guides/${guide.slug}`)}
            className="hover:text-sky-700 dark:hover:text-sky-400"
          >
            {guide.title}
          </a>
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {guide.summary}
        </p>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs font-semibold dark:border-slate-800">
        <a
          href={localePath(locale, `/guides/${guide.slug}`)}
          className="inline-flex items-center gap-1 text-sky-700 hover:underline dark:text-sky-400"
        >
          <span>{dict.guides.readGuide}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
        {/* Full document navigation into isolated workspace */}
        <a
          href={localePath(locale, `/tools/${guide.matchingToolSlug}`)}
          className="text-slate-700 hover:text-sky-700 dark:text-slate-300 dark:hover:text-sky-400"
        >
          {guide.matchingToolLabel}
        </a>
      </div>
    </article>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(directoryJsonLd) }}
      />
      <div className="max-w-3xl space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          {dict.guides.heading}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">
          {dict.guides.subheading}
        </p>
      </div>

      {/* Placement 1: Wide horizontal banner below introduction */}
      <OnclickaSlot placement="wide-horizontal" slotId="guides-index-top" fullBleedMobile />

      <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_180px] xl:items-start">
        <div className="min-w-0 space-y-6">
          <div className="grid gap-5 md:grid-cols-2">{firstGroup.map(renderCard)}</div>

          {/* Placement 2: In-content rectangle between guide groups */}
          <OnclickaSlot placement="in-content" slotId="guides-index-mid" fullBleedMobile />

          {restGroup.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2">{restGroup.map(renderCard)}</div>
          )}
        </div>

        {/* Placement 5: Narrow desktop sidebar (160x600) */}
        <aside className="hidden xl:block">
          <div className="sticky top-6 space-y-6">
            <OnclickaSlot placement="sidebar-narrow" slotId="guides-index-sidebar" />
            <OnclickaSlot placement="sidebar-compact" slotId="guides-index-sidebar-compact" />
          </div>
        </aside>
      </div>

      {/* Placement 3: Leaderboard below guides body */}
      <OnclickaSlot placement="leaderboard" slotId="guides-index-leaderboard" fullBleedMobile />

      <NativeAdSlot slotId="guides-index-native" />
      <OnclickaSlot placement="compact" slotId="guides-index-bottom" fullBleedMobile />
    </div>
  );
}

export function GuideDetailPageView({
  locale,
  guide,
}: {
  locale: Locale;
  guide: GuideDefinition;
}) {
  const dict = getDictionary(locale);
  const title = guide.title[locale];
  const summary = guide.summary[locale];
  const keyRules = guide.keyRules[locale];
  const exampleTitle = guide.exampleTitle[locale];
  const exampleBody = guide.exampleBody[locale];
  const matchingToolLabel = guide.matchingToolLabel[locale];
  const relatedGuides = getLocalizedGuides(locale)
    .filter((item) => item.slug !== guide.slug)
    .slice(0, 3);

  const jsonLd = buildGuideJsonLd({
    locale,
    slug: guide.slug,
    title,
    description: guide.metaDescription[locale],
    dateModified: guide.updatedAt,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="grid gap-10 xl:grid-cols-12">
        <article className="min-w-0 space-y-8 xl:col-span-9">
          <div className="space-y-3">
            <a
              href={localePath(locale, '/guides')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.guides.backToGuides}</span>
            </a>

            <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              <span>
                {guide.readingMinutes} {dict.guides.readingTimeUnit}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{guide.updatedAt}</span>
            </p>

            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl dark:text-white">
              {title}
            </h1>
            <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
              {summary}
            </p>
          </div>

          {/* Placement 1: Leaderboard below article introduction (728x90 / 300x100) */}
          <OnclickaSlot
            placement="leaderboard"
            slotId={`guide-${guide.slug}-top`}
            fullBleedMobile
          />

          {/* Direct full-document CTA into the matching configured local tool */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-sky-200 bg-sky-50/70 p-5 dark:border-sky-900 dark:bg-sky-950/30">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {dict.workspace.localOnlyNotice}
            </p>
            <a
              href={localePath(locale, `/tools/${guide.matchingToolSlug}`)}
              data-testid="guide-open-tool-link"
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              <span>{matchingToolLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          {/* Key Rules */}
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-950 dark:text-white">
              {dict.guides.keyTakeaways}
            </h2>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {keyRules.map((rule, idx) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          </section>

          {/* Worked Example */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-2 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              {dict.guides.exampleHeading}
            </p>
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">{exampleTitle}</h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {exampleBody}
            </p>
          </section>

          {/* Placement 2: Rectangle between substantive sections (300x250) */}
          <OnclickaSlot
            placement="in-content"
            slotId={`guide-${guide.slug}-incontent`}
            fullBleedMobile
          />

          {/* Article Sections */}
          {guide.sections.map((section, idx) => (
            <section key={idx} className="space-y-3">
              <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                {section.heading[locale]}
              </h2>
              {section.paragraphs[locale].map((p, pIdx) => (
                <p
                  key={pIdx}
                  className="max-w-prose text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                >
                  {p}
                </p>
              ))}
            </section>
          ))}

          {/* Placement 3: Compact banner below article body (300x100) */}
          <OnclickaSlot
            placement="compact"
            slotId={`guide-${guide.slug}-after-body`}
            fullBleedMobile
          />
        </article>

        {/* Placement 5: Narrow desktop sidebar (160x600) beside long article */}
        <aside className="hidden xl:col-span-3 xl:block">
          <div className="sticky top-6 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {dict.guides.openMatchingTool}
              </p>
              <a
                href={localePath(locale, `/tools/${guide.matchingToolSlug}`)}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                <span>{matchingToolLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            <OnclickaSlot placement="sidebar-narrow" slotId={`guide-${guide.slug}-sidebar`} />
            <OnclickaSlot placement="sidebar-compact" slotId={`guide-${guide.slug}-sidebar-compact`} />
          </div>
        </aside>
      </div>

      {/* Placement 4: Wide banner before related guides (900x250 on full-width container) */}
      <OnclickaSlot
        placement="wide-horizontal"
        slotId={`guide-${guide.slug}-before-related`}
        fullBleedMobile
      />

      {/* Related Guides */}
      {relatedGuides.length > 0 && (
        <section className="mt-10 border-t border-slate-200 pt-8 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-950 dark:text-white">
            {dict.guides.heading}
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {relatedGuides.map((item) => (
              <a
                key={item.slug}
                href={localePath(locale, `/guides/${item.slug}`)}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-sky-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-400"
              >
                <span className="text-sm font-semibold text-slate-950 group-hover:text-sky-700 dark:text-white dark:group-hover:text-sky-400">
                  {item.title}
                </span>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 dark:text-sky-400">
                  <span>{dict.guides.readGuide}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      <NativeAdSlot slotId={`guide-${guide.slug}-native`} />
    </div>
  );
}
