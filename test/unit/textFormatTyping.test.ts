import { describe, expect, it } from 'vitest';
import { checkTex } from '@/plugins/builtin/alphatab/checkTex';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import texDe from '@/plugins/builtin/format-alphatex/i18n/de.json';
import texEn from '@/plugins/builtin/format-alphatex/i18n/en.json';
import {
  COMMANDS as TEX,
  DRUMS,
  OF_BEAT,
  OF_NOTE,
  paintTex,
  suggestTex,
  VALUES as TEX_VALUES,
} from '@/plugins/builtin/format-alphatex/typing';
import { createProject, createTrack } from '@/project/schema';
import core from '@/shared/i18n/en.json';
import type { CodeHint, CodeHints, CodePiece } from '@/shared/ui';
import { DRUM_NAMES } from '@/theory/typedNotes';
import abcDe from '../../plugins/format-abc/src/i18n/de.json';
import abcEn from '../../plugins/format-abc/src/i18n/en.json';
import { readAbc } from '../../plugins/format-abc/src/readAbc';
import { paintAbc, suggestAbc, VALUES as ABC_VALUES } from '../../plugins/format-abc/src/typing';
import { checkLilyPond } from '../../plugins/format-lilypond/src/checkLilyPond';
import lilyDe from '../../plugins/format-lilypond/src/i18n/de.json';
import lilyEn from '../../plugins/format-lilypond/src/i18n/en.json';
import { noteName } from '../../plugins/format-lilypond/src/names';
import { COMMANDS as LILY, paintLilyPond, suggestLilyPond, VALUES as LILY_VALUES } from '../../plugins/format-lilypond/src/typing';

const painted = (pieces: CodePiece[]) => pieces.map((p) => (p.tone ? `${p.tone}{${p.text}}` : p.text)).join('');
const offered = (hints?: CodeHints) => hints?.options.map((o) => o.text.trim());
const build = { newProject: createProject, newTrack: createTrack };

describe('colours', () => {
  it('of ABC', () => {
    expect(painted(paintAbc('T:3 "songs" % mine'))).toBe('name{T:}3 "songs" % mine');
    expect(painted(paintAbc('M:3/4'))).toBe('name{M:}value{3/4}');
    expect(painted(paintAbc('"Am"!mf!^c2 [CE]/2 [K:G] |] % end'))).toBe(
      'quote{"Am"}value{!mf!}^cvalue{2} sign{[}CEsign{]}value{/2} name{[K:G]} sign{|]} remark{% end}',
    );
    expect(painted(paintAbc('%%MIDI program 0'))).toBe('name{%%MIDI} program value{0}');
  });
  it('of alphaTex', () => {
    expect(painted(paintTex('\\ts (4 4) // x'))).toBe('name{\\ts} sign{(}value{4} value{4}sign{)} remark{// x}');
    expect(painted(paintTex('3.6.8{h} (0.6 2.5).2 C#5.4 r x.3 |'))).toBe(
      '3.6value{.8}sign{{}hsign{}} sign{(}0.6 2.5sign{)}value{.2} C#5value{.4} r x.3 sign{|}',
    );
  });
  it('of LilyPond', () => {
    expect(painted(paintLilyPond('\\key c \\major <c\' e>4.\\3 r2 | %{ a %} d % b "'))).toBe(
      'name{\\key} c name{\\major} sign{<}c\' esign{>}value{4.\\3} rvalue{2} sign{|} remark{%{ a %}} d remark{% b "}',
    );
  });
  it('lose no letter', () => {
    for (const line of ['', 'ü "', '{{{{', '\\', '!', '[K', '%{', '\\"', '(0.6{x} "Snare (hit)".4', "<<\\new Staff {c'\\<"]) {
      for (const paint of [paintAbc, paintTex, paintLilyPond]) {
        expect(
          paint(line)
            .map((p) => p.text)
            .join(''),
        ).toBe(line);
      }
    }
  });
});

