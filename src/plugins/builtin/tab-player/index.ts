import { defineComponent, h } from 'vue';
import { useRoute } from 'vue-router';
import { API_VERSION, AppError, persisted, toBase64, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { DISPLAYS, LAYOUTS, type Display, type Layout } from './playerSettings';
import { createPanels, type TabPlayerService } from './playerPanels';
import { createPlayerState } from './playerState';
import { createTrackMixer, type TrackState } from './trackMixer';

export type { NowPlaying, PlayerPanel, SoundingNote, TabPlayerService } from './playerPanels';

/**
 * The tab player (ADR-004): opens a song from the library and shows it with alphaTab – tab, notation or both,
 * page or endless layout – and plays it through alphaTab's SoundFont synth with a cursor; a tap on a bar jumps there.
 * alphaTab loads with the player's page, not with the app.
 */
export const tabPlayerPlugin: Plugin = {
  manifest: {
    id: 'tab-player',
    name: 'tab-player.name',
    description: 'tab-player.description',
    icon,
    version: '1.2.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'riffwerk',
    dependsOn: ['alphatab', 'library'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    for (const id of ['slow', 'noSound']) {
      ctx.help.registerFaq({ id: `tab-player.${id}`, question: `tab-player.faq.${id}.question`, answer: `tab-player.faq.${id}.answer` });
    }
    for (const term of ['notation', 'staff', 'loop', 'countIn', 'solo', 'sharp']) {
      ctx.glossary.registerTerm({ id: term, title: `tab-player.terms.${term}.title`, text: `tab-player.terms.${term}.text` });
    }
    const display = persisted<Display>(ctx.storage, 'display', 'tab', (v) => (v in DISPLAYS ? v : 'tab'));
    const layout = persisted<Layout>(ctx.storage, 'layout', 'page', (v) => (v in LAYOUTS ? v : 'page'));
    const lineNames = persisted(ctx.storage, 'lineNames', true);
    const noteNames = persisted(ctx.storage, 'noteNames', false);

    const mixer = createTrackMixer(ctx.storage);
    const panels = createPanels();
    const player = createPlayerState();
    const service: TabPlayerService = { registerPanel: panels.registerPanel };
    ctx.services.provide('tabPlayer', service, {
      // A plugin's panels are withdrawn with the plugin.
      forPlugin: (_plugin, track) => ({ registerPanel: (panel) => track(panels.registerPanel(panel)) }),
    });
    ctx.commands.register<{ song: string; track: number; change: Partial<TrackState> }, void>({
      id: 'tab-player.setTrack',
      title: 'tab-player.setTrack',
      palette: false,
      description: 'Hides, mutes, solos a track of a song or sets its volume; kept for the song.',
      params: {
        type: 'object',
        properties: {
          song: { type: 'string', description: 'Song id in the library' },
          track: { type: 'integer', minimum: 0, description: 'Track index' },
          change: {
            type: 'object',
            properties: {
              hidden: { type: 'boolean' },
              muted: { type: 'boolean' },
              solo: { type: 'boolean' },
              volume: { type: 'number', minimum: 0, maximum: 1 },
            },
          },
        },
        required: ['song', 'track', 'change'],
      },
      run: ({ song, track, change }) => mixer.set(song, track, change),
    });

    ctx.commands.register({
      id: 'tab-player.state',
      title: 'tab-player.state',
      palette: false,
      readOnly: true,
      description:
        'What the tab player is doing: the open song, playing or not, the bar and second, speed, loop, count-in, metronome and the tracks; open: false when no song is open.',
      run: () => player.read(),
    });
    ctx.commands.register({
      id: 'tab-player.screenshot',
      title: 'tab-player.screenshot',
      palette: false,
      readOnly: true,
      description:
        'A PNG of the sheet in the tab player, as it looks (black on white; at most 4096 px tall). MCP clients get it as an image. Needs a song open in the player.',
      run: async () => {
        const view = player.view();
        if (!view) {
          throw new AppError('tab-player.notOpen', 'No song is open in the tab player');
        }
        const { name, image } = await view.capture();
        return { name, type: 'image/png', base64: toBase64(await image.arrayBuffer()) };
      },
    });
    ctx.services.get('library').registerOpener({
      id: 'tab-player',
      title: 'tab-player.open',
      kinds: ['tab', 'instrument'],
      open: (song) => ctx.ui.navigate(`/tab-player/${song.id}`),
    });
    const props = { ctx, display, layout, mixer, lineNames, noteNames, panels: panels.panels, player };
    ctx.ui.registerRoute({
      path: '/tab-player/:id',
      // a player per song: going from one straight to the next starts anew
      component: async () => {
        const { default: view } = await import('./TabPlayerView.vue');
        return defineComponent(() => {
          const route = useRoute();
          return () => h(view, { ...props, key: String(route.params.id) });
        });
      },
    });
  },
};
