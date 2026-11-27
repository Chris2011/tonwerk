/** What the player shows, as alphaTab's stave profiles. */
export const DISPLAYS = { tab: 'Tab', notes: 'Score', both: 'ScoreTab' } as const;
export type Display = keyof typeof DISPLAYS;

/** How the bars are laid out: rows down the page, or one endless row. */
export const LAYOUTS = { page: 'Page', endless: 'Horizontal' } as const;
export type Layout = keyof typeof LAYOUTS;
