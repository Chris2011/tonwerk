import { API_VERSION, type Plugin } from '@/plugin-api';
import { exportAudio, type ExportOptions } from './exportAudio';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** The open song as WAV files: the mix, and a file for each track if wanted. */
export const exportAudioPlugin: Plugin = {
  manifest: {
    id: 'export-audio',
    name: 'export-audio.name',
    description: 'export-audio.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'wav', title: 'export-audio.terms.wav.title', text: 'export-audio.terms.wav.text' });
    ctx.glossary.registerTerm({ id: 'bit-depth', title: 'export-audio.terms.bits.title', text: 'export-audio.terms.bits.text' });
    ctx.glossary.registerTerm({ id: 'lufs', title: 'export-audio.terms.lufs.title', text: 'export-audio.terms.lufs.text' });
    ctx.glossary.registerTerm({ id: 'true-peak', title: 'export-audio.terms.truePeak.title', text: 'export-audio.terms.truePeak.text' });
    ctx.ui.registerRoute({ path: '/export-audio', component: () => import('./ExportView.vue'), props: { ctx } });
    ctx.commands.register({
      id: 'export-audio.open',
      title: 'export-audio.open',
      category: 'project',
      run: () => ctx.ui.navigate('/export-audio'),
    });
    ctx.commands.register({
      id: 'export-audio.wav',
      title: 'export-audio.wav',
      palette: false,
      // a download happens in the browser, not for a program that asked
      remote: false,
      description:
        'Downloads the open song as WAV: 16, 24 or 32 (float) bits; with `stems` a file for each track too; with `target` the mix brought to that loudness (LUFS), its peaks under −1 dBTP. Returns the loudness of the mix as exported.',
      params: {
        type: 'object',
        properties: {
          bits: { type: 'integer', enum: [16, 24, 32] },
          stems: { type: 'boolean' },
          target: { type: 'number', minimum: -36, maximum: -5, description: 'LUFS, e.g. −14 for streaming' },
        },
        required: ['bits'],
      },
      run: (p: ExportOptions) =>
        exportAudio(ctx, {
          bits: [16, 24, 32].includes(p?.bits) ? p.bits : 24,
          stems: !!p?.stems,
          target: typeof p?.target === 'number' && p.target >= -36 && p.target <= -5 ? p.target : undefined,
        }),
    });
  },
};
