import type { FaqEntry, Tour } from '@/plugin-api';

/** An error the app showed: its text, when, and on which page. */
export interface Slip {
  text: string;
  at: number;
  path: string;
}

/** How long Taktilo can still explain an error. */
export const RECENT_MS = 2 * 60_000;
/** This many errors on one page within RECENT_MS: he offers the page's tour. */
export const STRUGGLE = 2;
/** At most this many questions from the page's FAQ. */
const FAQ_LIMIT = 3;

export interface PageHelp {
  /** The last error, while recent. */
  error?: string;
  /** The page's tour, if it has one. */
  tour?: string;
  /** Several errors on this page lately: offer the tour first. */
  struggling: boolean;
  /** Questions from the FAQ of the page's plugin. */
  faq: FaqEntry[];
}

/** What Taktilo can offer on the open page: its tour, its FAQ, and help with what just went wrong. */
export function pageHelp(
  page: { path: string; pluginId?: string },
  { slips, tours, faq, now }: { slips: readonly Slip[]; tours: readonly Tour[]; faq: readonly FaqEntry[]; now: number },
): PageHelp {
  const recent = slips.filter((s) => now - s.at < RECENT_MS);
  const tour = tours[0]?.id;
  return {
    error: recent.at(-1)?.text,
    tour,
    struggling: !!tour && recent.filter((s) => s.path === page.path).length >= STRUGGLE,
    faq: page.pluginId ? faq.filter((e) => e.pluginId === page.pluginId).slice(0, FAQ_LIMIT) : [],
  };
}
