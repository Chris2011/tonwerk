import { controlTarget, insertTarget } from '@/project/automation';
import type { AudioClip, Project, Track } from '@/project/types';

/** From the last change to the work (ms): not in the middle of an edit. */
const WAIT_MS = 1000;
/** The sound lags behind the clock on the wall by this much within `SPAN_S`: it stuttered (seconds). */
const LAG_S = 0.1;
const SPAN_S = 5;
/** Looked at less often than this, the page slept: nothing can be said (seconds). */
const ASLEEP_S = 2;

export interface FreezerDeps {
  project(): Project | undefined;
  /** Nothing plays: work now takes nothing away from the sound. */
  idle(): boolean;
  /** Plays a project into a file of the audio store. */
  render(project: Project): Promise<{ id: string; frames: number }>;
  remove(id: string): Promise<void>;
  /** A frozen track is there to be played. */
  changed(): void;
}

/** Tracks that play something of their own, through effects that listen to no other track: those can be frozen. */
export const canFreeze = (track: Pick<Track, 'kind' | 'inserts'>): boolean =>
  (track.kind === 'audio' || track.kind === 'instrument') && !track.inserts.some((slot) => slot.key && !slot.bypass);

/** Everything a frozen track's sound is made of, up to its fader. */
const madeOf = (project: Project, track: Track): string =>
  JSON.stringify([
    'clips' in track && track.clips,
    'instrument' in track && track.instrument,
    // note effects go by the key and the chords of the song too
    'noteEffects' in track && track.noteEffects?.length && [track.noteEffects, project.keyMap, project.chords],
    track.inserts,
    track.trimDb,
    track.phase,
    track.controls,
    track.automation?.filter((lane) => insertTarget(lane.target) || controlTarget(lane.target)),
    project.tempoMap,
    project.meterMap,
  ]);

/** A track without what is worked out once its effects are in the file: they, its trim and its phase. */
export const withoutEffects = (track: Track): Track => ({
  ...track,
  trimDb: 0,
  phase: false,
  inserts: [],
  automation: track.automation?.filter((lane) => !insertTarget(lane.target)) ?? [],
  // a smart control still turns the fader and the pan
  controls: track.controls?.map((c) => ({ ...c, maps: c.maps.filter((m) => !insertTarget(m.target)) })),
});

/** A project of one track as it sounds before its fader. */
const alone = (project: Project, track: Track): Project =>
  structuredClone({
    ...project,
    masterDb: 0,
    vcas: [],
    tracks: [
      {
        ...track,
        mute: false,
        solo: false,
        volumeDb: 0,
        pan: 0,
        vca: undefined,
        folder: undefined,
        sends: [],
        automation: track.automation?.filter((lane) => insertTarget(lane.target) || controlTarget(lane.target)) ?? [],
        // its effects in the file, its fader and pan not
        controls: track.controls?.map((c) => ({ ...c, maps: c.maps.filter((m) => insertTarget(m.target)) })),
      },
    ],
  });

/**
 * Plays tracks as audio made beforehand, their instrument and effects in it, so the computer has less to do. The audio
 * is only kept aside, never part of the song: after any change the track plays live again, until it is made anew while
 * nothing plays. Frozen is a track that says so (`Track.frozen`), or one this picked because the sound stuttered.
 */
export class Freezer {
  private readonly made = new Map<string, { of: string; clip: AudioClip }>();
  /** Made while the song was playing: used from its next start. */
  private readonly waiting = new Map<string, { of: string; clip: AudioClip }>();
  private readonly picked = new Set<string>();
  /** Played live on the keys or the microphone as it is now: it needs its effects. */
  private readonly inHand = new Map<string, string>();
  /** What could not be made is not tried again. */
  private readonly failed = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private busy = false;
  private clock: { audio: number; wall: number; seen: number } | undefined;

  constructor(private readonly deps: FreezerDeps) {}

  /** The audio to play instead of a track, if there is any for it as it is now. */
  clipOf(track: Track): AudioClip | undefined {
    const project = this.deps.project();
    const made = this.made.get(track.id);
    if (!project || !made || !this.wanted(track)) {
      return undefined;
    }
    const of = madeOf(project, track);
    return made.of === of && this.inHand.get(track.id) !== of ? made.clip : undefined;
  }

