import { AppError } from '@/plugin-api';
import type { Element } from './document';

/** What was chosen: each file by its path, read only when asked for. */
export type Files = ReadonlyMap<string, () => Promise<Blob>>;

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);
/** A Mac writes ü as two characters, the project as one; Windows does not tell A from a. */
const plain = (text: string) => text.normalize('NFC').toLowerCase();

/** The sound files of a project by name: those in its own folder, or all when that was renamed. */
function soundFiles(files: Files, folders: string[]): Files {
  const all = [...files].map(([path, data]) => [plain(path), data] as const).filter(([path]) => path.endsWith('.au'));
  const own = all.filter(([path]) => path.split('/').some((part) => folders.includes(part)));
  return new Map((own.length ? own : all).map(([path, data]) => [nameOf(path), data]));
}

/** The samples of an AU file: a header with the place where they begin, in the byte order of the computer it was written on. */
export function readAu(bytes: ArrayBuffer): Float32Array {
  const view = new DataView(bytes);
  const magic = bytes.byteLength < 24 ? 0 : view.getUint32(0);
  const little = magic === 0x646e_732e; // "dns.", else ".snd"
  const [from, kind] = magic ? [view.getUint32(4, little), view.getUint32(12, little)] : [0, 0];
  const size = { 3: 2, 4: 3, 6: 4 }[kind];
  if (!(little || magic === 0x2e73_6e64) || !size || from < 24 || from > bytes.byteLength) {
    throw new RangeError('Not a sound file of Audacity');
  }
  const read = {
    2: (at: number) => view.getInt16(at, little) / 0x8000,
    3: (at: number) =>
      (little ? (view.getInt8(at + 2) << 16) | view.getUint16(at, true) : (view.getInt16(at) << 8) | view.getUint8(at + 2)) / 0x80_0000,
    4: (at: number) => view.getFloat32(at, little),
  }[size]!;
  return Float32Array.from({ length: Math.floor((bytes.byteLength - from) / size) }, (_, i) => read(from + i * size));
}

/**
 * A project of Audacity 1.2 to 2.4 (`.aup`): an XML file, and a folder of short sound files beside it. Returned as the
 * document of a newer one, its blocks numbered; what is not there is silent and `missing`. Throws
 * `format-audacity.noFolder` when none of its sound files is there.
 */
export async function readOldProject(file: File, files: Files) {
  const document = new DOMParser().parseFromString(await file.text(), 'application/xml');
  const top = document.documentElement;
  if (document.querySelector('parsererror') || !['project', 'audacityproject'].includes(top?.tagName)) {
    throw new RangeError('The project is not well-formed');
  }
  const folders = [top.getAttribute('projname') ?? '', file.name.replace(/\.[^.]+$/, '_data')].map(plain);
  const sounds = soundFiles(files, folders);
  const numbers = new Map<string, number>();
  let missing = false;

  /** The number of what a `waveblock` holds; −n is n samples of silence. */
  const blockOf = (block: globalThis.Element): number => {
    const name = plain(block.getAttribute('filename') ?? '');
    if (block.tagName === 'simpleblockfile' && sounds.has(name)) {
      numbers.set(name, numbers.get(name) ?? numbers.size + 1);
      return numbers.get(name)!;
    }
    // others name a recording elsewhere on that computer
    missing ||= block.tagName !== 'silentblockfile';
    return -Number(block.getAttribute('len') ?? block.getAttribute('aliaslen') ?? 0);
  };
  const elementOf = (from: globalThis.Element): Element => {
    const attributes: Element['attributes'] = Object.fromEntries([...from.attributes].map((a) => [a.name, a.value]));
    if (from.tagName === 'waveblock' && from.children[0]) {
      attributes.blockid = blockOf(from.children[0]);
    }
    const children = [...from.children].map(elementOf);
    // Audacity 1.2 knew no clips: the track is one
    if (from.tagName === 'wavetrack' && children.some((c) => c.name === 'sequence')) {
      return { name: 'wavetrack', attributes, children: [{ name: 'waveclip', attributes: { offset: attributes.offset ?? 0 }, children }] };
    }
    return { name: from.tagName, attributes, children };
  };
  const root = elementOf(top);
  if (missing && !numbers.size) {
    throw new AppError('format-audacity.noFolder', 'The sound files of the project are not there');
  }
  const names = [...numbers.keys()];
  return { root, missing, block: async (id: number) => readAu(await (await sounds.get(names[id - 1]!)!()).arrayBuffer()) };
}