describe('suggestions for ABC', () => {
  it('fields at the start of a line, but never on a note', () => {
    expect(offered(suggestAbc('K', false))).toEqual(['K:']);
    for (const text of ['C', 'c', 'A', '', 'c d', 'T:M', '"A', '% K']) {
      expect(suggestAbc(text, false), text).toBeUndefined();
    }
    expect(offered(suggestAbc('', true))).toContain('T:');
  });
  it('values, also inside the music', () => {
    expect(offered(suggestAbc('K:B', false))).toEqual(['Bb', 'Bm']);
    expect(offered(suggestAbc('c d [M:3', false))).toEqual(['3/4']);
    expect(offered(suggestAbc('c !m', false))).toEqual(['!mp!', '!mf!']);
    expect(suggestAbc('c !mf!', false)).toBeUndefined();
  });
  it('are all read', () => {
    for (const [name, values] of Object.entries(ABC_VALUES)) {
      for (const { text } of values) {
        const given = `${name}:${text}${name === 'Q' ? '90' : ''}`;
        const song = readAbc(`X:1\n${name === 'K' ? '' : `${given}\n`}K:${name === 'K' ? text : 'C'}\nc |`, build, { importer: 'x' });
        const { tonic, mode } = song.keyMap[0]!;
        const { numerator, denominator } = song.meterMap[0]!;
        const names = [...'CDEFGAB'];
        const pitch = [0, 2, 4, 5, 7, 9, 11][names.indexOf(text[0]!)]! + (text[1] === 'b' ? -1 : text[1] === '#' ? 1 : 0);
        expect({ K: `${tonic} ${mode}`, M: `${numerator}/${denominator}`, Q: String(song.tempoMap[0]!.bpm), L: text }[name], given).toBe(
          { K: `${pitch} ${text.endsWith('m') ? 'minor' : 'major'}`, M: text, Q: text === '1/4=' ? '90' : '135', L: text }[name],
        );
      }
    }
  });
});

describe('suggestions for alphaTex', () => {
  it('commands, values, and what may be done to a note', () => {
    expect(offered(suggestTex('\\t', false))).toEqual(['\\title "', '\\tempo', '\\ts', '\\tuning']);
    expect(offered(suggestTex('\\ts ', false))).toContain('(3 4)');
    expect(offered(suggestTex('\\ks bb', false))).toBeUndefined();
    expect(offered(suggestTex('3.6{', false))).toEqual([...OF_NOTE, ...OF_BEAT].map((o) => o.text.trim()));
    expect(offered(suggestTex('(0.6 2.5{p', false))).toEqual(['pm']);
    for (const long of ['3.6.4 {', '(0.6 2.5).2{', 'c#4.8 {', '"Snare (hit) 2".4 {', '3.6{h}.4 {']) {
      expect(offered(suggestTex(long, false)), long).toEqual(OF_BEAT.map((o) => o.text.trim()));
    }
    expect(offered(suggestTex('c4.4 {dy m', false))).toEqual(['mp', 'mf']);
    expect(offered(suggestTex('("Kick (hit) 2" "Sn', false))).toEqual(['"Snare (hit)"', '"Snare (side stick)"']);
    for (const text of ['c', '3.6', '3.6{h ', '\\title "Sn', '3.6.4 {ch "A', '\\track ("a") {', '// \\t', '"Snare (hit)"']) {
      expect(suggestTex(text, false), text).toBeUndefined();
    }
  });
  const read = async (text: string) =>
    scoreToProject(await readScore({ name: 'a.atex', data: new TextEncoder().encode(text).buffer as ArrayBuffer }), build, {
      importer: 'x',
    });
  it('are all read', async () => {
    const ends: Record<string, string> = {
      '\\title "': 'a"',
      '\\tempo ': '90',
      '\\capo ': '2',
      'dy ': 'f',
      'ch "': 'Am"',
      'lyrics "': 'a"',
    };
    const lines = [
      ...TEX.filter((c) => ends[c.text]).map((c) => `${c.text}${ends[c.text]}\n3.3.1`),
      ...Object.entries(TEX_VALUES).flatMap(([name, all]) => all.map((v) => `\\${name} ${v.text}\n3.3.1`)),
      ...OF_NOTE.map((o) => `3.3{${o.text}}.4`),
      ...OF_BEAT.map((o) => `3.3.4 {${o.text}${ends[o.text] ?? ''}}`),
    ];
    for (const line of lines) {
      expect(
        (await checkTex(line)).filter((p) => p.error),
        line,
      ).toEqual([]);
    }
    const keys = await Promise.all(TEX_VALUES.ks!.map(async (k) => (await read(`\\ks ${k.text}\nc4.1`)).keyMap[0]!));
    expect(keys.map((k) => `${k.tonic} ${k.mode}`)).toEqual(
      '0 7 2 9 4 5 10 3 8'
        .split(' ')
        .map((n) => `${n} major`)
        .concat('9 4 11 2 7 0'.split(' ').map((n) => `${n} minor`)),
    );
  });
  it('drums are the ones they are called', async () => {
    const project = await read(
      `\\instrument percussion\n\\articulation defaults\n${Object.keys(DRUM_NAMES)
        .map((n) => `"${DRUMS[n]}".4`)
        .join(' ')}`,
    );
    const track = project.tracks[0]!;
    expect(track.kind === 'instrument' && track.clips.flatMap((c) => c.notes.map((n) => n.pitch))).toEqual(Object.values(DRUM_NAMES));
  });
});

