import { API_VERSION, AppError, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { BPM_RANGE, createMetronomeController, type MetronomeController } from './metronomeController';

let metronome: MetronomeController | undefined;

/**
 * Metronome page for every instrument (the click itself is the audio service's): tempo, beats per bar,
 * tap tempo, lights in time with the click. Its commands work from the palette too.
 */
export const metronomePlugin: Plugin = {
  manifest: {
    id: 'metronome-ui',
    name: 'metronome-ui.name',
    description: 'metronome-ui.description',
    icon,
    version: '1.0.4',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.help.registerGuide({
      id: 'metronome-ui.findTempo',
      title: 'metronome-ui.guides.findTempo.title',
      steps: [
        {
          route: '/metronome-ui',
          target: '[data-tour="metronome-tap"]',
          title: 'metronome-ui.guides.findTempo.tap.title',
          text: 'metronome-ui.guides.findTempo.tap.text',
        },
        {
          route: '/metronome-ui',
          target: '[data-tour="metronome-toggle"]',
          title: 'metronome-ui.guides.findTempo.start.title',
          text: 'metronome-ui.guides.findTempo.start.text',
        },
      ],
    });
    for (const id of ['tempo']) {
      ctx.help.registerFaq({
        id: `metronome-ui.${id}`,
        question: `metronome-ui.faq.${id}.question`,
        answer: `metronome-ui.faq.${id}.answer`,
      });
    }
    const controller = createMetronomeController(ctx);
    metronome = controller;
    ctx.ui.registerRoute({
      path: '/metronome-ui',
      component: () => import('./MetronomeView.vue'),
      props: { metronome: controller, settings: ctx.services.get('settings') },
    });
    ctx.glossary.registerTerm({ id: 'bpm', title: 'metronome-ui.terms.bpm.title', text: 'metronome-ui.terms.bpm.text' });
    ctx.glossary.registerTerm({ id: 'tap-tempo', title: 'metronome-ui.terms.tap.title', text: 'metronome-ui.terms.tap.text' });
    ctx.commands.register({
      id: 'metronome-ui.open',
      title: 'metronome-ui.open',
      category: 'app',
      run: () => ctx.ui.navigate('/metronome-ui'),
    });
    ctx.commands.register({ id: 'metronome-ui.toggle', title: 'metronome-ui.toggle', category: 'app', run: () => controller.toggle() });
    ctx.commands.register({
      id: 'metronome-ui.setTempo',
      title: 'metronome-ui.setTempo',
      palette: false,
      description: 'Sets the metronome tempo.',
      params: {
        type: 'object',
        properties: { bpm: { type: 'number', minimum: 30, maximum: 250, description: 'Beats per minute' } },
        required: ['bpm'],
      },
      run: (p: { bpm: number }) => {
        if (!(p?.bpm >= BPM_RANGE.min && p.bpm <= BPM_RANGE.max)) {
          throw new AppError('metronome-ui.tempo', 'Tempo outside 30–250 BPM', { bpm: String(p?.bpm) });
        }
        controller.setBpm(p.bpm);
      },
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '⏱️',
      color: '#0d9488',
      order: 15,
      main: true,
      title: 'metronome-ui.tile.title',
      description: 'metronome-ui.tile.text',
      to: '/metronome-ui',
    });
  },
  deactivate() {
    // Switched off: the click stops with it.
    metronome?.disposable.dispose();
    metronome = undefined;
  },
};
