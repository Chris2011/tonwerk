import { API_VERSION, type Plugin } from '@/plugin-api';
import ChoiceExercise from './ChoiceExercise.vue';
import de from './i18n/de.json';
import en from './i18n/en.json';
import { createLearner } from './learner';
import { learnPathOptions, learnPathService } from './learnPathService';

/**
 * The learning game (MASTERPLAN 7.5b): the framework only. Packages bring paths of units as data and their
 * exercise types through the service `learnPath`; this plugin shows the paths, plays the units and keeps
 * points, the daily streak and the weak items. Built in: the exercise type `choice`.
 */
export const learnPathPlugin: Plugin = {
  manifest: {
    id: 'learn-path',
    name: 'learn-path.name',
    description: 'learn-path.description',
    version: '0.1.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.services.provide('learnPath', learnPathService, learnPathOptions);
    ctx.services.get('learnPath').registerExerciseType({ id: 'choice', component: ChoiceExercise });
    const learner = createLearner(ctx);
    ctx.ui.registerRoute({ path: '/learn-path', component: () => import('./LearnPathView.vue'), props: { learner } });
    ctx.ui.registerRoute({ path: '/learn-path/:path/:unit', component: () => import('./UnitView.vue'), props: { learner } });
    ctx.commands.register({ id: 'learn-path.open', title: 'learn-path.open', category: 'app', run: () => ctx.ui.navigate('/learn-path') });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎓',
      color: '#0090ff',
      order: 20,
      title: 'learn-path.tile.title',
      description: 'learn-path.tile.text',
      to: '/learn-path',
    });
  },
};
