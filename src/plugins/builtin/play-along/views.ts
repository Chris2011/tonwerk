/**
 * How the play-along view shows the notes: coming towards a line (falling notes for keys, the note highway for strings),
 * the tab scrolling from right to left (strings only), or the score with a cursor.
 */
export const VIEWS = ['falling', 'tab', 'score'] as const;
export type View = (typeof VIEWS)[number];
