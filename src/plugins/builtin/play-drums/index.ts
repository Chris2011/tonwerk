import { defineComponent, h } from 'vue';
import { API_VERSION, type Plugin } from '@/plugin-api';
import DrumPads from './DrumPads.vue';
import { microphoneDrums, midiDrums } from './drums';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/**
 * Drums for play-along (Taktwerk, ADR-005): e-drums by MIDI (the General MIDI drum map), drum pads on the screen –
 * tapped, or struck with the keyboard – and the microphone (any drum on easy, kick/snare/cymbal by sound above). Hits
 * fall down drum lanes in the play-along view.
 */
export const playDrumsPlugin: Plugin = {
  manifest: {
    id: 'play-drums',
    name: 'play-drums.name',
    description: 'play-drums.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'taktwerk',
    permissions: ['midi', 'audio-input'],
    dependsOn: ['play-along'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'drum-kit', title: 'play-drums.terms.kit.title', text: 'play-drums.terms.kit.text' });
    const playAlong = ctx.services.get('playAlong');
    // drums themselves are not late: only how late the player hears the backing is taken off
    const latencyMs = () => {
      const context = ctx.services.get('audio').engine.context;
      return ((context.outputLatency || context.baseLatency || 0) as number) * 1000;
    };
    playAlong.registerAdapter(midiDrums(ctx.services.get('input').midi, playAlong.drumOf, latencyMs));
    playAlong.registerAdapter(
      microphoneDrums(ctx.services.get('input'), ctx.services.get('analysis'), () => {
        const { engine } = ctx.services.get('audio');
        void engine.resume();
        return engine.context;
      }),
    );
    playAlong.registerAdapter({
      id: 'play-drums.pads',
      title: 'play-drums.pads',
      lanes: ['drums'],
      // the pads report themselves while the view shows them
      start: async () => ({ stop: () => {} }),
      controls: defineComponent({
        props: { report: { type: Function, required: true } },
        setup: (props) => () => h(DrumPads, { report: props.report as never, drums: playAlong.drums, latencyMs }),
      }),
    });
  },
};
