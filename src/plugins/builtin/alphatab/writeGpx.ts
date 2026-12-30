import { unzip } from '@/plugin-api';

const SECTOR = 4096;

/** What goes in, by its name in the GP7 file: the score, and which tracks are shown as a tab. */
const FILES = { 'Content/score.gpif': 'score.gpif', 'Content/PartConfiguration': 'PartConfiguration' };

/**
 * Guitar Pro 6 (`.gpx`): the score as GPIF XML – the same as inside a GP7 file, which alphaTab writes – in Guitar Pro
 * 6's own container: "BCFS", then sectors of 4096 bytes, the first one empty; each file has a sector with its name, its
 * size and the sectors it lies in, and then those. Left uncompressed, which readers of GPX take as it is (no "BCFZ").
 * shortcut: Guitar Pro 6 keeps its page layout in further files and builds its own without them.
 */
export async function writeGpx(gp7: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const entries = await unzip(new Blob([gp7]));
  const parts: Uint8Array<ArrayBuffer>[] = [new Uint8Array(SECTOR)];
  for (const [from, name] of Object.entries(FILES)) {
    const open = entries.get(from);
    if (!open) {
      throw new Error(`the GP7 file has no ${name}`);
    }
    const data = new Uint8Array(await (await open()).arrayBuffer());
    const sectors = Math.max(1, Math.ceil(data.length / SECTOR));
    const out = new Uint8Array(SECTOR * (1 + sectors));
    const view = new DataView(out.buffer);
    view.setInt32(0, 2, true); // a file
    out.set(new TextEncoder().encode(name), 4);
    view.setInt32(140, data.length, true);
    const first = parts.reduce((sum, p) => sum + p.length, 0) / SECTOR + 1;
    for (let i = 0; i < sectors; i++) {
      view.setInt32(148 + 4 * i, first + i, true);
    }
    out.set(data, SECTOR);
    parts.push(out);
  }
  return new Uint8Array(await new Blob(['BCFS', ...parts]).arrayBuffer());
}
