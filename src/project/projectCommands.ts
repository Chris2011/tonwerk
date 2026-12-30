import type { History } from '@/commands/history';
import type { CommandRegistry, JsonSchema } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import { toast } from '@/toast/toasts';
import type { ProjectSession } from './projectSession';
import type { ProjectStore } from './projectStore';
import { createTrack, migrateProject, newId } from './schema';
import { AUTOMATION_RANGE, controlTarget, insertTarget } from './automation';
import { MASTER, type AutomationTarget, type BusTrack, type Project, type SmartControl, type Track, type TrackKind } from './types';
import { feeds, isFolder } from './routing';

const idParams = {
  type: 'object',
  properties: { id: { type: 'string', description: 'Project id' } },
  required: ['id'],
} satisfies JsonSchema;
/** Insert slots a track has. */
const MAX_INSERTS = 8;
const TRACK_KINDS: TrackKind[] = ['audio', 'instrument', 'tab', 'chords', 'bus'];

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
  const sendOf = (trackId: string, id: string) => {
    const send = track(trackId).sends.find((s) => s.id === id);
    if (!send) {
      throw new AppError('send.notFound', 'Send not found', { id });
    }
    return send;
  };
  // the master's effects (mastering) are reached as the track `master`
  const slotsOf = (trackId: string) => (trackId === MASTER ? (store.project.masterInserts ??= []) : track(trackId).inserts);
  const insertOf = (trackId: string, id: string) => {
    const slot = slotsOf(trackId).find((s) => s.id === id);
    if (!slot) {
      throw new AppError('insert.notFound', 'Insert not found', { id });
    }
    return slot;
  };
  const vcaOf = (id: string) => {
    const vca = store.project.vcas?.find((v) => v.id === id);
    if (!vca) {
      throw new AppError('vca.notFound', 'VCA fader not found', { id });
    }
    return vca;
  };
  const folderOf = (id: string) => {
    const t = track(id);
    if (!isFolder(t)) {
      throw new AppError('folder.invalid', 'Tracks go into a folder, folders into none', { id });
    }
    return t;
  };
  /** Puts a track right behind another one, or first. */
  const placeAfter = (t: Track, before: Track | undefined) => {
    const { tracks } = store.project;
    const [taken] = tracks.splice(tracks.indexOf(t), 1);
    tracks.splice(before ? tracks.indexOf(before) + 1 : 0, 0, taken!);
  };
  /** A track into a folder, behind what is in it, or with `undefined` out of its own, behind that folder. */
  const putInto = (t: Track, folder: Track | undefined) => {
    if (t.kind === 'bus') {
      throw new AppError('folder.invalid', 'Tracks go into a folder, folders into none', { id: t.id });
    }
    if (folder && feeds(store.project.tracks, folder.id, t.id)) {
      throw new AppError('insert.loop', 'The folder drives an effect of this track: the sound would go round in a loop');
    }
    const around = folder ?? store.project.tracks.find((x) => x.id === t.folder);
    if (!around || t.folder === folder?.id) {
      return;
    }
    const last = store.project.tracks.filter((x) => x.folder === around.id && x !== t).at(-1) ?? around;
    placeAfter(t, last);
    if (folder) {
      t.folder = folder.id;
    } else {
      delete t.folder;
    }
  };
  const controlOf = (t: Track, id: string) => {
    const control = t.controls?.find((c) => c.id === id);
    if (!control) {
      throw new AppError('control.notFound', 'Smart control not found', { id });
    }
    return control;
  };
  /** Targets of a smart control as given: volume, pan or a knob of an effect the track has, with two numbers. */
  const mapsOf = (t: Track, given: unknown): SmartControl['maps'] => {
    const maps = (Array.isArray(given) ? given : []).map((m) => ({ target: m?.target, from: Number(m?.from), to: Number(m?.to) }));
    const there = (target: string) =>
      target === 'volume' || target === 'pan' || t.inserts.some((slot) => slot.id === insertTarget(target as AutomationTarget)?.slot);
    if (!maps.every((m) => typeof m.target === 'string' && there(m.target) && Number.isFinite(m.from) && Number.isFinite(m.to))) {
      throw new AppError('control.invalid', 'A control turns volume, pan or a knob of an effect on its track, between two numbers');
    }
    return maps;
  };
  /** Turns what a control is mapped to: each target at its place between its two ends. */
  const turn = (t: Track, control: SmartControl) => {
    for (const { target, from, to } of control.maps) {
      const value = from + (to - from) * control.value;
      const knob = insertTarget(target);
      if (knob) {
        const slot = t.inserts.find((s) => s.id === knob.slot);
        if (slot) {
          slot.params[knob.knob] = value;
        }
      } else if (target === 'volume') {
        t.volumeDb = clampDb(value);
      } else {
        t.pan = Math.max(-1, Math.min(1, value));
      }
    }
  };
  /** The tempo the recordings were made for, kept until they follow the new one (`audio.followTempo`); without any there is nothing to follow. */
  const rememberTempo = () => {
    if (store.project.tracks.some((t) => t.kind === 'audio' && t.clips.length)) {
      store.project.followFrom ??= store.project.tempoMap.map((t) => ({ ...t }));
    }
  };
  /** Knobs as given: only numbers. */
  const numbers = (given: unknown): Record<string, number> =>
    Object.fromEntries(
      Object.entries(given && typeof given === 'object' ? given : {}).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)),
    );
  const clampDb = (db: number) => Math.max(-96, Math.min(12, Number(db) || 0));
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
      id: 'project.import',
      title: 'commands.projectImport',
      palette: false,
      description: 'Saves project data from elsewhere (a `.tonwerk` archive) as a new project, without opening it. Returns its id.',
      params: { type: 'object', properties: { project: { type: 'object' } }, required: ['project'] },
      run: (p: { project: unknown }) => {
        const result = migrateProject(p?.project);
        if (!result.ok) {
          throw result.error;
        }
        return session.add(result.value);
      },
    }),
    commands.register({
      id: 'project.restore',
      title: 'commands.projectRestore',
      palette: false,
      undoable: true,
      description: 'Puts a kept state of the open project back (a snapshot): everything but its id. Undo brings back what was there.',
      params: {
        type: 'object',
        properties: { project: { type: 'object', description: 'Project data, as `project.get` gives it' } },
        required: ['project'],
      },
      run: (p: { project: unknown }) => {
        const result = migrateProject(p?.project);
        if (!result.ok) {
          throw result.error;
        }
        const next: Record<string, unknown> = { ...structuredClone(result.value), id: store.project.id };
        const now = store.project as unknown as Record<string, unknown>;
        for (const key of Object.keys(now).filter((k) => !(k in next))) {
          delete now[key];
        }
        Object.assign(now, next);
      },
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
      id: 'track.addLike',
      title: 'commands.trackAddLike',
      palette: false,
      undoable: true,
      description:
        'Adds an audio, instrument or bus track set up like the one given (as `project.get` shows it, of any song): its sound, effects, knobs, levels and sends, without its clips. Returns its id.',
      params: { type: 'object', properties: { track: { type: 'object' } }, required: ['track'] },
      run: (p: { track: Track }) => {
        // a copy of its own, free of Vue's proxies
        const like = JSON.parse(JSON.stringify(p?.track ?? {})) as Track;
        const { tracks } = store.project;
        if (like.kind !== 'audio' && like.kind !== 'instrument' && like.kind !== 'bus') {
          throw new AppError('track.invalidKind', 'Only audio, instrument and bus tracks', { kind: String(like.kind) });
        }
        const t = createTrack(like.kind, String(like.name || like.kind), tracks.length);
        t.volumeDb = clampDb(like.volumeDb);
        t.pan = Math.max(-1, Math.min(1, Number(like.pan) || 0));
        if (like.trimDb !== undefined) {
          t.trimDb = Math.max(-24, Math.min(24, Number(like.trimDb) || 0));
        }
        if (like.phase !== undefined) {
          t.phase = !!like.phase;
        }
        if (like.controls) {
          t.controls = like.controls;
        }
        // what it sends to or listens to may belong to another song
        const there = (id: string) => tracks.some((x) => x.id === id);
        t.inserts = (like.inserts ?? []).slice(0, MAX_INSERTS).map(({ key, ...slot }) => (key && there(key) ? { ...slot, key } : slot));
        t.sends = t.kind === 'bus' ? [] : (like.sends ?? []).filter((send) => there(send.target));
        if (t.kind === 'instrument' && like.kind === 'instrument' && like.instrument) {
          t.instrument = like.instrument;
        }
        if (t.kind === 'instrument' && like.kind === 'instrument' && like.noteEffects) {
          t.noteEffects = like.noteEffects;
        }
        tracks.push(t);
        return t.id;
      },
    }),
    commands.register({
      id: 'track.remove',
      title: 'commands.trackRemove',
      palette: false,
      undoable: true,
      description: 'Removes a track from the project. The tracks in a folder stay, without it.',
      params: { type: 'object', properties: { id: { type: 'string', description: 'Track id' } }, required: ['id'] },
      run: (p: { id: string }) => {
        track(p?.id);
        // nothing sends to what is gone, nor listens to it
        for (const t of store.project.tracks) {
          const at = t.sends.findIndex((s) => s.target === p.id);
          if (at >= 0) {
            t.sends.splice(at, 1);
          }
          t.inserts.filter((slot) => slot.key === p.id).forEach((slot) => delete slot.key);
          if (t.folder === p.id) {
            delete t.folder;
          }
        }
        // in place: `filter` would put Vue's proxies into the project, and those cannot be cloned for undo
        store.project.tracks.splice(
          store.project.tracks.findIndex((t) => t.id === p.id),
          1,
        );
      },
    }),
    commands.register({
      id: 'track.set',
      title: 'commands.trackSet',
      palette: false,
      undoable: true,
      description:
        'Changes a track: mute, solo, hidden, name, volume (dB), pan (-1 … 1), trim before the effects (dB, −24 … 24), phase turned; the instrument of an instrument track; whether a folder is folded; whether a track is frozen (played as audio made beforehand, to save work).',
      // a fader or a knob moved: one undo step for the whole move
      merge: (p: { id: string; volumeDb?: number; pan?: number; trimDb?: number }) =>
        p && (p.volumeDb !== undefined || p.pan !== undefined || p.trimDb !== undefined)
          ? `track.set:${p.id}:${Object.keys(p).sort().join()}`
          : undefined,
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
          trimDb: { type: 'number', minimum: -24, maximum: 24 },
          phase: { type: 'boolean' },
          vca: { type: 'string', description: 'Id of a VCA fader to follow; an empty string for none' },
          frozen: { type: 'boolean', description: 'An audio or instrument track whose effects listen to no other track' },
          folded: { type: 'boolean', description: 'A folder only: its tracks shown as one row' },
          instrumentId: { type: 'string', description: 'An instrument track only; ids from the instruments service' },
          instrumentState: { type: 'string', description: 'What its instrument keeps, as text that only the instrument understands' },
        },
        required: ['id'],
      },
      run: (p: {
        id: string;
        mute?: boolean;
        solo?: boolean;
        hidden?: boolean;
        name?: string;
        volumeDb?: number;
        pan?: number;
        trimDb?: number;
        phase?: boolean;
        vca?: string;
        frozen?: boolean;
        folded?: boolean;
        instrumentId?: string;
        instrumentState?: string;
      }) => {
        const t = track(p?.id);
        if (p.folded !== undefined) {
          (folderOf(p.id) as BusTrack).folded = !!p.folded;
        }
        if (p.frozen) {
          if ((t.kind !== 'audio' && t.kind !== 'instrument') || t.inserts.some((slot) => slot.key && !slot.bypass)) {
            throw new AppError('track.cannotFreeze', 'An effect of it listens to another track, or it plays nothing itself');
          }
          t.frozen = true;
        } else if (p.frozen === false) {
          delete t.frozen;
        }
        if (p.instrumentId !== undefined) {
          if (t.kind !== 'instrument') {
            throw new AppError('track.invalidKind', 'Only an instrument track has an instrument', { kind: t.kind });
          }
          t.instrument = { instrumentId: String(p.instrumentId) };
        }
        if (p.instrumentState !== undefined && t.kind === 'instrument' && 'instrumentId' in t.instrument) {
          t.instrument.state = String(p.instrumentState);
        }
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
        if (p.trimDb !== undefined) {
          t.trimDb = Math.max(-24, Math.min(24, Number(p.trimDb) || 0));
        }
        if (p.phase !== undefined) {
          t.phase = !!p.phase;
        }
        if (p.vca) {
          vcaOf(p.vca);
          t.vca = p.vca;
        } else if (p.vca === '') {
          delete t.vca;
        }
      },
    }),
    commands.register({
      id: 'folder.add',
      title: 'commands.folderAdd',
      palette: false,
      undoable: true,
      description:
        'Adds a folder with tracks in it, where the first of them was. They play through it: it is a bus with a fader, effects and sends of its own. Returns its id.',
      params: {
        type: 'object',
        properties: { name: { type: 'string' }, trackIds: { type: 'array', items: { type: 'string' } } },
        required: ['name', 'trackIds'],
      },
      run: (p: { name: string; trackIds: string[] }) => {
        const inside = (Array.isArray(p?.trackIds) ? p.trackIds : []).map(track);
        const { tracks } = store.project;
        const first = inside[0];
        if (!first || inside.some((t) => t.kind === 'bus')) {
          throw new AppError('folder.invalid', 'Tracks go into a folder, folders into none');
        }
        // out of another folder first, so the new one does not land in the middle of it
        putInto(first, undefined);
        const at = tracks.indexOf(first);
        tracks.splice(at, 0, { ...(createTrack('bus', String(p.name || 'Folder'), tracks.length) as BusTrack), folded: false });
        const folder = tracks[at]!;
        inside.forEach((t) => putInto(t, folder));
        return folder.id;
      },
    }),
    commands.register({
      id: 'folder.put',
      title: 'commands.folderPut',
      palette: false,
      undoable: true,
      description: 'Puts a track into a folder, behind the tracks in it; with an empty `folder` out of the one it lies in.',
      params: {
        type: 'object',
        properties: { trackId: { type: 'string' }, folder: { type: 'string', description: 'Id of a folder; empty for none' } },
        required: ['trackId', 'folder'],
      },
      run: (p: { trackId: string; folder: string }) => putInto(track(p?.trackId), p.folder ? folderOf(p.folder) : undefined),
    }),
    commands.register({
      id: 'vca.add',
      title: 'commands.vcaAdd',
      palette: false,
      undoable: true,
      description: 'Adds a VCA fader: tracks that follow it (`track.set` `vca`) get its level added to theirs. Returns its id.',
      params: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
      run: (p: { name: string }) => {
        const id = newId();
        (store.project.vcas ??= []).push({ id, name: String(p?.name || 'VCA'), volumeDb: 0, mute: false });
        return id;
      },
    }),
    commands.register({
      id: 'vca.set',
      title: 'commands.vcaSet',
      palette: false,
      undoable: true,
      description: 'Changes a VCA fader: its level (dB, −96 … 12), mute or name.',
      merge: (p: { id: string; volumeDb?: number }) => (p?.volumeDb !== undefined ? `vca.set:${p.id}` : undefined),
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          volumeDb: { type: 'number', minimum: -96, maximum: 12 },
          mute: { type: 'boolean' },
          name: { type: 'string' },
        },
        required: ['id'],
      },
      run: (p: { id: string; volumeDb?: number; mute?: boolean; name?: string }) => {
        const vca = vcaOf(p?.id);
        if (p.volumeDb !== undefined) {
          vca.volumeDb = clampDb(p.volumeDb);
        }
        if (p.mute !== undefined) {
          vca.mute = !!p.mute;
        }
        if (p.name) {
          vca.name = String(p.name);
        }
      },
    }),
    commands.register({
      id: 'vca.remove',
      title: 'commands.vcaRemove',
      palette: false,
      undoable: true,
      description: 'Removes a VCA fader; its tracks keep their own levels.',
      params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      run: (p: { id: string }) => {
        const vcas = store.project.vcas!;
        vcas.splice(vcas.indexOf(vcaOf(p?.id)), 1);
        store.project.tracks.filter((t) => t.vca === p.id).forEach((t) => delete t.vca);
      },
    }),
    commands.register({
      id: 'project.setMaster',
      title: 'commands.projectSetMaster',
      palette: false,
      undoable: true,
      merge: () => 'project.setMaster',
      description: 'Sets the master fader of the project (dB, −96 … 12).',
      params: { type: 'object', properties: { volumeDb: { type: 'number', minimum: -96, maximum: 12 } }, required: ['volumeDb'] },
      run: (p: { volumeDb: number }) => {
        if (!(p?.volumeDb >= -96 && p.volumeDb <= 12)) {
          throw new AppError('project.invalidVolume', 'The master goes from −96 to 12 dB');
        }
        store.project.masterDb = p.volumeDb;
      },
    }),
    commands.register({
      id: 'automation.set',
      title: 'commands.automationSet',
      palette: false,
      undoable: true,
      merge: (p: { trackId: string; target: string }) => `automation.set:${p?.trackId}:${p?.target}`,
      description:
        "Sets the line of a track's volume (dB), pan (−1 … 1), an effect's knob or a smart control (0 … 1) over the song: points of tick and value; no points takes the lane away.",
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          target: { type: 'string', description: '`volume`, `pan`, `insert:<slot id>:<knob id>` or `control:<control id>`' },
          points: {
            type: 'array',
            items: {
              type: 'object',
              properties: { tick: { type: 'number', minimum: 0 }, value: { type: 'number' } },
              required: ['tick', 'value'],
            },
          },
        },
        required: ['trackId', 'target', 'points'],
      },
      run: (p: { trackId: string; target: AutomationTarget; points: { tick: number; value: number }[] }) => {
        const t = track(p?.trackId);
        const knob = insertTarget(p.target);
        if (knob && !t.inserts.some((slot) => slot.id === knob.slot)) {
          throw new AppError('insert.notFound', 'Insert not found', { id: knob.slot });
        }
        // an effect's range is the effect's: its own knob keeps the value in it
        const control = controlTarget(p.target);
        if (control) {
          controlOf(t, control);
        }
        const range = knob ? [-Infinity, Infinity] : control ? [0, 1] : AUTOMATION_RANGE[p.target as 'volume' | 'pan'];
        if (!range) {
          throw new AppError('automation.invalid', "Volume, pan or an effect's knob can be automated");
        }
        const points = (Array.isArray(p.points) ? p.points : [])
          .map(({ tick, value }) => ({ tick: Number(tick), value: Math.max(range[0], Math.min(range[1], Number(value))) }))
          .filter((point) => point.tick >= 0 && Number.isFinite(point.value))
          .sort((a, b) => a.tick - b.tick);
        const lanes = (t.automation ??= []);
        const at = lanes.findIndex((lane) => lane.target === p.target);
        if (at >= 0) {
          lanes.splice(at, 1);
        }
        if (points.length) {
          lanes.push({ target: p.target, points });
        }
      },
    }),
    commands.register({
      id: 'automation.write',
      title: 'commands.automationWrite',
      palette: false,
      undoable: true,
      // a pass of the song is one undo step
      merge: (p: { trackId: string; target: string }) => `automation.write:${p?.trackId}:${p?.target}`,
      description:
        'Writes a move into a line while the song plays: the points after `from` up to `tick` give way to one at `tick`. A new line holds `before` up to where the move began.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          target: { type: 'string' },
          from: { type: 'number', minimum: 0 },
          tick: { type: 'number', minimum: 0 },
          value: { type: 'number' },
          before: { type: 'number', description: 'The value until the move began, for a line that is new' },
        },
        required: ['trackId', 'target', 'from', 'tick', 'value'],
      },
      run: (p: { trackId: string; target: AutomationTarget; from: number; tick: number; value: number; before?: number }) => {
        const t = track(p?.trackId);
        if (
          !(p.tick >= 0 && p.from >= 0 && Number.isFinite(p.value)) ||
          (p.target !== 'volume' && p.target !== 'pan' && !insertTarget(p.target) && !controlTarget(p.target))
        ) {
          throw new AppError('automation.invalid', 'A move needs a place and a value');
        }
        const lanes = (t.automation ??= []);
        let lane = lanes.find((l) => l.target === p.target);
        if (!lane) {
          lane = { target: p.target, points: [] };
          lanes.push(lane);
        }
        if (!lane.points.length && p.before !== undefined && p.from > 0) {
          lane.points.push({ tick: Math.max(0, p.from - 1), value: p.before });
        }
        const [from, to] = [Math.min(p.from, p.tick), Math.max(p.from, p.tick)];
        // in place, kept in order: what lay under the move gives way
        for (let i = lane.points.length - 1; i >= 0; i--) {
          const at = lane.points[i]!.tick;
          if ((at > from && at <= to) || (from === to && at === to)) {
            lane.points.splice(i, 1);
          }
        }
        const at = lane.points.findIndex((point) => point.tick > p.tick);
        lane.points.splice(at < 0 ? lane.points.length : at, 0, { tick: p.tick, value: p.value });
      },
    }),
    commands.register({
      id: 'control.add',
      title: 'commands.controlAdd',
      palette: false,
      undoable: true,
      description:
        'Adds a smart control to a track: one knob (0 … 1) that turns several things at once – volume, pan or knobs of its effects, each between `from` and `to`. Its knob starts where the first of them is now. Returns its id.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          name: { type: 'string' },
          maps: {
            type: 'array',
            items: {
              type: 'object',
              properties: { target: { type: 'string' }, from: { type: 'number' }, to: { type: 'number' } },
              required: ['target', 'from', 'to'],
            },
          },
        },
        required: ['trackId', 'name'],
      },
      run: (p: { trackId: string; name: string; maps?: SmartControl['maps'] }) => {
        const t = track(p?.trackId);
        const maps = mapsOf(t, p.maps);
        const first = maps[0];
        const knob = first && insertTarget(first.target);
        const now = !first
          ? 0
          : knob
            ? t.inserts.find((s) => s.id === knob.slot)?.params[knob.knob]
            : first.target === 'volume'
              ? t.volumeDb
              : t.pan;
        const value = first && first.to !== first.from && now !== undefined ? (now - first.from) / (first.to - first.from) : 0;
        const id = newId();
        (t.controls ??= []).push({ id, name: String(p.name || 'Control'), value: Math.max(0, Math.min(1, value)), maps });
        return id;
      },
    }),
    commands.register({
      id: 'control.set',
      title: 'commands.controlSet',
      palette: false,
      undoable: true,
      merge: (p: { id: string; value?: number }) => (p?.value !== undefined ? `control.set:${p.id}` : undefined),
      description: 'Turns a smart control (`value` 0 … 1, and with it what it is mapped to), renames it or maps it anew.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          id: { type: 'string' },
          value: { type: 'number', minimum: 0, maximum: 1 },
          name: { type: 'string' },
          maps: { type: 'array', items: { type: 'object' } },
        },
        required: ['trackId', 'id'],
      },
      run: (p: { trackId: string; id: string; value?: number; name?: string; maps?: SmartControl['maps'] }) => {
        const t = track(p?.trackId);
        const control = controlOf(t, p.id);
        if (p.maps !== undefined) {
          control.maps = mapsOf(t, p.maps);
        }
        if (p.name) {
          control.name = String(p.name);
        }
        if (p.value !== undefined) {
          control.value = Math.max(0, Math.min(1, Number(p.value) || 0));
          turn(t, control);
        }
      },
    }),
    commands.register({
      id: 'control.remove',
      title: 'commands.controlRemove',
      palette: false,
      undoable: true,
      description: 'Removes a smart control and its line; what it turned stays where it is.',
      params: { type: 'object', properties: { trackId: { type: 'string' }, id: { type: 'string' } }, required: ['trackId', 'id'] },
      run: (p: { trackId: string; id: string }) => {
        const t = track(p?.trackId);
        const controls = t.controls!;
        controls.splice(controls.indexOf(controlOf(t, p.id)), 1);
        const lanes = t.automation ?? [];
        const at = lanes.findIndex((lane) => lane.target === `control:${p.id}`);
        if (at >= 0) {
          lanes.splice(at, 1);
        }
      },
    }),
    commands.register({
      id: 'insert.add',
      title: 'commands.insertAdd',
      palette: false,
      undoable: true,
      description:
        'Puts an effect in the next free insert slot of a track (8 at most; `master` for the whole mix); returns the id of the slot.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          effect: { type: 'string', description: 'Effect id, from the effects service' },
          params: { type: 'object', description: 'Knobs by id; the others at their defaults' },
        },
        required: ['trackId', 'effect'],
      },
      run: (p: { trackId: string; effect: string; params?: Record<string, number> }) => {
        const inserts = slotsOf(p?.trackId);
        if (inserts.length >= MAX_INSERTS) {
          throw new AppError('insert.full', 'A track has eight insert slots');
        }
        if (!p.effect || typeof p.effect !== 'string') {
          throw new AppError('insert.invalid', 'An insert needs an effect');
        }
        const id = newId();
        inserts.push({ id, effect: p.effect, bypass: false, params: numbers(p.params) });
        return id;
      },
    }),
    commands.register({
      id: 'insert.set',
      title: 'commands.insertSet',
      palette: false,
      undoable: true,
      merge: (p: { id: string; params?: Record<string, number>; state?: string }) =>
        p?.params && p.state === undefined ? `insert.set:${p.id}:${Object.keys(p.params).sort().join()}` : undefined,
      description:
        'Changes an insert: some of its knobs (the others stay), whether it is bypassed, the track that drives it (`key`, sidechain; empty for none), or what it keeps beside its knobs (`state`, text only the effect understands).',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          id: { type: 'string' },
          params: { type: 'object' },
          bypass: { type: 'boolean' },
          state: { type: 'string' },
          key: { type: 'string', description: 'Track id; an empty string takes it away' },
        },
        required: ['trackId', 'id'],
      },
      run: (p: { trackId: string; id: string; params?: Record<string, number>; bypass?: boolean; key?: string; state?: string }) => {
        const slot = insertOf(p?.trackId, p.id);
        if (p.key) {
          track(p.key);
          if (p.trackId === MASTER || p.key === p.trackId || feeds(store.project.tracks, p.trackId, p.key)) {
            throw new AppError('insert.loop', 'That track hears this one already: the sound would go round in a loop');
          }
          slot.key = p.key;
        } else if (p.key === '') {
          delete slot.key;
        }
        if (p.params) {
          Object.assign(slot.params, numbers(p.params));
        }
        if (p.state !== undefined) {
          slot.state = String(p.state);
        }
        if (p.bypass !== undefined) {
          slot.bypass = p.bypass;
        }
      },
    }),
    commands.register({
      id: 'insert.remove',
      title: 'commands.insertRemove',
      palette: false,
      undoable: true,
      description: 'Takes an effect out of its slot.',
      params: { type: 'object', properties: { trackId: { type: 'string' }, id: { type: 'string' } }, required: ['trackId', 'id'] },
      run: (p: { trackId: string; id: string }) => {
        insertOf(p?.trackId, p.id);
        const inserts = slotsOf(p.trackId);
        inserts.splice(
          inserts.findIndex((slot) => slot.id === p.id),
          1,
        );
        if (p.trackId === MASTER) {
          return;
        }
        const t = track(p.trackId);
        const lanes = t.automation ?? [];
        for (let i = lanes.length - 1; i >= 0; i--) {
          if (insertTarget(lanes[i]!.target)?.slot === p.id) {
            lanes.splice(i, 1);
          }
        }
        // the knobs that turned it turn the rest
        // in place: `filter` would put Vue's proxies into the project, and those cannot be cloned for undo
        for (const { maps } of t.controls ?? []) {
          for (let i = maps.length - 1; i >= 0; i--) {
            if (insertTarget(maps[i]!.target)?.slot === p.id) {
              maps.splice(i, 1);
            }
          }
        }
      },
    }),
    commands.register({
      id: 'send.add',
      title: 'commands.sendAdd',
      palette: false,
      undoable: true,
      description: 'Sends a track or a folder to a bus, before or after its fader; returns the id of the send.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          target: { type: 'string', description: 'Id of a bus track' },
          levelDb: { type: 'number', minimum: -96, maximum: 12, description: 'Default −12' },
          preFader: { type: 'boolean' },
        },
        required: ['trackId', 'target'],
      },
      run: (p: { trackId: string; target: string; levelDb?: number; preFader?: boolean }) => {
        const from = track(p?.trackId);
        const to = track(p.target);
        if ((from.kind === 'bus' && !isFolder(from)) || to.kind !== 'bus' || isFolder(to)) {
          throw new AppError('send.invalid', 'Tracks and folders send to buses, buses to nothing');
        }
        if (from.sends.some((s) => s.target === to.id)) {
          throw new AppError('send.twice', 'This track sends to that bus already');
        }
        if (feeds(store.project.tracks, to.id, from.id)) {
          throw new AppError('insert.loop', 'That bus drives an effect of this track: the sound would go round in a loop');
        }
        const id = newId();
        from.sends.push({ id, target: to.id, levelDb: clampDb(p.levelDb ?? -12), preFader: !!p.preFader });
        return id;
      },
    }),
    commands.register({
      id: 'send.set',
      title: 'commands.sendSet',
      palette: false,
      undoable: true,
      merge: (p: { id: string; levelDb?: number }) => (p?.levelDb !== undefined ? `send.set:${p.id}` : undefined),
      description: 'Changes a send: its level (dB) and whether it is taken before the fader.',
      params: {
        type: 'object',
        properties: { trackId: { type: 'string' }, id: { type: 'string' }, levelDb: { type: 'number' }, preFader: { type: 'boolean' } },
        required: ['trackId', 'id'],
      },
      run: (p: { trackId: string; id: string; levelDb?: number; preFader?: boolean }) => {
        const send = sendOf(p?.trackId, p.id);
        if (p.levelDb !== undefined) {
          send.levelDb = clampDb(p.levelDb);
        }
        if (p.preFader !== undefined) {
          send.preFader = p.preFader;
        }
      },
    }),
    commands.register({
      id: 'send.remove',
      title: 'commands.sendRemove',
      palette: false,
      undoable: true,
      description: 'Removes a send.',
      params: { type: 'object', properties: { trackId: { type: 'string' }, id: { type: 'string' } }, required: ['trackId', 'id'] },
      run: (p: { trackId: string; id: string }) => {
        const sends = track(p?.trackId).sends;
        sendOf(p.trackId, p.id);
        sends.splice(
          sends.findIndex((s) => s.id === p.id),
          1,
        );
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
      id: 'project.setKey',
      title: 'commands.projectSetKey',
      palette: false,
      undoable: true,
      description: 'Sets one key for the whole project; the notes there are stay as they are.',
      params: {
        type: 'object',
        properties: {
          tonic: { type: 'integer', minimum: 0, maximum: 11, description: '0 = C … 11 = B' },
          mode: { type: 'string', enum: ['major', 'minor'] },
        },
        required: ['tonic', 'mode'],
      },
      run: (p: { tonic: number; mode: 'major' | 'minor' }) => {
        if (!(Number.isInteger(p?.tonic) && p.tonic >= 0 && p.tonic <= 11 && (p.mode === 'major' || p.mode === 'minor'))) {
          throw new AppError('project.invalidKey', 'A key is a tonic 0–11, major or minor');
        }
        store.project.keyMap = [{ tick: 0, tonic: p.tonic, mode: p.mode }];
      },
    }),
    commands.register({
      id: 'project.setMaps',
      title: 'commands.projectSetMaps',
      palette: false,
      undoable: true,
      description:
        'Replaces all changes of tempo (`tempoMap`), meter (`meterMap`, by bar) or key (`keyMap`) of the project; what is left out stays. Each begins at 0.',
      params: {
        type: 'object',
        properties: Object.fromEntries(
          ['tempoMap', 'meterMap', 'keyMap'].map((map) => [map, { type: 'array', items: { type: 'object' } }]),
        ),
      },
      run: (p: Partial<Pick<Project, 'tempoMap' | 'meterMap' | 'keyMap'>>) => {
        const { tempoMap, meterMap, keyMap } = p ?? {};
        const inOrder = (at: number[]) => at[0] === 0 && at.every((v, i) => Number.isFinite(v) && (i === 0 || v > at[i - 1]!));
        if (tempoMap && !(inOrder(tempoMap.map((e) => e.tick)) && tempoMap.every((e) => e.bpm >= 20 && e.bpm <= 400))) {
          throw new AppError('project.invalidTempo', 'Tempo outside 20–400 BPM');
        }
        const count = (n: number) => Number.isInteger(n) && n >= 1 && n <= 32;
        const value = (n: number) => [1, 2, 4, 8, 16, 32].includes(n);
        if (meterMap && !(inOrder(meterMap.map((e) => e.bar)) && meterMap.every((e) => count(e.numerator) && value(e.denominator)))) {
          throw new AppError('project.invalidMeter', 'A meter is a number of beats over a note value');
        }
        const tonic = (n: number) => Number.isInteger(n) && n >= 0 && n <= 11;
        if (keyMap && !(inOrder(keyMap.map((e) => e.tick)) && keyMap.every((e) => tonic(e.tonic) && ['major', 'minor'].includes(e.mode)))) {
          throw new AppError('project.invalidKey', 'A key is a tonic 0–11, major or minor');
        }
        if (tempoMap) {
          rememberTempo();
          store.project.tempoMap = tempoMap.map(({ tick, bpm, ramp }) => ({ tick, bpm, ...(ramp && { ramp }) }));
        }
        if (meterMap) {
          store.project.meterMap = meterMap.map(({ bar, numerator, denominator }) => ({ bar, numerator, denominator }));
        }
        if (keyMap) {
          store.project.keyMap = keyMap.map(({ tick, tonic: root, mode }) => ({ tick, tonic: root, mode }));
        }
      },
    }),
    commands.register({
      id: 'tempo.set',
      title: 'commands.tempoSet',
      palette: false,
      undoable: true,
      merge: (p: { tick: number }) => `tempo.set:${p?.tick}`,
      description:
        'Sets the tempo from a tick on (20–400 beats per minute), a change of its own or the one there; with `ramp` it glides from there to the next change.',
      params: {
        type: 'object',
        properties: { tick: { type: 'number', minimum: 0 }, bpm: { type: 'number', minimum: 20, maximum: 400 }, ramp: { type: 'boolean' } },
        required: ['tick', 'bpm'],
      },
      run: (p: { tick: number; bpm: number; ramp?: boolean }) => {
        if (!(p?.bpm >= 20 && p.bpm <= 400) || !(p.tick >= 0)) {
          throw new AppError('project.invalidTempo', 'Tempo outside 20–400 BPM');
        }
        rememberTempo();
        const map = store.project.tempoMap;
        const there = map.find((t) => t.tick === p.tick);
        const ramp = p.ramp ?? there?.ramp;
        const event = ramp ? { tick: p.tick, bpm: p.bpm, ramp: true } : { tick: p.tick, bpm: p.bpm };
        if (there) {
          map.splice(map.indexOf(there), 1, event);
        } else {
          map.push(event);
          map.sort((a, b) => a.tick - b.tick);
        }
      },
    }),
    commands.register({
      id: 'tempo.remove',
      title: 'commands.tempoRemove',
      palette: false,
      undoable: true,
      description: 'Removes the tempo change at a tick (not the first): the tempo before it goes on.',
      params: { type: 'object', properties: { tick: { type: 'number', minimum: 0 } }, required: ['tick'] },
      run: (p: { tick: number }) => {
        const map = store.project.tempoMap;
        const at = map.findIndex((t) => t.tick === p?.tick);
        if (at < 0 || p.tick === Math.min(...map.map((t) => t.tick))) {
          throw new AppError('tempo.notFound', 'No tempo change there to remove', { tick: p?.tick });
        }
        rememberTempo();
        map.splice(at, 1);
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
