import { API_VERSION, AppError, type Plugin } from '@/plugin-api';
import { createEditor, EDITS, type Edit, type Editor } from './editor';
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
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
    permissions: ['audio-input'],
    // writes the files
    dependsOn: ['export-audio'],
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
