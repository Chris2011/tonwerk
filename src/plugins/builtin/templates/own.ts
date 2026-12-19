import { AppError, type PluginContext, type Project, type Track } from '@/plugin-api';
import { execute } from './fill';

/** A template of one's own: a song, or a single track. */
interface OwnTemplate {
  id: string;
  name: string;
  project?: Project;
  track?: Track;
}
export interface OwnInfo {
  id: string;
  name: string;
  kind: 'song' | 'track';
}

const KEY = 'own';
const copy = <T>(value: unknown) => JSON.parse(JSON.stringify(value)) as T;

/** Takes what was recorded off a track. */
function forget(track: Extract<Track, { kind: 'audio' }>): void {
  track.clips = [];
  delete track.takes;
  delete track.activeTake;
  delete track.comp;
}

/**
 * Templates of one's own, newest first, in the plugin's storage. A recording kept in one is not cleared as long as the
 * template is there: the audio store looks through the storage of the plugins too.
 */
export function createOwn(ctx: PluginContext) {
  const all = () => ctx.storage.get<OwnTemplate[]>(KEY, []);
  const store = (list: OwnTemplate[]) => ctx.storage.set(KEY, list);
  async function find(id: string): Promise<{ list: OwnTemplate[]; template: OwnTemplate }> {
    const list = await all();
    const template = list.find((own) => own.id === id);
    if (!template) {
      throw new AppError('templates.notFound', 'Template not found', { id });
    }
    return { list, template };
  }
  async function add(template: Omit<OwnTemplate, 'id'>): Promise<string> {
    const id = crypto.randomUUID();
    await store([{ id, ...template }, ...(await all())]);
    return id;
  }
  return {
    list: async (): Promise<OwnInfo[]> => (await all()).map(({ id, name, track }) => ({ id, name, kind: track ? 'track' : 'song' })),
    keepSong(name = '', recordings = false): Promise<string> {
      const project = copy<Project>(ctx.project.get());
      if (!recordings) {
        project.tracks.forEach((track) => track.kind === 'audio' && forget(track));
        delete project.followFrom;
      }
      return add({ name: name.trim() || project.title, project });
    },
    async keepTrack(trackId: string): Promise<string> {
      const track = ctx.project.get().tracks.find((t) => t.id === trackId);
      if (track?.kind !== 'audio' && track?.kind !== 'instrument') {
        throw new AppError('track.notFound', 'No audio or instrument track with this id', { id: trackId });
      }
      // only how it sounds (`track.addLike`): no music, and no recording held on to
      const kept = copy<Track>(track);
      if (kept.kind === 'audio') {
        forget(kept);
      } else if (kept.kind === 'instrument') {
        kept.clips = [];
        delete kept.lyrics;
      }
      return add({ name: kept.name, track: kept });
    },
    /** A song to open, named like its template. */
    async song(id: string): Promise<Project> {
      const { template } = await find(id);
      if (!template.project) {
        throw new AppError('templates.notFound', 'Not a template of a song', { id });
      }
      return { ...template.project, title: template.name };
    },
    async addTrack(id: string): Promise<string> {
      const { template } = await find(id);
      return execute(ctx, 'track.addLike', { track: { ...template.track, name: template.name } });
    },
    async rename(id: string, name: string): Promise<void> {
      const { list, template } = await find(id);
      template.name = name.trim() || template.name;
      await store(list);
    },
    async remove(id: string): Promise<void> {
      const { list } = await find(id);
      await store(list.filter((own) => own.id !== id));
    },
  };
}
