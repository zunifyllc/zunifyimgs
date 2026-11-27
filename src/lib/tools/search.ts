import type { Locale } from '@/lib/i18n/types';
import type { LocalizedToolView, ToolCategory } from './types';
import { getLocalizedTools } from './registry';

function normalizeQuery(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function searchTools(
  locale: Locale,
  query: string,
  category: ToolCategory | 'all' = 'all'
): LocalizedToolView[] {
  const tools = getLocalizedTools(locale);
  const byCategory =
    category === 'all' ? tools : tools.filter((tool) => tool.category === category);

  const normalized = normalizeQuery(query);
  if (!normalized) {
    return byCategory;
  }

  const tokens = normalized.split(/\s+/).filter(Boolean);

  const scored = byCategory
    .map((tool) => {
      const haystack = normalizeQuery(
        [
          tool.name,
          tool.shortName,
          tool.description,
          tool.slug.replace(/-/g, ' '),
          tool.outputLabel,
          tool.acceptedInputs.join(' '),
          tool.searchAliases.join(' '),
        ].join(' ')
      );

      let score = 0;

      // Exact alias or full phrase match gets top score
      if (tool.searchAliases.some((a) => normalizeQuery(a) === normalized)) {
        score += 120;
      }
      if (normalizeQuery(tool.name).includes(normalized)) {
        score += 90;
      }
      if (haystack.includes(normalized)) {
        score += 60;
      }

      // Check all tokens match
      let matchedTokens = 0;
      for (const token of tokens) {
        if (haystack.includes(token)) {
          matchedTokens += 1;
          score += 20;
        }
      }

      if (matchedTokens < tokens.length && score < 60) {
        return { tool, score: 0 };
      }

      if (tool.featured) {
        score += 5;
      }

      return { tool, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((entry) => entry.tool);
}
