import { API_VERSION, AppError, GM_DRUMS, PPQ, songParts, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { arrange, beatIn, beatsOf, change, hasFills, nameOf, type BeatClip } from './song';
import { BEATS, notesOf, type DrumNote } from './steps';

/** A beat tapped into a grid of steps. It is a clip of notes on a drum track, so the studio, the mixer and the export know it. */
export const beatMakerPlugin: Plugin = {
  manifest: {
    id: 'beat-maker',
    name: 'beat-maker.name',
    description: 'beat-maker.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.ui.registerRoute({ path: '/beat-maker', component: () => import('./BeatStartView.vue'), props: { ctx } });
    ctx.ui.registerRoute({ path: '/beat-maker/:clipId', component: () => import('./BeatView.vue'), props: { ctx } });
    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
    ctx.commands.register({
      id: 'beat-maker.new',
      title: 'beat-maker.new',
      category: 'app',
      run: () => ctx.ui.navigate('/beat-maker'),
    });
    ctx.commands.register({
      id: 'beat-maker.open',
      title: 'beat-maker.open',
      palette: false,
      description: 'Opens a clip of notes on a drum track in the grid of the beat maker.',
      params: { type: 'object', properties: { clipId: { type: 'string' } }, required: ['clipId'] },
      run: (p: { clipId: string }) => ctx.ui.navigate(`/beat-maker/${encodeURIComponent(String(p?.clipId))}`),
    });
    ctx.commands.register({
      id: 'beat-maker.add',
      title: 'beat-maker.add',
      palette: false,
      undoable: true,
      description:
        'Puts a drum track with one bar of a beat – `rock`, `hiphop`, `house` or `empty` – at the start of the open song; a song without tracks takes its tempo too. Returns the id of the clip.',
      params: {
        type: 'object',
        properties: { beat: { type: 'string', enum: BEATS.map((b) => b.id) } },
        required: ['beat'],
      },
      run: async (p: { beat: string }) => {
        const beat = BEATS.find((b) => b.id === p?.beat);
        if (!beat) {
          throw new AppError('beat-maker.unknown', 'A beat: rock, hiphop, house or empty');
        }
        if (!ctx.project.get().tracks.length) {
          await run('project.setTempo', { bpm: beat.bpm });
        }
        const trackId = await run<string>('track.add', { kind: 'instrument', name: 'Beat' });
        await run('track.set', { id: trackId, instrumentId: GM_DRUMS });
        return run<string>('noteClip.add', { trackId, startTick: 0, lengthTicks: PPQ * 4, notes: notesOf(beat) });
      },
    });
    const { store } = ctx.services.get('audio');
    const parts = () => songParts(ctx.project.get(), (id) => store.info(id));
    /** A clip as it goes back into the song: changed by hand now, so nobody plays it anew. */
    const plain = ({ id, name, startTick, lengthTicks, notes }: BeatClip) => ({ id, name, startTick, lengthTicks, notes });
    /** The drum track a clip lies on. */
    function trackOf(clipId: string) {
      for (const track of ctx.project.get().tracks) {
        if (track.kind === 'instrument' && track.clips.some((c) => c.id === clipId)) {
          return { trackId: track.id, clips: track.clips as readonly BeatClip[] };
        }
      }
      throw new AppError('clip.notFound', 'Clip not found', { id: String(clipId) });
    }
    ctx.commands.register({
      id: 'beat-maker.change',
      title: 'beat-maker.open',
      palette: false,
      undoable: true,
      description:
        'Changes the notes of a beat (ticks from the clip start, 960 a quarter note), and with it every clip of its track that plays the same beat, cut ends and fills too.',
      params: {
        type: 'object',
        properties: {
          clipId: { type: 'string' },
          notes: { type: 'array', items: { type: 'object' } },
          lengthTicks: { type: 'number', minimum: 1 },
        },
        required: ['clipId', 'notes'],
      },
      run: async (p: { clipId: string; notes: DrumNote[]; lengthTicks?: number }) => {
        const { trackId, clips } = trackOf(p?.clipId);
        const length = p.lengthTicks ?? clips.find((c) => c.id === p.clipId)!.lengthTicks;
        const breaks = (await parts()).map((part) => part.startTick);
        await run('noteClip.setAll', { trackId, clips: change(clips, p.clipId, p.notes, length, breaks).map(plain) });
      },
    });
    ctx.commands.register({
      id: 'beat-maker.through',
      title: 'beat-maker.song.through',
      palette: false,
      undoable: true,
      description:
        'Plays a beat through the whole song, as long as its other tracks (16 bars without any); parts that have another beat keep it. `fills`: the last half bar before each new part leads on to it (default).',
      params: { type: 'object', properties: { clipId: { type: 'string' }, fills: { type: 'boolean' } }, required: ['clipId'] },
      run: async (p: { clipId: string; fills?: boolean }) => {
        const { trackId, clips } = trackOf(p?.clipId);
        const beats = beatsOf(clips);
        const named = (name: string) => beats.find((b) => nameOf(b) === name);
        const open = clips.find((c) => c.id === p.clipId)!;
        const laid = (await parts()).map((part, i, all) => ({
          ...part,
          beat: named(beatIn(clips, part) ?? nameOf(open)) ?? open,
          fill: p.fills !== false && i < all.length - 1,
        }));
        await run('noteClip.setAll', { trackId, clips: arrange(clips, laid, p.clipId).map(plain) });
      },
    });
    ctx.commands.register({
      id: 'beat-maker.part',
      title: 'beat-maker.song.part',
      palette: false,
      undoable: true,
      description:
        'Gives the part of the song that begins at `startTick` (a section, or eight bars) another beat by its name – A, B, C –, or none without `beat`. A name not there yet becomes a copy of the beat of `clipId`, to change. Returns the id of a clip with the beat.',
      params: {
        type: 'object',
        properties: { clipId: { type: 'string' }, startTick: { type: 'number', minimum: 0 }, beat: { type: 'string' } },
        required: ['clipId', 'startTick'],
      },
      run: async (p: { clipId: string; startTick: number; beat?: string }) => {
        const { trackId, clips } = trackOf(p?.clipId);
        const all = await parts();
        const at = all.findIndex((part) => part.startTick === p.startTick);
        if (at < 0) {
          throw new AppError('beat-maker.noPart', 'No part of the song begins there');
        }
        const beats = beatsOf(clips);
        const open = clips.find((c) => c.id === p.clipId)!;
        const source = beats.find((b) => nameOf(b) === nameOf(open)) ?? open;
        const beat = p.beat ? (beats.find((b) => nameOf(b) === p.beat) ?? { ...source, name: p.beat }) : undefined;
        const next = arrange(clips, [{ ...all[at]!, beat, fill: hasFills(clips) && at < all.length - 1 }], p.clipId);
        if (!next.length) {
          throw new AppError('beat-maker.last', 'One part keeps a beat');
        }
        const ids = await run<string[]>('noteClip.setAll', { trackId, clips: next.map(plain) });
        const shown = beatsOf(next).find((b) => nameOf(b) === p.beat);
        return shown ? ids[next.indexOf(shown)] : p.clipId;
      },
    });
    ctx.glossary.registerTerm({ id: 'fill', title: 'beat-maker.terms.fill.title', text: 'beat-maker.terms.fill.text' });
    ctx.glossary.registerTerm({ id: 'step-sequencer', title: 'beat-maker.terms.steps.title', text: 'beat-maker.terms.steps.text' });
    ctx.glossary.registerTerm({ id: 'swing', title: 'beat-maker.terms.swing.title', text: 'beat-maker.terms.swing.text' });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🥁',
      color: '#f76b15',
      order: 62,
      main: true,
      title: 'beat-maker.new',
      description: 'beat-maker.tile',
      to: '/beat-maker',
    });
  },
};
