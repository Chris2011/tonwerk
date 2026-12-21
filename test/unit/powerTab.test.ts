import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readPowerTab } from '../../plugins/format-powertab/src/readPowerTab';
import { readTuxGuitar } from '../../plugins/format-tuxguitar/src/readTuxGuitar';
import { createProject, createTrack } from '@/project/schema';
import type { Project } from '@/project/types';

// Self-made: written by test/unit/makePtbFixtures.ts; TuxGuitar 2.0 – which reads .ptb – saved what it read as the .tg next to each.
const build = { newProject: createProject, newTrack: createTrack };
const bytes = (path: string) => {
  const data = readFileSync(path);
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
};
const ptb = (name: string) =>
  readPowerTab(bytes(`test/fixtures/powertab/${name}.ptb`), build, { importer: 'format-powertab', fileName: `${name}.ptb` });
const tuxGuitar = (name: string) => readTuxGuitar(bytes(`test/fixtures/powertab/${name}.tg`), build, { importer: 'x' });
/** What TuxGuitar's Power Tab import leaves behind: the capo and these techniques – checked against the format below. */
const NOT_IN_TUXGUITAR = new Set(['hammer', 'palmMute', 'harmonic', 'letRing']);
/** A tab as both readers must agree on: notes with their techniques in one order, no chords (TuxGuitar keeps none). */
const tab = (p: Project) =>
  p.tracks.map((t) =>
    t.kind === 'tab'
      ? {
          tuning: t.tuning,
          sound: t.sound,
          measures: t.measures.map((m) =>
            m.beats.map((b) => ({
              duration: b.duration,
              dots: b.dots,
              rest: b.rest,
              notes: b.notes.map((n) => [
                n.string,
                n.fret,
                (n.techniques ?? [])
                  .map((x) => x.type)
                  .filter((x) => !NOT_IN_TUXGUITAR.has(x))
                  .sort()
                  .join(),
              ]),
            })),
          ),
        }
      : t.kind,
  );

describe('Power Tab files', () => {
  it.each(['riff', 'fx'])('%s.ptb: the same song as TuxGuitar reads it', async (name) => {
    const [ours, theirs] = [ptb(name), await tuxGuitar(name)];
    // TuxGuitar leaves the artist of a .ptb behind; ours is checked below
    expect([ours.title, ours.tempoMap, ours.meterMap]).toEqual([theirs.title, theirs.tempoMap, theirs.meterMap]);
    expect(tab(ours)).toEqual(tab(theirs));
  });

  it('reads the chord names, the key and the guitar', () => {
    const riff = ptb('riff');
    expect(riff.artist).toBe('Tonwerk');
    const track = riff.tracks[0]!;
    expect(track).toMatchObject({ kind: 'tab', name: 'Guitar', instrument: 'guitar', sound: { gmProgram: 25 } });
    expect(track.kind === 'tab' && track.measures[0]!.beats[0]!.chord).toBe('E');
    expect(ptb('fx').keyMap[0]).toMatchObject({ tonic: 7, mode: 'major' });
  });

  it('reads the capo and what TuxGuitar leaves behind, as the format writes them', () => {
    const fx = ptb('fx').tracks[0]!;
    if (fx.kind !== 'tab') {
      throw new Error('a tab');
    }
    expect(fx.capo).toBe(2);
    const at = (bar: number, beat: number) => fx.measures[bar]!.beats[beat]!.notes.map((n) => (n.techniques ?? []).map((t) => t.type));
    expect(at(0, 0)).toEqual([['hammer']]);
    expect(at(1, 0)).toEqual([['palmMute']]);
    expect(at(1, 2)).toEqual([['harmonic']]);
    expect(at(1, 3)).toEqual([['letRing'], ['letRing']]);
    expect(at(1, 4)).toEqual([['tie'], ['tie']]);
  });

  it('a file that is no Power Tab file, or an older one, is an error', () => {
    expect(() => readPowerTab(new TextEncoder().encode('hello').buffer as ArrayBuffer, build, { importer: 'x' })).toThrow(
      'not a Power Tab file',
    );
    expect(() => readPowerTab(Uint8Array.of(0x70, 0x74, 0x61, 0x62, 3, 0).buffer, build, { importer: 'x' })).toThrow('older than 1.7');
  });
});
