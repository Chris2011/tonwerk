import type { AlphaTabApi, model } from '@coderline/alphatab';
import { shallowRef } from 'vue';
import type { PluginContext, Project } from '@/plugin-api';

type SongFile = { name: string; data: ArrayBuffer };

/**
 * Where each project track is in the score alphaTab plays: the same place when alphaTab read the file itself; only
 * the instrument tracks, in order, when the score was made from the project (MIDI).
 */
export function scoreIndexes(project: Project, fromProject: boolean): Map<string, number> {
  const tracks = fromProject ? project.tracks.filter((t) => t.kind === 'instrument') : project.tracks;
  return new Map(tracks.map((track, index) => [track.id, index]));
}

/**
 * The backing of a run (ADR-005): the song played by alphaTab's SoundFont synth, like the tab player. It renders into
 * `element` (the score view shows it later); it reports its position for the song clock.
 */
export function useBacking(ctx: PluginContext) {
  const ready = shallowRef(false);
  let api: AlphaTabApi | undefined;
  let score: model.Score | undefined;
  let indexes = new Map<string, number>();
  let stopListening: (() => void) | undefined;
  let muted: ReadonlySet<string> = new Set();
  function applyMutes(): void {
    for (const [id, index] of indexes) {
      const track = score?.tracks[index];
      if (api && track) {
        api.changeTrackMute([track], muted.has(id));
      }
    }
  }

  async function load(element: HTMLElement, file: SongFile, project: Project): Promise<void> {
    const alphaTabService = ctx.services.get('alphaTab');
    const read = await alphaTabService.readScore(file).catch(() => undefined);
    score = read ?? (await alphaTabService.projectToScore(project));
    indexes = scoreIndexes(project, !read);
    const alphaTab = await import('@coderline/alphatab');
    const base = import.meta.env.BASE_URL;
    api = new alphaTab.AlphaTabApi(element, {
      core: { fontDirectory: `${base}font/` },
      player: { playerMode: 'EnabledSynthesizer', soundFont: `${base}soundfont/sonivox.sf3` },
    });
    api.playerReady.on(() => {
      ready.value = true;
      applyMutes();
    });
    api.renderScore(score);
  }

  return {
    ready,
    load,
    /** Mutes the tracks given (by project track id), lets every other one sound. */
    mute(tracks: ReadonlySet<string>) {
      muted = tracks;
      applyMutes();
    },
    /** Starts from the beginning; `onPosition` gets the song time (ms) with the page time it arrived at. */
    play(onPosition: (songMs: number, pageMs: number) => void) {
      if (!api) {
        return;
      }
      // shortcut: assumes alphaTab reports song time as written; check once the tempo can be changed
      stopListening = api.playerPositionChanged.on((e) => onPosition(e.currentTime, performance.now()));
      api.play();
    },
    stop() {
      stopListening?.();
      stopListening = undefined;
      api?.stop();
    },
    destroy: () => api?.destroy(),
  };
}
export type Backing = ReturnType<typeof useBacking>;
