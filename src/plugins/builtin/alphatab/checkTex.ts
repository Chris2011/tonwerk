import type { TextProblem } from '@/plugin-api';

const ERROR = 2;
/** alphaTab's codes by what they mean to somebody writing. */
const MEANINGS: Record<number, string> = {
  6: 'string',
  203: 'end',
  204: 'command',
  205: 'effect',
  206: 'group',
  207: 'noString',
  208: 'noString',
  209: 'value',
  210: 'value',
  211: 'value',
  212: 'effect',
  219: 'value',
  220: 'value',
};

/** What is wrong with alphaTex, line by line: what alphaTab cannot read, and bars that are not full or too full. */
export async function checkTex(text: string): Promise<TextProblem[]> {
  const alphaTab = await import('@coderline/alphatab');
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.logErrors = false;
  importer.initFromString(text, new alphaTab.Settings());
  let bars: { ticks: number; full: number }[] = [];
  try {
    const score = importer.readScore();
    bars = score.tracks.flatMap((t) =>
      t.staves.flatMap((s) =>
        s.bars.map((bar) => ({
          ticks: Math.max(...bar.voices.map((v) => v.beats.reduce((sum, b) => sum + b.playbackDuration, 0))),
          full: bar.masterBar.isAnacrusis ? 0 : bar.masterBar.calculateDuration(),
        })),
      ),
    );
  } catch {
    // told by its diagnostics
  }
  const lines = text.split('\n');
  const found = [importer.lexerDiagnostics, importer.parserDiagnostics, importer.semanticDiagnostics]
    .flatMap((bag) => [...bag])
    .filter((d) => (d.severity as number) === ERROR)
    .map(({ code, start, end }): TextProblem => {
      const line = Math.min(start?.line ?? 1, lines.length);
      const word = (lines[line - 1] ?? '').slice((start?.col ?? 1) - 1, end && end.line === line ? end.col - 1 : undefined).trim();
      return { line, text: `alphatab.problems.${MEANINGS[code as number] ?? 'other'}`, params: { word }, error: true };
    });
  if (found.length) {
    // one mistake is often told more than once
    return found.filter((p, i) => found.findIndex((o) => o.line === p.line) === i);
  }
  const written = importer.scoreNode?.bars ?? [];
  // several voices make the bars of the text and those of the score differ
  return written.length !== bars.length
    ? []
    : bars.flatMap(({ ticks, full }, i) => {
        const line = written[i]!.beats[0]?.start?.line;
        // the last bar may still be growing
        const wrong = ticks > full || (ticks < full && i < bars.length - 1);
        return line && full && wrong ? [{ line, text: `alphatab.problems.${ticks > full ? 'long' : 'short'}` }] : [];
      });
}
