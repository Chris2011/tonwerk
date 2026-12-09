import { shallowRef } from 'vue';
import { API_VERSION, persisted, type Disposable, type Plugin, type PluginContext, type Project } from '@/plugin-api';
import { createAdapters, type PlayAdapter } from './adapters';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { DRUMS, drumOf, type Drum } from './engine/targets';
import { microphoneInput, midiInput, type MicrophoneInput } from './pitchNotes';
import { VIEWS, type View } from './views';

export type { AdapterSession, AdapterStart, PitchPoint, PlayAdapter, PlayedInput } from './adapters';
export type { Drum } from './engine/targets';
export type { MicrophoneInput } from './pitchNotes';

/** A song another plugin hands to play-along, not from the library: a lesson's song. */
export interface GivenSong {
  /** Unique for the song, e.g. `learn-piano.c-to-g.song`: its practice settings are kept under it. */
  id: string;
  title: string;
  project: Project;
  /** Start in the wait mode (the song waits for each note) – for learners. */
  wait?: boolean;
  /** Where "back" leads (the lesson); without it, the library. */
  back?: string;
  /** Called when the song was played to its end (not for a loop). */
  onResult?(result: SongResult): void;
}

/** How a handed song went: the first player's score. */
export interface SongResult {
  points: number;
  /** Hits / notes, 0 … 1. */
  accuracy: number;
  /** The whole song's first track as written, at full tempo, without waiting for each note: scores that compare. */
  fair: boolean;
}

/** Play-along for other plugins: `ctx.services.get('playAlong')` – adapters register here (ADR-005). */
export interface PlayAlongService {
  /** Adds an instrument adapter; it goes away with the plugin that brought it. */
  registerAdapter(adapter: PlayAdapter): Disposable;
  adapters(): readonly PlayAdapter[];
  /** The drums play-along knows, in the order of their lanes. */
  drums: readonly Drum[];
  /** The drum a General MIDI drum note is played as (36 → kick), or undefined (other percussion). */
  drumOf(note: number): Drum | undefined;
  /**
   * An adapter for one voice by microphone – sung, blown, bowed: notes from the pitch, traced for the pitch line. It
   * listens with `ctx` – the adapter plugin's own, which asked for the microphone.
   */
  microphone(ctx: PluginContext, input: MicrophoneInput): PlayAdapter;
  /** An adapter for a MIDI instrument: every note pressed, on the page clock less the output latency – with the plugin's `ctx` (MIDI). */
  midi(ctx: PluginContext, adapter: Pick<PlayAdapter, 'id' | 'title' | 'lanes'>): PlayAdapter;
  /** Opens the play-along view with a song that is not in the library (kept while the app runs). */
  open(song: GivenSong): void;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    playAlong: PlayAlongService;
  }
}

/**
 * Play-along for every instrument (MASTERPLAN 7.5, ADR-005): the engine turns a song's tracks into targets in song
 * time and judges what instrument adapters report – hit (early or late), wrong, missed – and scores a run. The view
 * opens a song from the library: pick a track and an input, the notes fall, a run ends with its score.
 */
export const playAlongPlugin: Plugin = {
  manifest: {
    id: 'play-along',
    name: 'play-along.name',
    description: 'play-along.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['library', 'alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'wait-mode', title: 'play-along.terms.waitMode.title', text: 'play-along.terms.waitMode.text' });
    ctx.glossary.registerTerm({ id: 'note-highway', title: 'play-along.terms.highway.title', text: 'play-along.terms.highway.text' });
    ctx.glossary.registerTerm({ id: 'part-level', title: 'play-along.terms.level.title', text: 'play-along.terms.level.text' });
    ctx.glossary.registerTerm({ id: 'timing', title: 'play-along.terms.timing.title', text: 'play-along.terms.timing.text' });
    ctx.glossary.registerTerm({ id: 'band-mode', title: 'play-along.terms.band.title', text: 'play-along.terms.band.text' });
    const adapters = createAdapters();
    const view = persisted<View>(ctx.storage, 'view', 'falling', (v) => (VIEWS.includes(v) ? v : 'falling'));
    const given = shallowRef<GivenSong>();
    const heardLate = () => {
      const context = ctx.services.get('audio').engine.context;
      return ((context.outputLatency || context.baseLatency || 0) as number) * 1000;
    };
    const service: PlayAlongService = {
      registerAdapter: adapters.register,
      adapters: () => adapters.list,
      drums: DRUMS,
      drumOf,
      // the adapter plugin's context: the microphone and MIDI are its permissions, not play-along's
      microphone: (owner, input) => microphoneInput(owner, input),
      midi: (owner, adapter) => midiInput(owner.services.get('input').midi, heardLate, adapter),
      open(song) {
        given.value = song;
        ctx.ui.navigate(`/play-along/${encodeURIComponent(song.id)}`);
      },
    };
    ctx.services.provide('playAlong', service, {
      // a plugin's adapters are withdrawn with the plugin
      forPlugin: (_plugin, track) => ({ ...service, registerAdapter: (adapter) => track(adapters.register(adapter)) }),
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎮',
      color: '#e5484d',
      order: 50,
      title: 'play-along.name',
      description: 'play-along.tile',
      to: '/library',
    });
    ctx.services.get('library').registerOpener({
      id: 'play-along',
      title: 'play-along.open',
      kinds: ['tab', 'instrument'],
      open: (song) => ctx.ui.navigate(`/play-along/${song.id}`),
    });
    ctx.ui.registerRoute({
      path: '/play-along/:id',
      component: () => import('./PlayAlongView.vue'),
      props: { ctx, adapters, view, given },
    });
  },
};
