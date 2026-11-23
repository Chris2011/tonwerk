import type { ServiceMap } from '@/plugin-api';

type Tour = Parameters<ServiceMap['tours']['register']>[0];

/** First visit of the tuner: what to choose, where to start, how to read it. */
export const TUNER_TOUR: Tour = {
  id: 'tuner.intro',
  route: '/tuner',
  steps: [
    { target: '[data-tour="tuner-instrument"]', title: 'tuner.tour.instrument.title', text: 'tuner.tour.instrument.text' },
    { target: '[data-tour="tuner-strings"]', title: 'tuner.tour.strings.title', text: 'tuner.tour.strings.text' },
    { target: '[data-tour="tuner-start"]', title: 'tuner.tour.start.title', text: 'tuner.tour.start.text' },
    { target: '[data-tour="tuner-display"]', title: 'tuner.tour.display.title', text: 'tuner.tour.display.text' },
    { target: '[data-tour="tuner-options"]', title: 'tuner.tour.options.title', text: 'tuner.tour.options.text' },
  ],
};
