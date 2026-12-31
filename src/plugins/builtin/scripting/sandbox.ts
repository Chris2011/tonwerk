import { AppError } from '@/plugin-api';
// oxlint-disable-next-line import/default -- Vite gives the text of the file
import twSource from './tw.js?raw';

export interface ScriptChord {
  /** In beats; the last one has no length, it goes on. */
  start: number;
  length?: number;
  name: string;
  /** Pitch classes, the root first. */
  tones: number[];
}
/** What a script gets to know. */
export interface ScriptData {
  song: { title: string; tempo: number; beatsPerBar: number; bars: number; tracks: unknown[]; chords: ScriptChord[] };
  /** Pitches by the names notes and drums are typed with. */
  pitches: Record<string, number>;
  /** Instruments by name. */
  sounds: Record<string, unknown>;
}
export interface Step {
  command: string;
  params: unknown;
  line?: number;
}
export interface ScriptResult {
  steps: Step[];
  output: string[];
  /** The song is to be heard afterwards. */
  play: boolean;
}

const LIMIT_MS = 5000;
/** For the sandbox to come up, on a computer that is busy. */
const START_MS = 15_000;
const MOST_CHARS = 10_000_000;

const HEAD = `${twSource.replace('export function', 'function')}\n`;
/** The program of the worker: `tw`, then the script on lines of its own, so that a mistake is told by its line. */
export function programOf(code: string, data: ScriptData): { source: string; first: number; last: number } {
  // with the two lines in front of the script
  const first = HEAD.split('\n').length + 2;
  const last = code.split('\n').length;
  const source = `${HEAD}const { tw, print, done, failed } = createTw(${JSON.stringify(data)}, ${first}, ${last}); const console = { log: print, info: print, warn: print, error: print };
(async () => {
${code}
})().then(done).catch(failed).then((result) => postMessage(JSON.stringify(result)));`;
  return { source, first, last };
}

/**
 * The page the worker lives in: an origin of its own (`sandbox`), so none of what the app keeps is in reach, and a policy
 * that lets nothing in or out over the network. The worker inherits both.
 */
const PAGE = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:">
<script>
onmessage = ({ data }) => {
  const worker = new Worker(URL.createObjectURL(new Blob([data], { type: 'text/javascript' })));
  worker.onmessage = (e) => parent.postMessage({ result: String(e.data) }, '*');
  worker.onerror = (e) => { e.preventDefault(); parent.postMessage({ error: String(e.message), line: e.lineno }, '*'); };
  parent.postMessage({ started: true }, '*');
};
parent.postMessage({ ready: true }, '*');
</script>`;

const failure = (why: string, line?: number, output: unknown = []) =>
  line
    ? new AppError('scripting.failed', `Line ${line}: ${why}`, { why, line, output })
    : new AppError('scripting.broken', why, { why, output });

/** What the sandbox sent, checked: the script may have written it. */
export function resultOf(text: string): ScriptResult {
  if (text.length > MOST_CHARS) {
    throw new AppError('scripting.tooMuch', 'The script made too much');
  }
  const { steps, output, play, error, line } = JSON.parse(text) as Partial<ScriptResult & { error: string; line: number }>;
  const lines = Array.isArray(output) ? output.map(String) : [];
  if (error !== undefined || !Array.isArray(steps)) {
    throw failure(String(error), Number(line) || undefined, lines);
  }
  return { steps, output: lines, play: play === true };
}

/** Runs a script away from the app and its data, and stops it when it takes too long. Changes nothing. */
export function runInSandbox(code: string, data: ScriptData): Promise<ScriptResult> {
  const { source, first, last } = programOf(code, data);
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.hidden = true;
  frame.srcdoc = PAGE;
  return new Promise<ScriptResult>((resolve, reject) => {
    let timer = 0;
    const within = (ms: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(() => end(() => reject(new AppError('scripting.timeout', 'The script took too long'))), ms);
    };
    function end(how: () => void): void {
      clearTimeout(timer);
      removeEventListener('message', hear);
      // the worker goes with its page
      frame.remove();
      how();
    }
    function hear({ source: from, data: said }: MessageEvent): void {
      if (from !== frame.contentWindow || !from) {
        return;
      }
      if (said?.ready) {
        frame.contentWindow!.postMessage(source, '*');
      } else if (said?.started) {
        within(LIMIT_MS);
      } else if (said?.result !== undefined) {
        end(() => {
          try {
            resolve(resultOf(String(said.result)));
          } catch (error) {
            reject(error);
          }
        });
      } else if (said?.error !== undefined) {
        const line = Number(said.line) - first + 1;
        // a bracket left open is found behind the last line
        end(() => reject(failure(String(said.error).replace(/^Uncaught /, ''), Math.min(last, Math.max(1, line || 1)))));
      }
    }
    addEventListener('message', hear);
    within(START_MS);
    document.body.append(frame);
  });
}
