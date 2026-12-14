import { AppError, unzip, zip, type PluginContext, type Project } from '@/plugin-api';
import { keyOf, type Snapshot } from './snapshots';

/** What a `.tonwerk` file holds besides the recordings (`audio/<id>.wav`). */
interface Manifest {
  format: 'tonwerk';
  version: 1;
  project: Project;
  snapshots: Snapshot[];
}

const MANIFEST = 'tonwerk.json';
/** The recordings a song plays and keeps as takes. */
const sourcesOf = (project: Project) =>
  project.tracks.flatMap((t) =>
    t.kind === 'audio' ? [...t.clips, ...(t.takes ?? []).flatMap((take) => take.clips)].map((c) => c.sourceId) : [],
  );

/** The open song as one file with all its recordings – and, if asked, its snapshots and theirs. */
export async function saveArchive(ctx: PluginContext, snapshots: Snapshot[]): Promise<{ data: Blob; name: string }> {
  const project = JSON.parse(JSON.stringify(ctx.project.get())) as Project;
  const store = ctx.services.get('audio').store;
  const ids = new Set([project, ...snapshots.map((s) => s.project)].flatMap(sourcesOf));
  const manifest: Manifest = { format: 'tonwerk', version: 1, project, snapshots };
  const audio = await Promise.all([...ids].map(async (id) => ({ name: `audio/${id}.wav`, data: await store.file(id) })));
  const data = await zip([{ name: MANIFEST, data: new Blob([JSON.stringify(manifest)]) }, ...audio]);
  return { data, name: `${project.title.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'song'}.tonwerk` };
}

/** A `.tonwerk` file as a new song, with its recordings and snapshots; gives back its id. Throws `snapshots.notArchive`. */
export async function openArchive(ctx: PluginContext, file: Blob): Promise<string> {
  const files = await unzip(file).catch(() => undefined);
  const manifest = await files
    ?.get(MANIFEST)?.()
    .then((blob) => blob.text())
    .then((text) => JSON.parse(text) as Partial<Manifest>)
    .catch(() => undefined);
  if (!files || manifest?.format !== 'tonwerk' || !manifest.project) {
    throw new AppError('snapshots.notArchive', 'Not a .tonwerk file');
  }
  const store = ctx.services.get('audio').store;
  for (const [name, read] of files) {
    const id = /^audio\/(.+)\.wav$/.exec(name)?.[1];
    if (id) {
      await store.put(id, await read());
    }
  }
  const result = await ctx.commands.execute<string>('project.import', { project: manifest.project });
  if (!result.ok) {
    throw result.error;
  }
  if (Array.isArray(manifest.snapshots) && manifest.snapshots.length) {
    await ctx.storage.set(keyOf(result.value), manifest.snapshots);
  }
  return result.value;
}
