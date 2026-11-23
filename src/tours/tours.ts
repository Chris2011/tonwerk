import { shallowReactive, shallowRef } from 'vue';
import { contribute } from '@/shared/contributions';
import type { Disposable } from '@/shared/events';

/** One coach mark: what it points at and what it says. */
export interface TourStep {
  /** CSS selector of the element to point at, e.g. `[data-tour="tuner-start"]`; none = centred card. */
  target?: string;
  /** i18n keys (or plain text). */
  title: string;
  text: string;
}

/** A short guided tour, provided as data by the core or a plugin. */
export interface Tour {
  /** Unique, below the owner's id: `tuner.intro`. */
  id: string;
  /** Starts by itself the first time this page opens (exact path). */
  route?: string;
  steps: TourStep[];
}

export const tours = shallowReactive<Tour[]>([]);

export const registerTour = (tour: Tour): Disposable => contribute(tours, tour);

export const toursFor = (path: string): Tour[] => tours.filter((t) => t.route === path);

export const findTour = (id: string): Tour | undefined => tours.find((t) => t.id === id);

export interface ActiveTour {
  tour: Tour;
  index: number;
}

/**
 * Runs one tour at a time: next, back, close. Closing or finishing marks the tour as seen, so it does not
 * start by itself again. Pure state – the overlay shows it, `markSeen` stores it.
 */
export class TourRunner {
  readonly active = shallowRef<ActiveTour | null>(null);

  constructor(private readonly markSeen: (id: string) => void) {}

  start(tour: Tour): void {
    if (tour.steps.length) {
      this.active.value = { tour, index: 0 };
    }
  }

  next(): void {
    const current = this.active.value;
    if (!current) {
      return;
    }
    if (current.index + 1 < current.tour.steps.length) {
      this.active.value = { ...current, index: current.index + 1 };
    } else {
      this.close();
    }
  }

  back(): void {
    const current = this.active.value;
    if (current && current.index > 0) {
      this.active.value = { ...current, index: current.index - 1 };
    }
  }

  /** Done or skipped: either way the tour counts as seen. */
  close(): void {
    const current = this.active.value;
    if (current) {
      this.markSeen(current.tour.id);
      this.active.value = null;
    }
  }
}
