import type { Answers } from './answers';
import { measuresLatency, playsChords, playsGuitar, usesMicrophone } from './answers';

/** The assistant's steps in order; texts under `onboarding.steps.<id>`. */
export const STEP_IDS = ['welcome', 'experience', 'instrument', 'connect', 'latency', 'tune', 'chord', 'done'] as const;
export type StepId = (typeof STEP_IDS)[number];

/** Steps shown only for some answers: no instrument, no microphone test; tuning for strings, a chord for chord instruments. */
const WHEN: Partial<Record<StepId, (answers: Answers) => boolean>> = {
  connect: usesMicrophone,
  latency: measuresLatency,
  tune: playsGuitar,
  chord: playsChords,
};

/** The steps these answers lead through. */
export const stepsFor = (answers: Answers): StepId[] => STEP_IDS.filter((id) => WHEN[id]?.(answers) ?? true);

/** The questions come first, always all of them; what follows depends on the answers. */
const QUESTIONS = STEP_IDS.indexOf('connect');

/**
 * How far it got, in two parts – "Question 2 of 3", then "Setup 1 of 4" –, so the count never changes under your
 * answers. `percent` fills one bar through both: it never goes back either.
 */
export function progressOf(steps: readonly StepId[], index: number) {
  if (index < QUESTIONS) {
    return { part: 'questions', step: index + 1, steps: QUESTIONS, percent: ((index + 1) / QUESTIONS) * 50 } as const;
  }
  const setup = steps.length - QUESTIONS - 1;
  const step = index - QUESTIONS + 1;
  return step > setup
    ? ({ part: 'done', step, steps: setup, percent: 100 } as const)
    : ({ part: 'setup', step, steps: setup, percent: 50 + (step / (setup + 1)) * 50 } as const);
}

export const isStepId = (value: unknown): value is StepId => STEP_IDS.includes(value as StepId);
