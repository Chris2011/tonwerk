import type { History } from '@/commands/history';
import type { CommandRegistry, JsonSchema } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import { toast } from '@/toast/toasts';
import type { ProjectSession } from './projectSession';
import type { ProjectStore } from './projectStore';
import { createTrack, newId } from './schema';
import type { Project, TrackKind } from './types';

const idParams = {
  type: 'object',
  properties: { id: { type: 'string', description: 'Project id' } },
  required: ['id'],
} satisfies JsonSchema;
const TRACK_KINDS: TrackKind[] = ['audio', 'instrument', 'tab', 'chords'];

/** Project, track and undo/redo commands. Commands with parameters are not listed in the palette. */
export function registerProjectCommands(
  commands: CommandRegistry,
  store: ProjectStore,
  history: History<Project>,
  session: ProjectSession,
): Disposable[] {
  const track = (id: string) => {
    const t = store.project.tracks.find((x) => x.id === id);
    if (!t) {
      throw new AppError('track.notFound', 'Track not found', { id });
    }
    return t;
  };
  return [
    commands.register({
      id: 'project.get',
      title: 'commands.projectGet',
      category: 'project',
      palette: false,
      description: 'The open project: title, tempo and meter maps, tracks and notes.',
      readOnly: true,
      run: () => store.project,
    }),
    commands.register({
      id: 'project.new',
      title: 'commands.projectNew',
      category: 'project',
      description: 'Starts a new empty project; the open one is saved first. Returns its id.',
      params: { type: 'object', properties: { title: { type: 'string' } } },
      run: (p?: { title?: string }) => session.create(p?.title),
    }),
    commands.register({
      id: 'project.list',
      title: 'commands.projectList',
      palette: false,
      description: 'Every saved project: id, title, when it changed last, and which one is open.',
      readOnly: true,
      run: () => session.list(),
    }),
    commands.register({
      id: 'project.save',
      title: 'commands.projectSave',
      category: 'project',
      keybinding: 'Mod+S',
      description: 'Saves the open project now; it is saved by itself after every change anyway.',
      run: async () => {
        await session.save();
        toast({ kind: 'success', text: 'commands.projectSaved' });
      },
    }),
    commands.register({
      id: 'project.open',
      title: 'commands.projectOpen',
      palette: false,
      description: 'Opens a saved project in place of the open one, which is saved first. Fails if another tab has it open.',
      params: idParams,
      run: (p: { id: string }) => session.open(String(p?.id)),
    }),
    commands.register({
      id: 'project.copy',
      title: 'commands.projectCopy',
      palette: false,
      description: 'Copies a saved project, without opening the copy. Returns its id.',
      params: { ...idParams, properties: { ...idParams.properties, title: { type: 'string', description: 'Name of the copy' } } },
      run: (p: { id: string; title?: string }) => session.copy(String(p?.id), p?.title?.trim() || undefined),
    }),
    commands.register({
      id: 'project.delete',
      title: 'commands.projectDelete',
      palette: false,
      description: 'Deletes a project for good – this cannot be undone. Instead of the open one a new one begins.',
      params: idParams,
      run: (p: { id: string }) => session.remove(String(p?.id)),
    }),
    commands.register({
      id: 'project.rename',
      title: 'commands.projectRename',
      palette: false,
      undoable: true,
      description: 'Renames the open project, or the saved one with this id.',
      params: {
        type: 'object',
        properties: { title: { type: 'string' }, id: { type: 'string', description: 'Project id; default: the open one' } },
        required: ['title'],
      },
      run: async (p: { title: string; id?: string }) => {
        const title = p?.title?.trim();
        if (!title) {
          throw new AppError('project.emptyTitle', 'Title must not be empty');
        }
        if (p.id !== undefined && p.id !== store.project.id) {
          await session.rename(p.id, title);
          return;
        }
        store.project.title = title;
      },
    }),
    commands.register({
      id: 'track.add',
      title: 'commands.trackAdd',
      palette: false,
      undoable: true,
      description: 'Adds a track to the project.',
      params: { type: 'object', properties: { kind: { type: 'string', enum: TRACK_KINDS }, name: { type: 'string' } }, required: ['kind'] },
      run: (p: { kind: TrackKind; name?: string }) => {
        if (!TRACK_KINDS.includes(p?.kind)) {
          throw new AppError('track.invalidKind', 'Unknown track kind', { kind: String(p?.kind) });
        }
        const t = createTrack(p.kind, p.name ?? p.kind, store.project.tracks.length);
        store.project.tracks.push(t);
        return t.id;
      },
    }),
    commands.register({
      id: 'track.remove',
      title: 'commands.trackRemove',
      palette: false,
      undoable: true,
      description: 'Removes a track from the project.',
      params: { type: 'object', properties: { id: { type: 'string', description: 'Track id' } }, required: ['id'] },
      run: (p: { id: string }) => {
        track(p?.id);
        store.project.tracks = store.project.tracks.filter((t) => t.id !== p.id);
      },
    }),
    commands.register({
      id: 'track.set',
      title: 'commands.trackSet',
      palette: false,
      undoable: true,
      description: 'Changes a track: mute, solo, hidden, name, volume (dB), pan (-1 … 1).',
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          mute: { type: 'boolean' },
          solo: { type: 'boolean' },
          hidden: { type: 'boolean' },
          name: { type: 'string' },
          volumeDb: { type: 'number' },
          pan: { type: 'number', minimum: -1, maximum: 1 },
        },
        required: ['id'],
      },
      run: (p: { id: string; mute?: boolean; solo?: boolean; hidden?: boolean; name?: string; volumeDb?: number; pan?: number }) => {
        const t = track(p?.id);
        if (p.mute !== undefined) {
          t.mute = p.mute;
        }
        if (p.solo !== undefined) {
          t.solo = p.solo;
        }
        if (p.hidden !== undefined) {
          t.hidden = p.hidden;
        }
        if (p.name !== undefined) {
          t.name = p.name;
        }
        if (p.volumeDb !== undefined) {
          t.volumeDb = Math.max(-96, Math.min(12, p.volumeDb));
        }
        if (p.pan !== undefined) {
          t.pan = Math.max(-1, Math.min(1, p.pan));
        }
      },
    }),
    commands.register({
      id: 'clip.add',
      title: 'commands.clipAdd',
      palette: false,
      undoable: true,
      description: 'Puts audio of the audio store on an audio track; returns the id of the clip.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          sourceId: { type: 'string', description: 'Id in the audio store' },
          startTick: { type: 'number', minimum: 0, description: '960 ticks a quarter note' },
          offsetSamples: { type: 'integer', minimum: 0, description: 'Where in the audio the clip begins' },
          lengthSamples: { type: 'integer', minimum: 1 },
        },
        required: ['trackId', 'sourceId', 'startTick', 'lengthSamples'],
      },
      run: (p: { trackId: string; sourceId: string; startTick: number; offsetSamples?: number; lengthSamples: number }) => {
        const t = track(p?.trackId);
        if (t.kind !== 'audio') {
          throw new AppError('track.invalidKind', 'Audio clips need an audio track', { kind: t.kind });
        }
        const offsetSamples = p.offsetSamples ?? 0;
        if (!(p.startTick >= 0 && offsetSamples >= 0 && p.lengthSamples > 0)) {
          throw new AppError('clip.invalid', 'A clip needs a start, an offset and a length');
        }
        const id = newId();
        const { sourceId, startTick, lengthSamples } = p;
        t.clips.push({ id, sourceId, startTick, offsetSamples, lengthSamples, gainDb: 0, fadeInSamples: 0, fadeOutSamples: 0 });
        return id;
      },
    }),
    commands.register({
      id: 'project.setTempo',
      title: 'commands.projectSetTempo',
      palette: false,
      undoable: true,
      description: 'Sets one tempo for the whole project (20–400 beats per minute).',
      params: { type: 'object', properties: { bpm: { type: 'number', minimum: 20, maximum: 400 } }, required: ['bpm'] },
      run: (p: { bpm: number }) => {
        if (!(p?.bpm >= 20 && p.bpm <= 400)) {
          throw new AppError('project.invalidTempo', 'Tempo outside 20–400 BPM');
        }
        store.project.tempoMap = [{ tick: 0, bpm: p.bpm }];
      },
    }),
    commands.register({
      id: 'edit.undo',
      title: 'commands.undo',
      category: 'edit',
      keybinding: 'Mod+Z',
      when: () => history.canUndo,
      run: () => history.undo(),
    }),
    commands.register({
      id: 'edit.redo',
      title: 'commands.redo',
      category: 'edit',
      keybinding: ['Mod+Shift+Z', 'Mod+Y'],
      when: () => history.canRedo,
      run: () => history.redo(),
    }),
  ];
}
