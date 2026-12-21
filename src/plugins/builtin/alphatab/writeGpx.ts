import { unzip } from '@/plugin-api';

const SECTOR = 4096;

/**
 * Guitar Pro 6 (`.gpx`): the score as GPIF XML – the same as inside a GP7 file, which alphaTab writes – in Guitar Pro
 * 6's own container: "BCFS", then sectors of 4096 bytes; sector 1 names the file `score.gpif`, its size and the
 * sectors it lies in, from sector 2 on. Left uncompressed, which readers of GPX take as it is (no "BCFZ").
 * shortcut: only `score.gpif`; Guitar Pro 6 keeps its page layout in further files and builds its own without them.
 */
export async function writeGpx(gp7: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const entries = await unzip(new Blob([gp7]));
  const open = entries.get('Content/score.gpif');
  if (!open) {
    throw new Error('the GP7 file has no score.gpif');
  }
  const gpif = new Uint8Array(await (await open()).arrayBuffer());
  const sectors = Math.max(1, Math.ceil(gpif.length / SECTOR));
  const out = new Uint8Array(4 + SECTOR * (2 + sectors));
  const view = new DataView(out.buffer);
  out.set(new TextEncoder().encode('BCFS'), 0);
  const entry = 4 + SECTOR;
  view.setInt32(entry, 2, true); // a file
  out.set(new TextEncoder().encode('score.gpif'), entry + 4);
  view.setInt32(entry + 140, gpif.length, true);
  for (let i = 0; i < sectors; i++) {
    view.setInt32(entry + 148 + 4 * i, 2 + i, true);
  }
  out.set(gpif, 4 + 2 * SECTOR);
  return out;
}
