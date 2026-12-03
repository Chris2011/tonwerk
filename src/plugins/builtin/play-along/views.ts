/** How the play-along view shows the notes: falling towards a line (piano), or the score with a cursor. */
export const VIEWS = ['falling', 'score'] as const;
export type View = (typeof VIEWS)[number];
