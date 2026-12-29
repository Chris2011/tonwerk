import { describe, expect, it } from 'vitest';
import { readSfz } from '@/plugins/builtin/soundfonts/readSfz';
import type { SoundFont } from '@/plugins/builtin/soundfonts/readSoundFont';
import { zip } from '@/shared/zip';

/** A WAV of silence at 22,050 Hz, with a loop and a root key of its own if wanted. */
function wav(loop?: { start: number; end: number; root: number }): Blob {
  const view = new DataView(new ArrayBuffer(12 + 24 + (loop ? 68 : 0) + 8));
  const id = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  id(0, 'RIFF');
  id(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint32(24, 22_050, true);
  if (loop) {
    id(36, 'smpl');
    view.setUint32(40, 60, true);
    view.setUint32(56, loop.root, true);
    view.setUint32(72, 1, true);
    view.setUint32(88, loop.start, true);
    view.setUint32(92, loop.end, true);
  }
  return new Blob([view]);
}
const font = async (files: Record<string, string | Blob>) =>
  readSfz(await zip(Object.entries(files).map(([name, data]) => ({ name, data: new Blob([data]) }))));
/** The regions of a sound, with what their samples say. */
async function regions(of: SoundFont, index = 0) {
  const found = of.regions(of.presets[index]!);
  await Promise.all(found.map((r) => of.sample(r.sample).data()));
  return found.map((r) => of.placed!(r));
}

describe('SFZ instruments', () => {
  it('a region has the settings of what stands above it; includes, names and comments are followed', async () => {
    const piano = await font({
      'Piano/Soft Piano.sfz': `// a piano
        <control> default_path=..\\Samples\\ #define $TOP c5
        <global> ampeg_release=0.5 volume=-6
        <group> lovel=1 hivel=100
        #include "parts/low.txt"
        <group> <region> sample=High one.WAV lokey=61 hikey=$TOP pitch_keycenter=c#5 tune=-10 transpose=1 /* that
        is all */`,
      'Piano/parts/low.txt': '<region> sample=low.wav key=60 pan=-50 ampeg_sustain=50 ampeg_decay=2',
      'Samples/low.wav': wav(),
      'Samples/High One.wav': wav(),
    });
    expect(piano.presets).toEqual([{ name: 'Soft Piano', bank: 1, program: 0, range: [60, 72] }]);
    const [low, high] = await regions(piano);
    expect(low).toMatchObject({ keys: [60, 60], velocities: [1, 100], root: 60, pan: -0.5, envelope: { release: 0.5 } });
    expect(low!.gain).toBeCloseTo(0.501, 3);
    // half as loud is 6 dB less, reached after the 2 seconds
    expect(low!.envelope.sustain).toBeCloseTo(6.02, 2);
    expect((low!.envelope.decay * low!.envelope.sustain) / 100).toBeCloseTo(2, 5);
    expect(high).toMatchObject({ keys: [61, 72], velocities: [0, 127], root: 73, cents: 90 });
  });

  it('loops as the sample says, or as the region does, counted at the rate of the file', async () => {
    const pad = await font({
      'pad.sfz': `<region> sample=own.wav pitch_keycenter=sample
        <region> sample=own.wav loop_mode=no_loop
        <region> sample=plain.wav loop_mode=loop_sustain loop_start=2205 loop_end=4409 offset=441
        <region> sample=plain.wav`,
      'own.wav': wav({ start: 22_050, end: 44_099, root: 48 }),
      'plain.wav': wav(),
    });
    const [own, none, held, plain] = await regions(pad);
    expect(own).toMatchObject({ loop: 'always', loopStart: 1, loopEnd: 2, root: 48 });
    expect(none).toMatchObject({ loop: undefined, root: 60 });
    expect(held).toMatchObject({ loop: 'held', loopStart: 0.1, loopEnd: 0.2, offset: 0.02 });
    expect(plain!.loop).toBeUndefined();
  });

  it('drums: one-shots, choke groups, samples in turn or by chance', async () => {
    const kit = await font({
      'Drum Kit.sfz': `<region> sample=a.wav key=46 group=1 off_by=2 loop_mode=one_shot
        <region> sample=a.wav key=42 group=2 seq_length=2 seq_position=2 amp_veltrack=50 hivel=63 amp_velcurve_63=1
        <region> sample=a.wav key=38 lorand=0.5`,
      'a.wav': wav(),
    });
    expect(kit.presets[0]!.bank).toBe(128);
    expect((await font({ 'jSteelDrum.sfz': '<region> sample=a.wav', 'a.wav': wav() })).presets[0]!.bank).toBe(1);
    expect(await regions(kit)).toMatchObject([
      { group: 1, cutBy: 2, whole: true },
      {
        group: 2,
        cutBy: 0,
        turn: { at: 2, of: 2 },
        velocityTrack: 0.5,
        velocityCurve: [
          [0, 0],
          [63, 1],
          [127, 1],
        ],
      },
      { chance: [0.5, 1] },
    ]);
  });

  it('plays what a key alone plays: no releases, other articulations or controllers', async () => {
    const strings = await font({
      'strings.sfz': `<global> sw_default=c1
        <region> sample=a.wav sw_last=c1
        <region> sample=a.wav sw_last=d1
        <region> sample=a.wav trigger=release
        <region> sample=a.wav locc1=64
        <region> sample=a.wav xfin_locc1=0 xfin_hicc1=64
        <region> sample=a.wav lokey=-1 hikey=-1
        <region> sample=missing.wav`,
      'a.wav': wav(),
    });
    expect(await regions(strings)).toHaveLength(1);
  });

  it('says when the samples are missing, and when there is no instrument at all', async () => {
    await expect(font({ 'x.sfz': '<region> sample=gone.wav' })).rejects.toMatchObject({ code: 'soundfonts.noSamples' });
    await expect(font({ 'x.txt': 'hello' })).rejects.toThrow('no SFZ');
  });
});
