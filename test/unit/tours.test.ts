import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import type { useSettings } from '@/settings/settingsStore';
import { startTours } from '@/tours/startTours';
import { registerTour, TourRunner, toursFor, type Tour } from '@/tours/tours';

const tour: Tour = {
  id: 'demo.intro',
  route: '/demo',
  steps: [
    { title: 'one', text: 'a' },
    { title: 'two', text: 'b' },
  ],
};

describe('tours', () => {
  it('walks forward and back, and marks the tour seen when it ends', () => {
    const seen: string[] = [];
    const runner = new TourRunner((id) => seen.push(id));
    runner.start(tour);
    expect(runner.active.value?.index).toBe(0);
    runner.back(); // nothing before the first step
    expect(runner.active.value?.index).toBe(0);
    runner.next();
    expect(runner.active.value?.index).toBe(1);
    runner.back();
    runner.next();
    runner.next(); // past the last step: done
    expect(runner.active.value).toBeNull();
    expect(seen).toEqual(['demo.intro']);
  });

  it('skipping also counts as seen; an empty tour does not start', () => {
    const seen: string[] = [];
    const runner = new TourRunner((id) => seen.push(id));
    runner.start({ id: 'empty', steps: [] });
    expect(runner.active.value).toBeNull();
    runner.start(tour);
    runner.close();
    expect(seen).toEqual(['demo.intro']);
  });

  it('finds the tours of a page; a registration can be withdrawn', () => {
    const registration = registerTour(tour);
    expect(toursFor('/demo').map((t) => t.id)).toEqual(['demo.intro']);
    registration.dispose();
    expect(toursFor('/demo')).toEqual([]);
  });

  it('ends a page tour when its page is left, but not a guide that leads across pages', async () => {
    const page = { template: '<p />' };
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ['/', '/demo', '/other'].map((path) => ({ path, component: page })),
    });
    const settings = { seenTours: [] as string[] };
    const runner = startTours(router, settings as unknown as ReturnType<typeof useSettings>);

    await router.push('/demo');
    runner.start(tour);
    await router.push('/demo?string=1'); // still the same page
    expect(runner.active.value).not.toBeNull();
    await router.push('/other');
    expect(runner.active.value).toBeNull();
    expect(settings.seenTours).toEqual(['demo.intro']);

    runner.start({ id: 'demo.guide', title: 'How to', steps: [{ route: '/other', title: 'one', text: 'a' }] });
    await router.push('/');
    expect(runner.active.value?.tour.id).toBe('demo.guide');
  });
});
