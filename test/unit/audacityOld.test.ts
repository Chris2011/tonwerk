import { describe, expect, it } from 'vitest';
import { audioStore } from '../fixtures/audioStore';
import { au, oldAup } from '../fixtures/audacity';
import { createProject, createTrack } from '@/project/schema';
import { fromDrop, fromList, projectsIn } from '@/plugins/builtin/format-audacity/chosen';
import { openProject } from '@/plugins/builtin/format-audacity/openProject';
import { readAu } from '@/plugins/builtin/format-audacity/readOldProject';

const simple = (name: string, len: number) => `<simpleblockfile filename="${name}" len="${len}" min="0" max="0" rms="0"/>`;
const level = (value: number) => Array<number>(10).fill(value);
const files = (all: Record<string, BlobPart>) => new Map(Object.entries(all).map(([path, data]) => [path, async () => new Blob([data])]));

async function open(xml: string, all: Record<string, BlobPart>) {
  const { store, sources } = audioStore();
  const formats = { newProject: createProject, newTrack: createTrack };
  const opened = await openProject(new File([xml], 'Old.aup'), { store }, formats, { files: files(all) });
  return { ...opened, sounds: [...sources.values()].map((s) => s.channels.map((c) => [...c])) };
}

describe('an older Audacity project', () => {
  it('takes its sound from its own folder, and is silent where there is none', async () => {
    const blocks = [
      { start: 0, xml: simple('e0000001.au', 10) },
      { start: 10, xml: '<silentblockfile len="10"/>' },
      { start: 20, xml: simple('e0000002.au', 10) },
    ];
    const { sound, leftOut, sounds } = await open(oldAup(blocks, 30), {
      'Music/Old_data/e00/d00/E0000001.AU': au(level(0.25)),
      'Music/Old_data/e00/d00/e0000002.au': au(level(0.5), { kind: 3 }),
      // another project's, of the same name
      'Music/New_data/e00/d00/e0000001.au': au(level(0.75)),
    });
    expect(leftOut).toEqual([]);
    expect(sound).toMatchObject({ name: 'Old', sampleRate: 8000, channels: 1, pieces: [{ offset: 0, length: 30 }] });
    expect(sounds).toEqual([[[...level(0.25), ...level(0), ...level(0.5)]]]);
  });

  it('finds the sound when the project was renamed', async () => {
    const { sounds } = await open(oldAup([{ start: 0, xml: simple('b1.au', 10) }], 10, 'Before_data'), { 'Copy/b1.au': au(level(0.5)) });
    expect(sounds).toEqual([[level(0.5)]]);
  });

  it('says what lies elsewhere, and opens the tracks of Audacity 1.2', async () => {
    const alias = `<pcmaliasblockfile summaryfile='b2.auf' aliasfile='C:\\gone.wav' aliasstart='0' aliaslen='10' aliaschannel='0'/>`;
    const track = `<wavetrack name="Early" channel="2" linked="0" offset="0.5" rate="8000" gain="1" pan="0">
      <sequence numsamples="20"><waveblock start="0">${alias}</waveblock><waveblock start="10">${simple('b1.au', 10)}</waveblock></sequence>
      <envelope numpoints='0'></envelope></wavetrack>`;
    const { song, leftOut, sounds } = await open(oldAup([{ start: 0, xml: simple('b1.au', 10) }], 10, 'Old_data', track), {
      'Old_data/b1.au': au(level(0.5)),
    });
    expect(leftOut).toEqual(['missing']);
    expect(song!.tracks).toMatchObject([
      { name: 'Voice', clips: [{ startTick: 0, lengthSamples: 10 }] },
      { name: 'Early', clips: [{ startTick: 960, lengthSamples: 20 }] },
    ]);
    expect(sounds[1]).toEqual([[...level(0), ...level(0.5)]]);
  });

  it('reads all kinds of samples in both byte orders', () => {
    for (const kind of [3, 4, 6] as const) {
      for (const big of [false, true]) {
        expect([...readAu(au([0.5, -0.25, -1], { kind, big }).buffer)]).toEqual([0.5, -0.25, -1]);
      }
    }
    expect(() => readAu(new ArrayBuffer(30))).toThrow(RangeError);
  });

  it('says when the folder is missing, or the file is broken', async () => {
    const code = (xml: string) => open(xml, {}).catch((e: { code: string }) => e.code);
    const xml = oldAup([{ start: 0, xml: simple('b1.au', 10) }], 10);
    expect(await code(xml)).toBe('format-audacity.noFolder');
    expect(await code(xml.slice(0, -30))).toBe('format-audacity.broken');
  });

  it('finds the projects among the files', () => {
    const chosen = ['b/Two.aup3', 'a/One.AUP', '__MACOSX/a/._One.aup', 'a/One_data/e1.au', 'a/One.aup.bak'];
    const all = files(Object.fromEntries(chosen.map((path) => [path, ''])));
    expect(projectsIn(all)).toEqual(['a/One.AUP', 'b/Two.aup3']);
    expect([...fromList([new File([], 'x.aup')]).keys()]).toEqual(['x.aup']);
  });

  it('takes a dropped folder with all that is in it', async () => {
    const file = (fullPath: string) => ({ isFile: true, fullPath, file: (done: (f: File) => void) => done(new File([fullPath], 'x')) });
    const folder = (fullPath: string, parts: object[][]) => ({
      fullPath,
      createReader: () => {
        const left = [...parts, []];
        return { readEntries: (done: (e: object[]) => void) => done(left.shift()!) };
      },
    });
    const items = [
      file('/One.aup'),
      folder('/One_data', [[file('/One_data/a.au')], [folder('/One_data/d00', [[file('/One_data/d00/b.au')]])]]),
    ];
    const dropped = await fromDrop({ files: [], items: items.map((e) => ({ webkitGetAsEntry: () => e })) } as unknown as DataTransfer);
    expect([...dropped.keys()]).toEqual(['/One.aup', '/One_data/a.au', '/One_data/d00/b.au']);
    expect(await (await dropped.get('/One_data/a.au')!()).text()).toBe('/One_data/a.au');
  });
});
