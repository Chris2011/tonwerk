import { API_VERSION, AppError, persisted, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { DEFAULT_GOAL, GOALS, type Goal } from './week';

/**
 * My progress (MASTERPLAN 7.5c): a daily practice goal and an overview – minutes today and this week, streak,
 * points and how far each learning path is. Reads it all from the learning framework (`learnPath.stats()`);
 * the goal is its own, kept in the plugin storage and changed through `progress.setGoal`.
 */
export const progressPlugin: Plugin = {
  manifest: {
    id: 'progress',
    name: 'progress.name',
    description: 'progress.description',
    icon,
    version: '1.0.3',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['learn-path'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.help.registerGuide({
      id: 'progress.setGoal',
      title: 'progress.guides.setGoal.title',
      steps: [
        {
          route: '/progress',
          target: '[data-tour="progress-goal"]',
          title: 'progress.guides.setGoal.goal.title',
          text: 'progress.guides.setGoal.goal.text',
        },
      ],
    });
    for (const id of ['goal']) {
      ctx.help.registerFaq({ id: `progress.${id}`, question: `progress.faq.${id}.question`, answer: `progress.faq.${id}.answer` });
    }
    const goal = persisted<Goal>(ctx.storage, 'goal', DEFAULT_GOAL, (g) => (GOALS.includes(g) ? g : DEFAULT_GOAL));
    ctx.commands.register({
      id: 'progress.setGoal',
      title: 'progress.setGoal',
      palette: false,
      description: 'Sets the daily practice goal.',
      params: {
        type: 'object',
        properties: { minutes: { type: 'integer', enum: [5, 10, 15, 20], description: 'Minutes a day' } },
        required: ['minutes'],
      },
      run: (p: { minutes: number }) => {
        if (!GOALS.includes(p?.minutes as Goal)) {
          throw new AppError('progress.goal', 'Unknown daily goal', { minutes: String(p?.minutes) });
        }
        goal.value = p.minutes as Goal;
      },
    });
    ctx.ui.registerRoute({ path: '/progress', component: () => import('./ProgressView.vue'), props: { ctx, goal } });
    ctx.commands.register({ id: 'progress.open', title: 'progress.open', category: 'app', run: () => ctx.ui.navigate('/progress') });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '📈',
      color: '#7c66dc',
      order: 25,
      title: 'progress.tile.title',
      description: 'progress.tile.text',
      to: '/progress',
    });
  },
};
