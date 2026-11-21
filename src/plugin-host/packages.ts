/**
 * Instrument packages (MASTERPLAN 1, "The -werk family"): named groups of plugins that can be switched
 * on and off as a whole. Plugins without a package serve everyone (glossary, languages, learning frameworks).
 * Names and descriptions live in en.json under `plugins.packages.<id>`.
 */
export const PACKAGES = ['riffwerk', 'taktwerk', 'tastenwerk', 'notenwerk', 'codewerk', 'studiowerk', 'stimmwerk'] as const;

export type PackageId = (typeof PACKAGES)[number];
