import type { model } from '@coderline/alphatab';
import { API_VERSION, type Plugin, type Project, type TextProblem } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { checkTex } from './checkTex';
import { inRows, projectToScore, withHyphens } from './projectToScore';
import { readScore } from './readScore';
import { scoreToProject } from './scoreToProject';
import { writeProject, type ScoreTarget } from './writeProject';

/** Song files read by alphaTab, for the format plugins: `ctx.services.get('alphaTab')` (list `alphatab` in `dependsOn`). */
export interface AlphaTabService {
  /**
   * Reads a Guitar Pro (3–8, GPX), MusicXML, Capella or alphaTex file into a `Project`; `importer` is the asking
   * format plugin's id, kept as the project's source. Throws when the file is broken.
   */
  readProject(file: { name: string; data: ArrayBuffer }, importer: string): Promise<Project>;
  /** Reads a song file into alphaTab's own model, for the player to render. Throws when alphaTab cannot read it. */
  readScore(file: { name: string; data: ArrayBuffer }): Promise<model.Score>;
  /** A project's instrument tracks as a score (notation, notes on a sixteenth grid) – for songs alphaTab cannot read, like MIDI. `hands`: two staves where a part is `played` with two hands, or for every piano. */
  projectToScore(project: Project, hands?: 'played' | 'always'): Promise<model.Score>;
  /** The same score to be shown: a hyphen behind each syllable whose word goes on. */
  projectToSheet(project: Project, hands?: 'played' | 'always'): Promise<model.Score>;
  /** What is wrong with an alphaTex text, line by line. */
  checkTex(text: string): Promise<TextProblem[]>;
  /** A project as a Guitar Pro 7, 5 or 6 (GPX), alphaTex, MIDI or MusicXML file, for the format plugins' writers. */
  writeProject(project: Project, as: ScoreTarget): Promise<Uint8Array<ArrayBuffer>>;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    alphaTab: AlphaTabService;
  }
}

/**
 * The bridge to alphaTab (ADR-004) – the only plugin that turns alphaTab's model into ours. For everyone, in no
 * package; the format plugins and the tab player build on it. alphaTab itself loads on first use.
 */
export const alphaTabPlugin: Plugin = {
  manifest: {
    id: 'alphatab',
    name: 'alphatab.name',
    description: 'alphatab.description',
    icon,
    version: '1.7.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const formats = ctx.services.get('formats');
    ctx.services.provide('alphaTab', {
      readProject: async (file, importer) => scoreToProject(await readScore(file), formats, { importer, fileName: file.name }),
      readScore,
      checkTex,
      projectToScore: async (project, hands) => projectToScore(await import('@coderline/alphatab'), project, hands),
      projectToSheet: async (project, hands) => inRows(withHyphens(projectToScore(await import('@coderline/alphatab'), project, hands))),
      writeProject,
    });
  },
};
