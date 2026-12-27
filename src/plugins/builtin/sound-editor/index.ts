import { API_VERSION, AppError, type Plugin } from '@/plugin-api';
import { CHANGES, type Change } from './change';
import { createEditor, EDITS, type Edit, type Editor } from './editor';
import type { EditedSound } from './pieces';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

let editor: Editor | undefined;

/** One recording opened or made, cut and saved, without tracks or a song around it. */
export const soundEditorPlugin: Plugin = {
  manifest: {
    id: 'sound-editor',
    name: 'sound-editor.name',
    description: 'sound-editor.description',
    icon,
    version: '1.3.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
    permissions: ['audio-input'],
    // the first changes the sound, the second writes the files
    dependsOn: ['audio-tools', 'export-audio'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const own = createEditor(ctx);
    editor = own;
    ctx.ui.registerRoute({ path: '/sound-editor', component: () => import('./SoundEditorView.vue'), props: { ctx, editor: own } });
    ctx.commands.register({
      id: 'sound-editor.open',
      title: 'sound-editor.open',
      category: 'app',
      run: () => ctx.ui.navigate('/sound-editor'),
    });
    ctx.commands.register({
      id: 'sound-editor.open-file',
      title: 'sound-editor.openFile',
      palette: false,
      remote: false,
      run: (p: { file: File }) => {
        if (!(p?.file instanceof File)) {
          throw new AppError('sound-editor.cannotRead', 'No file given', { name: '' });
        }
        return own.open(p.file);
      },
    });
    ctx.commands.register({
      id: 'sound-editor.open-sound',
      title: 'sound-editor.openFile',
      palette: false,
      // for plugins that read a file of their own: the recordings are in the audio store already
      remote: false,
      run: (sound: EditedSound) => own.openSound(sound),
    });
    ctx.commands.register({
      id: 'sound-editor.record',
      title: 'sound-editor.record',
      palette: false,
      // the microphone opens for the person in front of it only
      remote: false,
      run: () => (own.state.value === 'recording' ? own.stopRecording() : own.record(ctx.i18n.t('sound-editor.recording'))),
    });
    ctx.commands.register({
      id: 'sound-editor.edit',
      title: 'sound-editor.edit',
      palette: false,
      description:
        'Changes the sound open in the sound editor: `delete` a part, `keep` only it, make it `silence`, `copy` it, `paste` the copy at `from` or in place of the part; `undo` and `redo`. The part is `from` … `to` in seconds, or what is marked. Returns the length in seconds.',
      params: {
        type: 'object',
        properties: { what: { type: 'string', enum: EDITS }, from: { type: 'number', minimum: 0 }, to: { type: 'number', minimum: 0 } },
        required: ['what'],
      },
      run: async (p: { what: Edit; from?: number; to?: number }) => {
        if (!EDITS.includes(p?.what)) {
          throw new AppError('sound-editor.nothing', `One of ${EDITS.join(', ')}`);
        }
        const rate = own.sound.value?.sampleRate ?? 1;
        if (typeof p.from === 'number') {
          own.mark(p.from * rate, (typeof p.to === 'number' ? p.to : p.from) * rate);
        }
        await own.edit(p.what);
        return own.length.value / rate;
      },
    });
    ctx.commands.register({
      id: 'sound-editor.change',
      title: 'sound-editor.change',
      palette: false,
      description:
        'Changes how the sound open in the sound editor sounds: `gain` by `amount` dB (−24 … 24), `fadeIn`, `fadeOut`, `normalise` to a peak of `amount` dB (default −1), `reverse`, `tempo` at `amount` percent of its speed (50 … 200), `pitch` by `amount` semitones (−12 … 12), `pauses` quieter than `amount` dB (default −50) made short, `tune` sung notes by `amount` 0 … 1 (default 1), `denoise` steady noise up to `amount` dB quieter (default 12). The part is `from` … `to` in seconds, or what is marked, or everything. Returns the length in seconds.',
      params: {
        type: 'object',
        properties: {
          how: { type: 'string', enum: CHANGES },
          amount: { type: 'number' },
          from: { type: 'number', minimum: 0 },
          to: { type: 'number', minimum: 0 },
        },
        required: ['how'],
      },
      run: async (p: { how: Change; amount?: number; from?: number; to?: number }) => {
        if (!CHANGES.includes(p?.how)) {
          throw new AppError('sound-editor.invalid', `One of ${CHANGES.join(', ')}`);
        }
        const rate = own.sound.value?.sampleRate ?? 1;
        if (typeof p.from === 'number' && typeof p.to === 'number') {
          own.mark(p.from * rate, p.to * rate);
        }
        await own.alter(p.how, typeof p.amount === 'number' ? p.amount : undefined);
        return own.length.value / rate;
      },
    });
    ctx.commands.register({
      id: 'sound-editor.noise',
      title: 'sound-editor.noise.learn',
      palette: false,
      description:
        'Learns the noise that `denoise` takes out from the part `from` … `to` in seconds, which should be only noise; without them from what is marked, and with nothing marked the noise is forgotten: `denoise` then finds it by itself.',
      params: { type: 'object', properties: { from: { type: 'number', minimum: 0 }, to: { type: 'number', minimum: 0 } } },
      run: (p?: { from?: number; to?: number }) => {
        const rate = own.sound.value?.sampleRate ?? 1;
        if (typeof p?.from === 'number' && typeof p.to === 'number') {
          own.mark(p.from * rate, p.to * rate);
        }
        own.learnNoise();
        return !!own.noise.value;
      },
    });
    ctx.commands.register({
      id: 'sound-editor.studio',
      title: 'sound-editor.studio',
      palette: false,
      description: 'Puts the sound on a track of its own in the studio: in a new song, or with `into: "open"` in the open one.',
      params: { type: 'object', properties: { into: { type: 'string', enum: ['new', 'open'] } } },
      run: async (p?: { into?: string }) => {
        const clip = await own.clip();
        if (p?.into !== 'open') {
          await execute('project.new', { title: clip.name });
        }
        await execute('studio.addRecording', { ...clip, startTick: 0 });
        await ctx.ui.navigate('/studio/song');
      },
    });
    async function execute(id: string, params: object): Promise<void> {
      const result = await ctx.commands.execute(id, params);
      if (!result.ok) {
        throw result.error;
      }
    }
    ctx.commands.register({ id: 'sound-editor.play', title: 'sound-editor.play', palette: false, run: () => void own.play().catch(tell) });
    ctx.commands.register({ id: 'sound-editor.stop', title: 'sound-editor.stop', palette: false, run: () => own.playback.stop() });
    ctx.commands.register({
      id: 'sound-editor.save',
      title: 'sound-editor.save',
      palette: false,
      remote: false,
      run: async (p: { format?: string; bits?: number; quality?: string }) => {
        const service = ctx.services.get('audioExport');
        const format = (await service.formats()).find((f) => f === p?.format) ?? 'wav';
        const bits = p?.bits === 16 || p?.bits === 32 ? p.bits : 24;
        const quality = (['small', 'best'] as const).find((q) => q === p?.quality) ?? 'good';
        const { clipped } = await own.save((samples, rate, name) => service.save(samples, rate, name, { format, bits, quality }));
        ctx.ui.toast({ kind: clipped ? 'info' : 'success', text: clipped ? 'sound-editor.clipped' : 'sound-editor.saved' });
      },
    });
    function tell(error: unknown): void {
      ctx.ui.toast({ kind: 'error', text: error instanceof AppError ? `errors.${error.code}` : 'errors.command.failed' });
    }
    ctx.glossary.registerTerm({
      id: 'zero-crossing',
      title: 'sound-editor.terms.zeroCrossing.title',
      text: 'sound-editor.terms.zeroCrossing.text',
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '✂️',
      color: '#0588f0',
      order: 64,
      title: 'sound-editor.tile.title',
      description: 'sound-editor.tile.text',
      to: '/sound-editor',
    });
  },
  deactivate() {
    editor?.dispose();
    editor = undefined;
  },
};
