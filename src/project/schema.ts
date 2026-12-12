import { AppError, fail, ok, type Result } from '@/shared/errors';
import { PPQ, type Project, type Track, type TrackBase, type TrackKind } from './types';

export const CURRENT_SCHEMA = 1;

export const newId = (): string => crypto.randomUUID();

const TRACK_COLORS = ['#f5a524', '#e5484d', '#30a46c', '#0090ff', '#8e4ec6', '#12a594', '#d6409f', '#978365'];

export const STANDARD_GUITAR_TUNING = [40, 45, 50, 55, 59, 64];

export function createProject(title = 'New song', now = new Date()): Project {
  const stamp = now.toISOString();
  return {
    schema: 1,
    id: newId(),
    title,
    ppq: PPQ,
    sampleRate: 48000,
    tempoMap: [{ tick: 0, bpm: 120 }],
    meterMap: [{ bar: 0, numerator: 4, denominator: 4 }],
    keyMap: [],
    tracks: [],
    markers: [],
    sections: [],
    meta: { createdAt: stamp, updatedAt: stamp },
  };
}

export function createTrack(kind: TrackKind, name: string, index = 0): Track {
  const base: TrackBase = {
    id: newId(),
    name,
    color: TRACK_COLORS[index % TRACK_COLORS.length]!,
    mute: false,
    solo: false,
    hidden: false,
    volumeDb: 0,
    pan: 0,
    inserts: [],
    sends: [],
  };
  switch (kind) {
    case 'audio':
      return { ...base, kind, clips: [] };
    case 'instrument':
      return { ...base, kind, instrument: { gmProgram: 0 }, clips: [] };
    case 'tab':
      return { ...base, kind, instrument: 'guitar', tuning: [...STANDARD_GUITAR_TUNING], capo: 0, sound: { gmProgram: 25 }, measures: [] };
    case 'bus':
      return { ...base, kind };
    case 'chords':
      return { ...base, kind, lines: [] };
  }
}

/** Upgrades older schema versions step by step. Index i migrates version i to i + 1. */
const MIGRATIONS: ((raw: Record<string, unknown>) => Record<string, unknown>)[] = [
  // v0 → v1 would go here once v1 has been released and changed.
];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Validates and migrates stored or imported project JSON. Never throws. */
export function migrateProject(raw: unknown): Result<Project> {
  if (!isRecord(raw)) {
    return fail(new AppError('project.invalid', 'Project data is not an object'));
  }
  let data = raw;
  let version = typeof data.schema === 'number' ? data.schema : 0;
  if (version > CURRENT_SCHEMA) {
    return fail(new AppError('project.tooNew', 'Project was saved by a newer version', { version }));
  }
  while (version < CURRENT_SCHEMA) {
    const step = MIGRATIONS[version];
    if (!step) {
      return fail(new AppError('project.invalid', 'No migration for schema version', { version }));
    }
    data = { ...step(data), schema: version + 1 };
    version++;
  }
  if (typeof data.id !== 'string' || typeof data.title !== 'string' || !Array.isArray(data.tracks)) {
    return fail(new AppError('project.invalid', 'Project is missing id, title or tracks'));
  }
  const defaults = createProject(data.title);
  return ok({ ...defaults, ...data, meta: { ...defaults.meta, ...(isRecord(data.meta) ? data.meta : {}) } } as Project);
}
