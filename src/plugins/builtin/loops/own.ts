import { AppError, type PluginContext } from '@/plugin-api';
import { scaleOf, type Loop, type LoopNote } from './loops';

/** A loop of one's own: a clip of notes, with the scale it was made in. */
export interface OwnLoop extends Loop {
  name: string;
  /** The tonic (pitch class) of the major key with its notes. */
  scale: number;
}

const KEY = 'own';

/** The scale of the open song; one that says no key is taken to be in C major. */
export const songScale = (ctx: PluginContext): number => scaleOf(ctx.project.get().keyMap[0] ?? { tonic: 0, mode: 'major' });

/** Loops of one's own, newest first, in the plugin's storage. */
export function createOwn(ctx: PluginContext) {
  const list = () => ctx.storage.get<OwnLoop[]>(KEY, []);
  const store = (all: OwnLoop[]) => ctx.storage.set(KEY, all);
  return {
    list,
    async keep(clipId: string): Promise<string> {
      for (const track of ctx.project.get().tracks) {
        const clip = track.kind === 'instrument' ? track.clips.find((c) => c.id === clipId) : undefined;
        if (track.kind !== 'instrument' || !clip) {
          continue;
        }
        const type = ctx.services.get('instruments').forTrack(track.instrument);
        const loop: OwnLoop = {
          id: crypto.randomUUID(),
          name: clip.name ? `${track.name} – ${clip.name}` : track.name,
          // an imported track names a General MIDI program: the instrument that plays it here
          instrumentId: 'instrumentId' in track.instrument ? track.instrument.instrumentId : (type?.id ?? ''),
          drums: !!type?.drums,
          scale: songScale(ctx),
          lengthTicks: clip.lengthTicks,
          notes: clip.notes.map((n): LoopNote => ({ ...n })),
        };
        await store([loop, ...(await list())]);
        return loop.id;
      }
      throw new AppError('clip.notFound', 'No note clip has this id', { id: clipId });
    },
    async rename(id: string, name: string): Promise<void> {
      await store((await list()).map((loop) => (loop.id === id ? { ...loop, name: name.trim() || loop.name } : loop)));
    },
    async remove(id: string): Promise<void> {
      await store((await list()).filter((loop) => loop.id !== id));
    },
  };
}