  /** A track is played live: not frozen until it changes. Returns whether it was. */
  take(track: Track): boolean {
    const was = !!this.clipOf(track);
    if (was) {
      this.inHand.set(track.id, madeOf(this.deps.project()!, track));
    }
    return was;
  }

  /** The file is gone: the track plays live. Returns whether it was one of these. */
  lost(sourceId: string): boolean {
    for (const [id, { clip }] of this.made) {
      if (clip.sourceId === sourceId) {
        this.made.delete(id);
        return true;
      }
    }
    return false;
  }

  /** What was made meanwhile is used from now on; called when the song begins anew or stops. */
  swap(): void {
    for (const [id, made] of this.waiting) {
      this.keep(id, made);
    }
    this.waiting.clear();
    this.clock = undefined;
  }

  /** Makes what is missing, a moment after the last change. */
  later(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.work(), WAIT_MS);
  }

  /** Another song: all of this was the last one's. */
  reset(): void {
    clearTimeout(this.timer);
    [...this.made.values(), ...this.waiting.values()].forEach(({ clip }) => this.forget(clip.sourceId));
    [this.made, this.waiting, this.picked, this.inHand, this.failed].forEach((all) => all.clear());
  }

  /**
   * Told the audio clock and the one on the wall now and then while the song plays. Too much work makes the first one
   * fall behind: then the track with the most to work out is frozen, and at the next stutter another one.
   */
  watch(audio: number, wall: number): void {
    const { clock } = this;
    if (!clock || wall - clock.seen > ASLEEP_S || wall - clock.wall > SPAN_S) {
      this.clock = { audio, wall, seen: wall };
      return;
    }
    clock.seen = wall;
    if (wall - clock.wall - (audio - clock.audio) > LAG_S) {
      this.clock = { audio, wall, seen: wall };
      const work = (t: Track) => 2 * t.inserts.filter((slot) => !slot.bypass).length + (t.kind === 'instrument' && t.clips.length ? 3 : 0);
      const heaviest = (this.deps.project()?.tracks ?? [])
        .filter((t) => canFreeze(t) && !this.wanted(t) && work(t) > 0)
        .sort((a, b) => work(b) - work(a))[0];
      if (heaviest) {
        this.picked.add(heaviest.id);
      }
    }
  }

  /** Makes the missing ones, one after another, while nothing plays. */
  async work(): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    try {
      for (let next = this.missing(); next && this.deps.idle(); next = this.missing()) {
        const { project, track, of } = next;
        try {
          const { id, frames } = await this.deps.render(alone(project, track));
          const clip = { id: `frozen:${id}`, sourceId: id, startTick: 0, offsetSamples: 0, lengthSamples: frames, gainDb: 0 };
          const made = { of, clip: { ...clip, fadeInSamples: 0, fadeOutSamples: 0 } };
          if (this.deps.project()?.id !== project.id) {
            this.forget(id);
          } else if (this.deps.idle()) {
            this.keep(track.id, made);
            this.deps.changed();
          } else {
            this.waiting.set(track.id, made);
          }
        } catch {
          // nothing to play on it, no room on the disk: it simply plays live
          this.failed.add(of);
        }
      }
    } finally {
      this.busy = false;
    }
  }

  private wanted(track: Track): boolean {
    return (!!track.frozen || this.picked.has(track.id)) && canFreeze(track);
  }

  private missing(): { project: Project; track: Track; of: string } | undefined {
    const project = this.deps.project();
    for (const track of project?.tracks ?? []) {
      if (this.wanted(track)) {
        const of = madeOf(project!, track);
        if (this.made.get(track.id)?.of !== of && this.waiting.get(track.id)?.of !== of && !this.failed.has(of)) {
          return { project: project!, track, of };
        }
      }
    }
    return undefined;
  }

  private keep(trackId: string, made: { of: string; clip: AudioClip }): void {
    const old = this.made.get(trackId);
    if (old) {
      this.forget(old.clip.sourceId);
    }
    this.made.set(trackId, made);
  }

  private forget(sourceId: string): void {
    // what cannot be deleted now is cleared with the other unused files
    this.deps.remove(sourceId).catch(() => {});
  }
}
