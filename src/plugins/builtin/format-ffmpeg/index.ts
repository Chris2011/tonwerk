import { API_VERSION, type Plugin, type Sound } from '@/plugin-api';
import type { Answer } from './decode.worker';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** What the decoder knows and some browser does not (scripts/build-audio-decoder.sh). */
const EXTENSIONS =
  '.aif,.aiff,.aifc,.wma,.asf,.ac3,.amr,.caf,.au,.snd,.w64,.wv,.ape,.tta,.mp2,.m4a,.mp4,.mov,.mkv,.webm,.avi,.wmv,.mpg,.mpeg,.vob,.ts,.flv,.3gp,.wav,.flac,.ogg,.oga,.opus,.mp3';

function read(file: File): Promise<Sound> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module' });
    const end = (settle: () => void) => {
      worker.terminate();
      settle();
    };
    worker.onmessage = ({ data }: MessageEvent<Answer>) =>
      end(() => ('sound' in data ? resolve(data.sound) : reject(new Error(data.error))));
    worker.onerror = (event) => end(() => reject(new Error(event.message)));
    worker.postMessage(file, []);
  });
}

/** Opens audio files the browser cannot, and the sound of videos: a build of FFmpeg, loaded when it is needed. */
export const ffmpegFormatPlugin: Plugin = {
  manifest: {
    id: 'format-ffmpeg',
    name: 'format-ffmpeg.name',
    description: 'format-ffmpeg.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.services.get('audio').files.register({ id: 'ffmpeg', extensions: EXTENSIONS.split(','), read });
    ctx.help.registerFaq({ id: 'format-ffmpeg.files', question: 'format-ffmpeg.faq.question', answer: 'format-ffmpeg.faq.answer' });
  },
};
