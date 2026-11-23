import type { Router } from 'vue-router';
import { provideService } from '@/plugin-host/serviceRegistry';
import type { useSettings } from '@/settings/settingsStore';
import type { Disposable } from '@/shared/events';
import { findTour, registerTour, TourRunner, toursFor, type Tour } from './tours';

/** Tours for plugins: `ctx.services.get('tours')`. A plugin's tours go away when the plugin is switched off. */
export interface ToursService {
  register(tour: Tour): Disposable;
  /** Starts a tour now (e.g. from a help button), seen or not. */
  start(id: string): void;
}

export type { Tour, TourStep } from './tours';

declare module '@/plugin-api' {
  interface ServiceMap {
    tours: ToursService;
  }
}

/** How long to wait for a page's elements before a tour starts anyway (lazy pages render a moment later). */
const WAIT_MS = 3000;

/** Resolves once `selector` matches, or after WAIT_MS. */
function whenPresent(selector: string | undefined): Promise<void> {
  const started = performance.now();
  return new Promise((resolve) => {
    const check = () => {
      if (!selector || document.querySelector(selector) || performance.now() - started > WAIT_MS) {
        resolve();
      } else {
        requestAnimationFrame(check);
      }
    };
    check();
  });
}

/**
 * Sets up tours: the runner, the "seen" list in the settings, the start of a page's tour the first time the
 * page opens, and the service plugins use.
 */
export function startTours(router: Router, settings: ReturnType<typeof useSettings>): TourRunner {
  const runner = new TourRunner((id) => {
    if (!settings.seenTours.includes(id)) {
      settings.seenTours = [...settings.seenTours, id];
    }
  });
  const startWhenReady = (tour: Tour, path: string) =>
    whenPresent(tour.steps[0]?.target).then(() => {
      // Only if the user is still on that page and nothing else is running.
      if (router.currentRoute.value.path === path && !runner.active.value) {
        runner.start(tour);
      }
    });

  router.afterEach((to) => {
    const tour = toursFor(to.path).find((t) => !settings.seenTours.includes(t.id));
    if (tour) {
      void startWhenReady(tour, to.path);
    }
  });

  const service: ToursService = {
    register: registerTour,
    start: (id) => {
      const tour = findTour(id);
      if (tour) {
        void startWhenReady(tour, router.currentRoute.value.path);
      }
    },
  };
  provideService('tours', service, {
    // A plugin's tours are withdrawn with the plugin.
    forPlugin: (_plugin, track) => ({ ...service, register: (tour) => track(registerTour(tour)) }),
  });
  return runner;
}
