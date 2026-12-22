import type { PackageId, UiMode } from '@/plugin-api';

/** What the assistant asks, in its order. Options are data; texts live under `onboarding.<question>.<option>`. */
export const GOALS = ['learn', 'songs', 'record', 'beats', 'explore'] as const;
export const EXPERIENCES = ['new', 'some', 'advanced'] as const;
export const INSTRUMENTS = ['acoustic', 'electric', 'bass', 'ukulele', 'drums', 'piano', 'voice'] as const;
export const HANDS = ['right', 'left'] as const;

export type Goal = (typeof GOALS)[number];
export type Experience = (typeof EXPERIENCES)[number];
export type Instrument = (typeof INSTRUMENTS)[number];
export type Hand = (typeof HANDS)[number];

export interface Answers {
  goals: Goal[];
  experience: Experience;
  /** None chosen = no instrument (yet). */
  instruments: Instrument[];
  hand: Hand;
}

export const NO_ANSWERS: Answers = {
  goals: [],
  experience: 'new',
  instruments: [],
  hand: 'right',
};

/** Beginners get simple mode, advanced players pro mode. */
export const MODES: Record<Experience, UiMode> = {
  new: 'simple',
  some: 'simple',
  advanced: 'pro',
};

const INSTRUMENT_PACKAGES: Record<Instrument, PackageId> = {
  acoustic: 'riffwerk',
  electric: 'riffwerk',
  bass: 'riffwerk',
  ukulele: 'riffwerk',
  drums: 'taktwerk',
  piano: 'tastenwerk',
  voice: 'stimmwerk',
};
/** Beats need both: the beat maker is part of the studio, the drums of Taktwerk. */
const GOAL_PACKAGES: Partial<Record<Goal, PackageId[]>> = {
  record: ['studiowerk'],
  beats: ['studiowerk', 'taktwerk'],
};

/** The packages the answers can switch; the others (notes, code) stay as they are. */
export const SWITCHED_PACKAGES: readonly PackageId[] = [
  ...new Set([...Object.values(INSTRUMENT_PACKAGES), ...Object.values(GOAL_PACKAGES).flat()]),
];

/** Packages that match the answers. */
export function packagesFor(answers: Pick<Answers, 'goals' | 'instruments'>): PackageId[] {
  const chosen = [...answers.instruments.map((i) => INSTRUMENT_PACKAGES[i]), ...answers.goals.flatMap((g) => GOAL_PACKAGES[g] ?? [])];
  return [...new Set(chosen)];
}

const WITH_NECK = new Set<Instrument>(['acoustic', 'electric', 'bass', 'ukulele']);
/** Right- or left-handed only matters for instruments with a neck. */
export const playsGuitar = (answers: Pick<Answers, 'instruments'>): boolean => answers.instruments.some((i) => WITH_NECK.has(i));

/** The tuner's instrument for a chosen one (instruments the tuner knows; the first chosen wins). */
const TUNER_INSTRUMENTS: Partial<Record<Instrument, string>> = {
  acoustic: 'guitar-6',
  electric: 'guitar-6',
  bass: 'bass-4',
  ukulele: 'ukulele',
};
export const tunerInstrumentFor = (answers: Pick<Answers, 'instruments'>): string | undefined =>
  answers.instruments.map((i) => TUNER_INSTRUMENTS[i]).find((x) => x !== undefined);

/** Instruments that play chords – the first success is an E minor chord. */
const CHORDS = new Set<Instrument>(['acoustic', 'electric', 'ukulele', 'piano']);
export const playsChords = (answers: Pick<Answers, 'instruments'>): boolean => answers.instruments.some((i) => CHORDS.has(i));

/** With an instrument comes the microphone. */
export const usesMicrophone = (answers: Pick<Answers, 'instruments'>): boolean => answers.instruments.length > 0;

/** The delay matters once you play along in time: nothing to ask of someone who has never played. */
export const measuresLatency = (answers: Pick<Answers, 'instruments' | 'experience'>): boolean =>
  usesMicrophone(answers) && answers.experience !== 'new';

/** Stored answers from an older version: unknown values are dropped. */
export function normalizeAnswers(stored: Partial<Answers>): Answers {
  const pick = <T extends string>(list: readonly T[], values: unknown): T[] =>
    Array.isArray(values) ? values.filter((v): v is T => list.includes(v as T)) : [];
  const one = <T extends string>(list: readonly T[], value: unknown, fallback: T): T =>
    list.includes(value as T) ? (value as T) : fallback;
  return {
    goals: pick(GOALS, stored.goals),
    experience: one(EXPERIENCES, stored.experience, NO_ANSWERS.experience),
    instruments: pick(INSTRUMENTS, stored.instruments),
    hand: one(HANDS, stored.hand, NO_ANSWERS.hand),
  };
}
