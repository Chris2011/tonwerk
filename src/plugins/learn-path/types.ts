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
