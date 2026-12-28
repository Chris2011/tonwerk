import { describe, expect, it } from 'vitest';
import { audioStore } from '../fixtures/audioStore';
import { aup, INT16, INT24, sequence, type Block, type Xml } from '../fixtures/audacity';
import { createProject, createTrack } from '@/project/schema';
import { openProject, panOf } from '@/plugins/builtin/format-audacity/openProject';
import { readProject } from '@/plugins/builtin/format-audacity/readProject';

const RATE = 8000;
const formats = { newProject: createProject, newTrack: createTrack };
const ramp = (length: number, from = 0) => Array.from({ length }, (_, i) => ((from + i) % 1024) / 2048);
const fileOf = (data: Buffer<ArrayBuffer>, name = 'Song.aup3') => new File([data], name);
const track = (attributes: NonNullable<Xml[1]>, clips: Xml[]): Xml => [
  'wavetrack',
  { name: 'Voice', linked: 0, mute: false, solo: false, rate: { double: RATE }, gain: { double: 1 }, pan: { double: 0 }, ...attributes },
  clips,
];
const clip = (attributes: Record<string, number>, children: Xml[]): Xml => [
  'waveclip',
  Object.fromEntries(Object.entries({ offset: 0, trimLeft: 0, trimRight: 0, ...attributes }).map(([k, double]) => [k, { double }])),
  children,
];
const project = (children: Xml[], attributes: Xml[1] = {}): Xml => [
  'project',
  { version: '1.3.0', rate: { double: RATE }, ...attributes },
  children,
];

async function open(root: Xml, blocks: Block[], options = {}) {
  const { store, sources } = audioStore();
  const opened = await openProject(fileOf(aup(root, blocks)), { store }, formats, options);
  return { ...opened, sources };
}

