import type { Answers } from './answers';
import { playsChords, playsGuitar, usesMicrophone } from './answers';

/** The assistant's steps in order; texts under `onboarding.steps.<id>`. */
export const STEP_IDS = ['welcome', 'experience', 'instrument', 'connect', 'latency', 'tune', 'chord', 'done'] as const;
export type StepId = (typeof STEP_IDS)[number];

/** Steps shown only for some answers: no instrument, no microphone test; tuning for strings, a chord for chord instruments. */
const WHEN: Partial<Record<StepId, (answers: Answers) => boolean>> = {
  connect: usesMicrophone,
  latency: usesMicrophone,
  tune: playsGuitar,
  chord: playsChords,
};

/** The steps these answers lead through. */
export const stepsFor = (answers: Answers): StepId[] => STEP_IDS.filter((id) => WHEN[id]?.(answers) ?? true);

export const isStepId = (value: unknown): value is StepId => STEP_IDS.includes(value as StepId);
