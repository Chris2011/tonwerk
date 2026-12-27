import { API_VERSION, AppError, type Plugin } from '@/plugin-api';
import { canOpus, QUALITIES } from './lossy';
import { exportAudio, saveSound, type ExportOptions } from './exportAudio';
import type { AudioFormat } from './wav';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

const FORMATS: AudioFormat[] = ['wav', 'flac', 'mp3', 'ogg', 'opus'];

/** Sounds as files, for other plugins: `ctx.services.get('audioExport')`. */
export interface AudioExportService {
  /** The formats this browser can write. */
  formats(): Promise<AudioFormat[]>;
  /** Downloads a sound under a name (without an ending). `clipped`: samples cut off at full scale. */
  save: typeof saveSound;
}
declare module '@/plugin-api' {
  interface ServiceMap {
    audioExport: AudioExportService;
  }
}

/** The open song as WAV, FLAC, MP3, OGG or Opus files: the mix, and a file for each track if wanted. */
export const exportAudioPlugin: Plugin = {
  manifest: {
    id: 'export-audio',
    name: 'export-audio.name',
    description: 'export-audio.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'wav', title: 'export-audio.terms.wav.title', text: 'export-audio.terms.wav.text' });
    ctx.glossary.registerTerm({ id: 'flac', title: 'export-audio.terms.flac.title', text: 'export-audio.terms.flac.text' });
    for (const id of ['mp3', 'ogg', 'opus']) {
      ctx.glossary.registerTerm({ id, title: `export-audio.terms.${id}.title`, text: `export-audio.terms.${id}.text` });
    }
    ctx.glossary.registerTerm({ id: 'bit-depth', title: 'export-audio.terms.bits.title', text: 'export-audio.terms.bits.text' });
    ctx.glossary.registerTerm({ id: 'lufs', title: 'export-audio.terms.lufs.title', text: 'export-audio.terms.lufs.text' });
    ctx.glossary.registerTerm({ id: 'true-peak', title: 'export-audio.terms.truePeak.title', text: 'export-audio.terms.truePeak.text' });
    ctx.ui.registerRoute({ path: '/export-audio', component: () => import('./ExportView.vue'), props: { ctx } });
    ctx.services.provide('audioExport', {
      formats: async () => ((await canOpus()) ? FORMATS : FORMATS.filter((f) => f !== 'opus')),
      save: saveSound,
    });
    ctx.commands.register({
      id: 'export-audio.open',
      title: 'export-audio.open',
      category: 'project',
      run: () => ctx.ui.navigate('/export-audio'),
    });
    ctx.commands.register({
      id: 'export-audio.save',
      title: 'export-audio.save',
      palette: false,
      // a download happens in the browser, not for a program that asked
      remote: false,
      description:
        'Downloads the open song as `wav` (16, 24 or 32 float bits) or `flac` (16 or 24), or small as `mp3`, `ogg` (Vorbis) or `opus` (where the browser can) in a `quality`: all of it or a `part`; with `stems` a file for each track too; with `target` the mix brought to that loudness (LUFS), its peaks under −1 dBTP. Returns the loudness of the mix as exported.',
      params: {
        type: 'object',
        properties: {
          format: { type: 'string', enum: FORMATS },
          bits: { type: 'integer', enum: [16, 24, 32], description: 'For wav and flac' },
          quality: { type: 'string', enum: [...QUALITIES], description: 'For mp3, ogg and opus' },
          stems: { type: 'boolean' },
          target: { type: 'number', minimum: -36, maximum: -5, description: 'LUFS, e.g. −14 for streaming' },
          part: {
            type: 'object',
            properties: { startTick: { type: 'number', minimum: 0 }, endTick: { type: 'number' }, name: { type: 'string' } },
            required: ['startTick', 'endTick'],
          },
        },
      },
      run: (p: Partial<ExportOptions>) => {
        const part = p?.part;
        if (part && !(part.startTick >= 0 && part.endTick > part.startTick)) {
          throw new AppError('export-audio.part', 'A part ends after it begins');
        }
        return exportAudio(ctx, {
          format: FORMATS.find((f) => f === p?.format) ?? 'wav',
          bits: p?.bits === 16 || p?.bits === 32 ? p.bits : 24,
          quality: QUALITIES.find((q) => q === p?.quality) ?? 'good',
          stems: !!p?.stems,
          target: typeof p?.target === 'number' && p.target >= -36 && p.target <= -5 ? p.target : undefined,
          part,
        });
      },
    });
  },
};