describe('an Audacity project', () => {
  it('opens a single track as one sound: gaps, trims, its volume, silence and all three kinds of samples', async () => {
    const whole = sequence(
      [
        { start: 0, id: 1 },
        { start: 100, id: 2 },
        { start: 200, id: -50 },
        { start: 250, id: 3 },
      ],
      350,
    );
    const { sound, song, sources, leftOut } = await open(
      project([
        track({ gain: { double: 0.5 } }, [
          clip({ offset: 1 }, [whole]),
          // the same recording again, cut at both ends; what was cut out of it lies inside
          clip({ offset: 2, trimLeft: 50 / RATE, trimRight: 200 / RATE }, [whole, clip({ offset: 0 }, [whole])]),
        ]),
      ]),
      [
        { id: 1, samples: ramp(100), format: INT16 },
        { id: 2, samples: ramp(100, 100), format: INT24 },
        { id: 3, samples: ramp(100, 250) },
      ],
    );
    expect(song).toBeUndefined();
    expect(leftOut).toEqual([]);
    expect(sources.size).toBe(1);
    const [id, source] = [...sources][0]!;
    expect(sound).toEqual({
      name: 'Song',
      sampleRate: RATE,
      channels: 1,
      pieces: [
        { offset: 0, length: RATE },
        { sourceId: id, offset: 0, length: 350 },
        { offset: 0, length: RATE - 300 },
        { sourceId: id, offset: 50, length: 100 },
      ],
    });
    const expected = ramp(350).map((v, i) => (i >= 200 && i < 250 ? 0 : v / 2));
    source.channels[0]!.forEach((v, i) => expect(v).toBeCloseTo(expected[i]!, 4));
  });

  it('opens several as a song: stereo pairs, faders, tempo, labels, and says what is left out', async () => {
    const one = (id: number): Xml => sequence([{ start: 0, id }], 100);
    const { song, sound, sources, leftOut } = await open(
      project(
        [
          track({ name: 'Drums', linked: 1, channel: 0, gain: { double: 0.5 } }, [clip({ offset: 1 }, [one(1)])]),
          track({ name: 'Drums', linked: 0, channel: 1, gain: { double: 0.5 } }, [clip({ offset: 1 }, [one(2)])]),
          track({ name: 'Voice', mute: true, pan: { double: 1 } }, [clip({ offset: 100 / RATE }, [one(3)]), clip({ offset: 0 }, [one(3)])]),
          track({ name: 'Bass', solo: true, gain: { double: 10 } }, []),
          [
            'labeltrack',
            { name: 'Labels', numlabels: 2 },
            [
              ['label', { t: { double: 3 }, title: 'Chorus' }],
              ['label', { t: { double: 1 }, title: 'Verse' }],
            ],
          ],
          ['notetrack'],
          ['effects', { active: true }, [['effect', { id: 'x', active: true }]]],
        ],
        { time_signature_tempo: { double: 60 }, time_signature_upper: 3, time_signature_lower: 4 },
      ),
      [1, 2, 3].map((id) => ({ id, samples: ramp(100, id) })),
    );
    expect(sound).toBeUndefined();
    expect(leftOut).toEqual(['effects', 'notes']);
    expect(sources.size).toBe(2);
    expect(song).toMatchObject({
      title: 'Song',
      // too low to mix at: not the project's 8000
      sampleRate: 48_000,
      tempoMap: [{ tick: 0, bpm: 60 }],
      meterMap: [{ bar: 0, numerator: 3, denominator: 4 }],
      markers: [
        { tick: 960, name: 'Verse' },
        { tick: 2880, name: 'Chorus' },
      ],
      tracks: [
        { name: 'Drums', kind: 'audio', mute: false, pan: 0, clips: [{ startTick: 960, offsetSamples: 0, lengthSamples: 100 }] },
        { name: 'Voice', mute: true, pan: 1, clips: [{ startTick: 0 }, { startTick: 12 }] },
        { name: 'Bass', solo: true, volumeDb: 12, clips: [] },
      ],
    });
    const [drums, voice, bass] = song!.tracks;
    expect(drums!.volumeDb).toBeCloseTo(-6.02, 1);
    expect(voice!.volumeDb).toBeCloseTo(-6.02, 1);
    expect(bass!.trimDb).toBeCloseTo(8, 5);
    const stereo = sources.get((drums as { clips: { sourceId: string }[] }).clips[0]!.sourceId)!;
    expect(stereo.channels.map((c) => c[0])).toEqual([Math.fround(1 / 2048), Math.fround(2 / 2048)]);
  });

  it('is mixed at the rate of the project, as there', async () => {
    const body = sequence([{ start: 0, id: 1 }], 10);
    const root = project([track({}, [clip({}, [body])]), track({}, [])], { rate: { double: 44_100 } });
    expect((await open(root, [{ id: 1, samples: ramp(10) }])).song!.sampleRate).toBe(44_100);
  });

  it('works volume, length and pitch into the sound of a clip', async () => {
    const seconds = 1;
    const wave = Array.from({ length: seconds * RATE }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 200 * i) / RATE));
    const points: Xml = [
      'envelope',
      { numpoints: 2 },
      [
        ['controlpoint', { t: { double: 0 }, val: { double: 1 } }],
        ['controlpoint', { t: { double: 1 }, val: { double: 0.01 } }],
      ],
    ];
    const body = sequence([{ start: 0, id: 1 }], wave.length);
    const { sound, sources } = await open(
      project([track({}, [clip({ offset: 0, trimRight: 0.5 }, [body, points]), clip({ offset: 1, rawAudioTempo: 120 }, [body])])], {
        time_signature_tempo: { double: 80 },
      }),
      [{ id: 1, samples: wave }],
    );
    const [faded, slower] = [...sources.values()].map((s) => s.channels[0]!);
    expect(sound!.pieces.map((p) => p.length)).toEqual([RATE / 2, RATE / 2, RATE * 1.5]);
    const loudest = (from: number) => Math.max(...faded!.subarray(from, from + 40));
    expect(loudest(0)).toBeCloseTo(0.5, 1);
    // halfway through the first half: 10 dB down, not a quarter of the way in a straight line
    expect(20 * Math.log10(loudest(1980) / 0.5)).toBeCloseTo(-10, 0);
    const crossings = slower!.filter((v, i) => i > 0 && slower![i - 1]! < 0 && v >= 0).length;
    expect(Math.abs(crossings - 300)).toBeLessThan(5);
  });

  it('takes the volume curve written with the left channel for both', async () => {
    const point = (t: number, val: number): Xml => ['controlpoint', { t: { double: t }, val: { double: val } }];
    const side = (id: number, linked: number, curve: Xml[]) =>
      track({ linked }, [clip({}, [sequence([{ start: 0, id }], 100), ['envelope', { numpoints: curve.length }, curve]])]);
    const { sound, sources, leftOut } = await open(
      project([side(1, 3, [point(0, 0.5)]), side(2, 0, []), track({}, []), ['effects', { active: true }, [['effect', { active: false }]]]]),
      [1, 2].map((id) => ({ id, samples: ramp(100, id) })),
      { toEditor: false },
    );
    expect(sound).toBeUndefined();
    // an effect that is switched off is not missed
    expect(leftOut).toEqual([]);
    const [stereo] = [...sources.values()];
    expect(sources.size).toBe(1);
    expect(stereo!.channels.map((c) => c[0])).toEqual([1, 2].map((v) => Math.fround(v / 4096)));
  });

  it('takes what a crash left over what was saved, and both sequences of a clip as stereo', async () => {
    const two = [sequence([{ start: 0, id: 1 }], 10), sequence([{ start: 0, id: 2 }], 10)];
    const data = aup(
      project([]),
      [1, 2].map((id) => ({ id, samples: ramp(10, id) })),
      { autosave: project([track({ name: 'Rescued' }, [clip({}, two)])]) },
    );
    const { tracks } = await readProject(fileOf(data));
    expect(tracks).toMatchObject([{ name: 'Rescued', clips: [{ channels: [{ length: 10 }, { length: 10 }] }] }]);
  });

  it('gives a mono sound the same level on both sides as Audacity does', () => {
    for (const pan of [-1, -0.5, 0, 0.3, 1]) {
      const placed = panOf(pan);
      const angle = (Math.abs(placed.pan) * Math.PI) / 2;
      // how the browser's panner treats the same sound on both sides
      const [far, near] = [Math.cos(angle) * placed.gain, (1 + Math.sin(angle)) * placed.gain];
      expect(near).toBeCloseTo(1, 6);
      expect(far).toBeCloseTo(1 - Math.abs(pan), 6);
    }
  });

  it('makes the far side of a panned stereo track quieter, and moves nothing over', async () => {
    const side = (id: number, linked: number) => track({ linked, pan: { double: 0.5 } }, [clip({}, [sequence([{ start: 0, id }], 100)])]);
    const { song, sources } = await open(project([side(1, 1), side(2, 0)]), [
      { id: 1, samples: ramp(100, 100) },
      { id: 2, samples: ramp(100, 200) },
    ]);
    expect(song!.tracks).toMatchObject([{ pan: 0, volumeDb: 0 }]);
    expect([...sources.values()][0]!.channels.map((c) => c[0]! * 2048)).toEqual([50, 200]);
  });

  it('says what is wrong, and leaves no recording behind', async () => {
    const { store, sources } = audioStore();
    const failing = (data: Buffer<ArrayBuffer>) => openProject(fileOf(data), { store }, formats).catch((e: { code: string }) => e.code);
    const missing = [clip({}, [sequence([{ start: 0, id: 1 }], 10)]), clip({ offset: 1 }, [sequence([{ start: 0, id: 7 }], 10)])];
    const block = [{ id: 1, samples: ramp(10) }];
    expect(await failing(Buffer.from('no database'))).toBe('format-audacity.notProject');
    expect(await failing(aup(undefined, []))).toBe('format-audacity.empty');
    expect(await failing(aup(project([track({}, [])]), []))).toBe('format-audacity.empty');
    expect(await failing(aup(project([track({}, missing)]), block))).toBe('format-audacity.broken');
    const late = project([track({}, [clip({}, [sequence([{ start: 0, id: 39 }], 10)])])]);
    const long = aup(
      late,
      Array.from({ length: 40 }, (_, i) => ({ id: i + 1, samples: ramp(60_000) })),
    );
    expect(await failing(Buffer.from(long.subarray(0, long.length >> 1)))).toBe('format-audacity.broken');
    expect(sources.size).toBe(0);
  });
});