describe('suggestions for LilyPond', () => {
  it('commands, values and drums, but never on a note', () => {
    expect(offered(suggestLilyPond('{ \\ti', false))).toEqual(['\\time']);
    expect(offered(suggestLilyPond('\\key fis', false))).toEqual(['fis \\minor']);
    expect(offered(suggestLilyPond('\\key c ', false))).toEqual(['c \\major', 'c \\minor']);
    expect(offered(suggestLilyPond('\\with { stringTunings = #bass-d', false))).toEqual(['#bass-drop-d-tuning']);
    expect(offered(suggestLilyPond('<bd cy', false))).toEqual(['cymc', 'cymr', 'cyms', 'cymch']);
    for (const text of ['c', "c'4 d", '\\title "sn', '\\addlyrics { sn', '% \\t', 'c\\\\']) {
      expect(suggestLilyPond(text, false), text).toBeUndefined();
    }
    const syllables = ['', 'is', 'es', 's', 'f', 'd', 'b', 'k', 'x'];
    const words = [...'abcdefgh', 'do', 're', 'mi', 'fa', 'sol', 'la', 'si'].flatMap((n) => syllables.map((s) => n + s));
    for (const word of words.filter((w) => (['nederlands', 'english', 'deutsch', 'romance'] as const).some((l) => noteName(w, l)))) {
      expect(suggestLilyPond(word, false), word).toBeUndefined();
    }
  });
  it('are all understood', () => {
    const rest: Record<string, string> = { tempo: '90 c', partial: '4 c', header: 'a" }', drums: 'sn }', addlyrics: 'a }' };
    const texts = [
      ...Object.entries(LILY).map(([name, text]) => {
        const music = `${text}${rest[name] ?? (text.endsWith('{ ') ? "c' }" : "c'")}`;
        return ['header'].includes(name)
          ? `${music} { c' }`
          : ['staff', 'tab', 'drums', 'relative'].includes(name)
            ? music
            : name === 'addlyrics'
              ? `{ c' } ${music}`
              : `{ ${['key', 'time'].includes(name) ? "c'" : music} }`;
      }),
      ...LILY_VALUES.key.map((v) => `{ \\key ${v.text} c' }`),
      ...LILY_VALUES.time.map((v) => `{ \\time ${v.text} c' }`),
    ];
    for (const text of texts) {
      expect(checkLilyPond(text), text).toEqual([]);
    }
  });
});

it('all say what they mean, in both languages', () => {
  const texts = { ...core, ...abcEn, ...texEn, ...lilyEn } as Record<string, unknown>;
  const textOf = (key: string) => key.split('.').reduce<unknown>((at, part) => (at as Record<string, unknown>)?.[part], texts);
  const labels = (hints: CodeHint[] = []) => hints.flatMap((h) => h.label ?? []);
  const all = [
    ...labels(suggestAbc('', true)?.options),
    ...Object.values(ABC_VALUES).flatMap(labels),
    ...labels(suggestTex('', true)?.options),
    ...labels([...OF_NOTE, ...OF_BEAT, ...TEX_VALUES.tuning!]),
    ...labels(suggestLilyPond('', true)?.options),
  ];
  expect(all.filter((key) => typeof textOf(key) !== 'string')).toEqual([]);
  expect(all.length).toBeGreaterThan(80);
  expect(Object.keys(abcDe['format-abc'].hints)).toEqual(Object.keys(abcEn['format-abc'].hints));
  expect(Object.keys(texDe['format-alphatex'].hints)).toEqual(Object.keys(texEn['format-alphatex'].hints));
  expect(Object.keys(lilyDe['format-lilypond'].hints)).toEqual(Object.keys(lilyEn['format-lilypond'].hints));
});
