import { describe, expect, it } from 'vitest';
import type { FaqEntry, Tour } from '@/plugin-api';
import { pageHelp, RECENT_MS } from '@/plugins/builtin/avatar-guide/pageHelp';

const faq = (id: string, pluginId: string): FaqEntry => ({ id, question: id, answer: id, pluginId, pluginName: pluginId });
const FAQ = [faq('a', 'tuner'), faq('b', 'library'), faq('c', 'tuner'), faq('d', 'tuner'), faq('e', 'tuner')];
const TOURS: Tour[] = [{ id: 'tuner.intro', route: '/tuner', steps: [] }];
const NOW = 1_000_000;
const page = { path: '/tuner', pluginId: 'tuner' };

describe('pageHelp', () => {
  it('offers the page tour and at most three questions from the page plugin’s FAQ', () => {
    const help = pageHelp(page, { slips: [], tours: TOURS, faq: FAQ, now: NOW });
    expect(help).toEqual({ error: undefined, tour: 'tuner.intro', struggling: false, faq: [FAQ[0], FAQ[2], FAQ[3]] });
  });

  it('has no FAQ on a core page and no tour where there is none', () => {
    const help = pageHelp({ path: '/' }, { slips: [], tours: [], faq: FAQ, now: NOW });
    expect(help.faq).toEqual([]);
    expect(help.tour).toBeUndefined();
  });

  it('explains the last recent error, and forgets old ones', () => {
    const slips = [
      { text: 'old', at: NOW - RECENT_MS - 1, path: '/tuner' },
      { text: 'new', at: NOW - 1000, path: '/library' },
    ];
    expect(pageHelp(page, { slips, tours: TOURS, faq: [], now: NOW }).error).toBe('new');
    expect(pageHelp(page, { slips: slips.slice(0, 1), tours: TOURS, faq: [], now: NOW }).error).toBeUndefined();
  });

  it('offers the tour first after two recent errors on this page', () => {
    const slip = { text: 'x', at: NOW - 1000, path: '/tuner' };
    expect(pageHelp(page, { slips: [slip], tours: TOURS, faq: [], now: NOW }).struggling).toBe(false);
    expect(pageHelp(page, { slips: [slip, slip], tours: TOURS, faq: [], now: NOW }).struggling).toBe(true);
    expect(pageHelp(page, { slips: [slip, slip], tours: [], faq: [], now: NOW }).struggling).toBe(false);
    const elsewhere = { ...slip, path: '/library' };
    expect(pageHelp(page, { slips: [slip, elsewhere], tours: TOURS, faq: [], now: NOW }).struggling).toBe(false);
  });
});
