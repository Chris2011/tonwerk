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
 * The backing of a run (ADR-005): the song played by alphaTab's SoundFont synth, like the tab player. It renders the
 * played track into `element` – the score view, with a cursor that follows the playing – and reports its position
 * for the song clock.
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

  const trackOf = (id: string) => score?.tracks[indexes.get(id) ?? -1];
  async function load(
    where: { sheet: HTMLElement; scroller: HTMLElement },
    file: SongFile | undefined,
    project: Project,
    played: string,
  ): Promise<void> {
    const alphaTabService = ctx.services.get('alphaTab');
    // a song without a file (one handed over, e.g. by a lesson) is scored from the project
    const read = file && (await alphaTabService.readScore(file).catch(() => undefined));
    score = read ?? (await alphaTabService.projectToScore(project));
    indexes = scoreIndexes(project, !read);
    const alphaTab = await import('@coderline/alphatab');
    const base = import.meta.env.BASE_URL;
    api = new alphaTab.AlphaTabApi(where.sheet, {
      core: { fontDirectory: `${base}font/` },
      // title and artist are in the page header already
      notation: {
        elements: new Map([
          ['ScoreTitle', false],
          ['ScoreArtist', false],
        ]),
      },
      player: {
        playerMode: 'EnabledSynthesizer',
        soundFont: `${base}soundfont/sonivox.sf3`,
        enableCursor: true,
        scrollElement: where.scroller,
      },
    });
    api.playerReady.on(() => {
      ready.value = true;
      applyMutes();
    });
    const shown = trackOf(played);
    api.renderScore(score, shown ? [shown.index] : undefined);
  }

  return {
    ready,
    load,
    /** Shows this track (project track id) in the score. */
    show(id: string) {
      const track = trackOf(id);
      if (api && track) {
        api.renderTracks([track]);
      }
    },
    /** Mutes the tracks given (by project track id), lets every other one sound. */
    mute(tracks: ReadonlySet<string>) {
      muted = tracks;
      applyMutes();
    },
    /**
     * Starts at `speed` (1 = as written) from the beginning, or plays `bars` (zero-based, `to` included) over and over;
     * with a bar of count-in clicks first and the metronome if asked. `onPosition` gets the song time (ms) with the
     * page time it arrived at.
     */
    play(
      onPosition: (songMs: number, pageMs: number) => void,
      { speed, bars, countIn, metronome }: { speed: number; bars?: { from: number; to: number }; countIn: boolean; metronome: boolean },
    ) {
      if (!api) {
        return;
      }
      api.playbackSpeed = speed;
      api.countInVolume = countIn ? 1 : 0;
      api.metronomeVolume = metronome ? 1 : 0;
      const masterBars = score?.masterBars ?? [];
      const first = bars && masterBars[bars.from];
      const last = bars && masterBars[Math.min(bars.to, masterBars.length - 1)];
      api.isLooping = !!(first && last);
      api.playbackRange = first && last ? { startTick: first.start, endTick: last.start + last.calculateDuration() } : null;
      api.tickPosition = first?.start ?? 0;
      // alphaTab reports playing time (song time / speed), not song time
      stopListening = api.playerPositionChanged.on((e) => onPosition(e.currentTime * speed, performance.now()));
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
