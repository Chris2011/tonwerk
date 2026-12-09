import type { Component } from 'vue';

/**
 * Learning content is data (MASTERPLAN 7.5b): packages bring paths of units, each unit a few short exercises.
 * Texts are i18n keys of the package that brings them.
 */
export interface LearnPath {
  /** Unique, below the package's plugin id: `learn-piano.treble`. */
  id: string;
  title: string;
  /** Instrument or skill, shown above the title, e.g. "Piano". */
  subtitle?: string;
  icon: string;
  units: LearnUnit[];
}

export interface LearnUnit {
  /** Unique within its path. */
  id: string;
  title: string;
  exercises: Exercise[];
  /** A drum groove to play along at the end of the unit (in play-along), for a drum path. */
  groove?: Groove;
}

/** A guitar chord: per string, the lowest first, the fret (0 open, null not played) and the finger (1 index … 4 little). */
export interface ChordShape {
  /** As the chord analysis names it: "Em", "G". */
  name: string;
  frets: (number | null)[];
  fingers: (number | null)[];
}

/** A song to strum: a chord a bar (null: none, e.g. the pickup) and its melody, `[note, beats]` – "" is a rest. */
export interface ChordSong {
  bars: (ChordShape | null)[];
  /** Quarter notes a bar. */
  beats: number;
  melody: [note: string, beats: number][];
  bpm: number;
}

/** A drum groove: where each drum is struck, in beats of a 4/4 bar, the bar played `bars` times. */
export interface Groove {
  /** i18n key of its name. */
  title: string;
  hits: Partial<Record<'kick' | 'snare' | 'hihat', number[]>>;
  bars: number;
  bpm?: number;
}

/** One mini exercise; `type` picks the component, the rest is that type's own data. */
export interface Exercise {
  type: string;
  [data: string]: unknown;
}

/** What an exercise component gets: its data, and what it reports. */
export interface ExerciseProps {
  exercise: Exercise;
}

/**
 * An exercise type: the component that shows and checks one exercise. It emits `answer` for every try
 * (`item` names what was asked, e.g. "C4", so weak items can come back) and `done` when it is finished.
 */
export interface ExerciseType {
  /** As used in `Exercise.type`, e.g. `choice` or `play-note`. */
  id: string;
  component: Component;
}

export interface AnswerEvent {
  item: string;
  correct: boolean;
}
