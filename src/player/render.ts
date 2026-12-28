import type { AudioStore } from '@/audio/store/audioStore';
import { timelineOf } from '@/project/timeline';
import type { Project } from '@/project/types';
import { AppError } from '@/shared/errors';
import type { EffectRegistry } from '@/effects/effects';
import type { NoteEffectRegistry } from '@/noteEffects/noteEffects';
import type { InstrumentRegistry } from '@/instruments/instruments';
import { audibleOf, Channels, gainOf } from './channels';
import { activeLanes, automationEvents } from '@/project/automation';
import { notesIn } from './notes';
import { CURVE_S } from './projectPlayer';
import { frameAt, shapeGain, type PlayedClip } from './pieces';

/** Time after the last note for it to ring out (seconds). */
const RELEASE_S = 1;

/**
 * A project played into a buffer, faster than it sounds: the same clips, fades and channels as the player, in an
 * `OfflineAudioContext` (ADR-007), so the file holds what was heard. With `trackId` only that track, muted or not;
 * with `masterInserts` the mix through those effects instead of the project's.
 * Throws `export.empty` when there is nothing to play.
 */
export async function renderProject(
  project: Project,
  store: Pick<AudioStore, 'atRate' | 'read'>,
  sampleRate: number,
  trackId?: string,
  instruments?: Pick<InstrumentRegistry, 'forTrack'>,
  effects?: Pick<EffectRegistry, 'get' | 'prepare' | 'tail'>,
  masterInserts = project.masterInserts,
  noteEffects?: Pick<NoteEffectRegistry, 'chain'>,
): Promise<AudioBuffer> {
  const timeline = timelineOf(project);
  const tracks = trackId ? project.tracks.filter((t) => t.id === trackId).map((t) => ({ ...t, mute: false, solo: false })) : project.tracks;
  // what is not heard does not make the file longer
  const muted = new Set(project.vcas?.flatMap((v) => (v.mute ? [v.id] : [])));
  const audible = audibleOf(tracks.map((t) => ({ ...t, mute: t.mute || (!!t.vca && muted.has(t.vca)) })));
  const heard = trackId ? tracks : tracks.filter((t) => audible.get(t.id));
  const parts = await Promise.all(
    heard.flatMap((track) =>
      track.kind === 'audio'
        ? track.clips.map(async (clip) => {
            const source = await store.atRate(clip.sourceId, sampleRate);
            const scale = (samples: number) => Math.round((samples * source.sampleRate) / source.originalRate);
            const played: PlayedClip = {
              start: timeline.ms(clip.startTick) / 1000,
              offset: scale(clip.offsetSamples),
              length: scale(clip.lengthSamples),
              fadeIn: scale(clip.fadeInSamples),
              fadeOut: scale(clip.fadeOutSamples),
            };
            return { trackId: track.id, clip, played, source };
          })
        : [],
    ),
  );
  const notes = heard.flatMap((track) => {
    const type = track.kind === 'instrument' && instruments?.forTrack(track.instrument);
    return type && track.kind === 'instrument'
      ? [{ track, type, notes: notesIn(track, timeline, 0, Infinity, noteEffects?.chain(track.noteEffects, project)?.apply) }]
      : [];
  });
  const noteEnd = Math.max(0, ...notes.flatMap(({ notes: all }) => all.map((n) => n.at + n.duration)));
  const frames = Math.max(
    0,
    ...parts.map(({ played }) => frameAt(played.start, sampleRate) + played.length),
    noteEnd ? Math.ceil((noteEnd + RELEASE_S) * sampleRate) : 0,
  );
  // what still rings after the last sound – a reverb, echoes – belongs in the file too
  // a track alone (a stem) is for mixing elsewhere: without the mastering on the whole mix
  const master = trackId ? [] : (masterInserts ?? []);
  const inserts = [...tracks.flatMap((t) => t.inserts), ...master];
  const tail = frames ? Math.ceil((effects?.tail(inserts) ?? 0) * sampleRate) : 0;
  if (!frames) {
    throw new AppError('export.empty', 'There is nothing to play');
  }
  // shortcut: the whole song in memory, as an OfflineAudioContext keeps it anyway; fine for songs, not for hours
  const ctx = new OfflineAudioContext(2, frames + tail, sampleRate);
  // a worklet an effect needs is loaded first, or it would let the sound through untouched
  await effects?.prepare(
    ctx,
    inserts.map((slot) => slot.effect),
  );
  await Promise.all(
    notes.map(({ type, notes: all }) =>
      type.prepare?.(
        ctx,
        all.map((n) => n.pitch),
      ),
    ),
  );
  const channels = new Channels(ctx, ctx.destination, effects);
  channels.update(tracks, project.masterDb, project.vcas, master);
  // effects in a worklet join their channel a moment after they are made: before the rendering starts
  await Promise.resolve();
  await channels.ready();
  const ticks = { secondsAt: (tick: number) => timeline.ms(tick) / 1000, tickAt: (s: number) => timeline.tick(s * 1000) };
  for (const track of tracks) {
    for (const lane of activeLanes(track.automation)) {
      const moved = channels.automatable(track.id, lane.target);
      const events = automationEvents(lane.points, ticks, 0, (frames + tail) / sampleRate, lane.target === 'pan' ? undefined : CURVE_S);
      for (const { param, scale } of moved) {
        events.forEach(({ at, value }, k) =>
          k === 0 ? param.setValueAtTime(scale(value), at) : param.linearRampToValueAtTime(scale(value), at),
        );
      }
    }
  }
  for (const { trackId: id, clip, played, source } of parts) {
    const audio = await store.read(source.id, played.offset, played.length);
    const length = audio[0]?.length ?? 0;
    if (!length) {
      continue;
    }
    const buffer = ctx.createBuffer(audio.length, length, sampleRate);
    audio.forEach((samples, channel) => buffer.copyToChannel(samples, channel));
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    const gain = ctx.createGain();
    const start = frameAt(played.start, sampleRate);
    shapeGain(gain.gain, played, { start, end: start + length, at: 0, cutIn: false, cutOut: false }, sampleRate, gainOf(clip.gainDb));
    node.connect(gain).connect(channels.input(id)!);
    node.start(start / sampleRate);
  }
  await Promise.all(
    notes.map(async ({ track, type, notes: all }) => {
      const { params, state } = 'instrumentId' in track.instrument ? track.instrument : {};
      const instrument = type.create(ctx, channels.input(track.id)!, params, state);
      await instrument.ready?.();
      all.forEach(({ at, ...note }) => instrument.play({ ...note, time: at }));
      await instrument.ready?.();
    }),
  );
  // the lines of automation have arrived too
  await channels.ready();
  return ctx.startRendering();
}
