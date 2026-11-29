import type { History } from '@/commands/history';
import type { CommandRegistry } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import type { ProjectStore } from './projectStore';
import { createProject, createTrack } from './schema';
import type { Project, TrackKind } from './types';

const TRACK_KINDS: TrackKind[] = ['audio', 'instrument', 'tab', 'chords'];

/** Project, track and undo/redo commands. Commands with parameters are not listed in the palette. */
export function registerProjectCommands(commands: CommandRegistry, store: ProjectStore, history: History<Project>): Disposable[] {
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
      description: 'Starts a new empty project.',
      params: { type: 'object', properties: { title: { type: 'string' } } },
      run: (p?: { title?: string }) => {
        store.project = createProject(p?.title);
        history.clear();
        return store.project.id;
      },
    }),
    commands.register({
      id: 'project.rename',
      title: 'commands.projectRename',
      palette: false,
      undoable: true,
      description: 'Renames the project.',
      params: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] },
      run: (p: { title: string }) => {
        const title = p?.title?.trim();
        if (!title) {
          throw new AppError('project.emptyTitle', 'Title must not be empty');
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
