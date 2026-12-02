/**
 * The guide to try keys out: small tasks on the page that tick themselves off. Steps are data – their texts live in
 * i18n under `keys.guide.steps.<id>`, `target` is the part of the page "Show me" scrolls to (`data-guide`).
 */

/** What the guide looks at: the key shown, its key signature, and what was done on the page this visit. */
export interface GuideState {
  /** The key as `keyName` writes it: "G", "Em". */
  key: string;
  signature: number;
  /** "C:scale" (the scale of C played), "G:chord:5" (the chord on degree 5 in G played), "finder" (a found key opened). */
  actions: ReadonlySet<string>;
}

export interface GuideStep {
  id: string;
  target: 'controls' | 'notes' | 'chords' | 'name' | 'circle' | 'finder';
  done: (state: GuideState) => boolean;
}

export const GUIDE_STEPS: readonly GuideStep[] = [
  { id: 'listen', target: 'notes', done: (s) => [...s.actions].some((a) => a.endsWith(':scale')) },
  { id: 'sharp', target: 'controls', done: (s) => s.key === 'G' },
  { id: 'chords', target: 'chords', done: (s) => s.actions.has('G:chord:5') },
  { id: 'minor', target: 'name', done: (s) => s.key === 'Em' },
  { id: 'circle', target: 'circle', done: (s) => s.key === 'D' },
  { id: 'flats', target: 'circle', done: (s) => s.signature === -3 },
  { id: 'finder', target: 'finder', done: (s) => s.actions.has('finder') },
];

/** Where someone is in the guide; kept in the plugin's storage. */
export interface GuideProgress {
  step: number;
  /** Ids of the steps done. */
  done: string[];
  hidden: boolean;
}
export const NEW_GUIDE: GuideProgress = { step: 0, done: [], hidden: false };

/** Keeps stored progress in range (steps may have changed since). */
export const checkedGuide = (stored: GuideProgress): GuideProgress => ({
  step: Math.max(0, Math.min(GUIDE_STEPS.length, Math.round(Number(stored?.step) || 0))),
  done: Array.isArray(stored?.done) ? stored.done.filter((id) => GUIDE_STEPS.some((s) => s.id === id)) : [],
  hidden: !!stored?.hidden,
});
