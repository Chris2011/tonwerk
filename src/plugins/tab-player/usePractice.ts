import type { AlphaTabApi, model } from '@coderline/alphatab';
import { shallowRef, watchEffect } from 'vue';
import { loopTicks, nextSpeed } from './practice';

/** Setting a loop by tapping: nothing, waiting for the first bar, for the last bar, or looping. */
export type LoopStep = 'off' | 'first' | 'last' | 'on';

/**
 * The practice tools of the player: speed, loop, count-in, metronome and "faster each pass". A loop comes from
 * dragging across bars with the mouse (alphaTab's selection) or, on touch screens, from tapping its first and last
 * bar. Session settings of the player – they are not stored.
 */
export function usePractice() {
  const speed = shallowRef(1);
  const countIn = shallowRef(false);
  const metronome = shallowRef(false);
  const faster = shallowRef(false);
  const loop = shallowRef<LoopStep>('off');
  /** The looped bars, numbered from 1 as printed. */
  const bars = shallowRef<[number, number]>();
  const api = shallowRef<AlphaTabApi>();
  let firstBar = 0;

  watchEffect(() => {
    if (api.value) {
      api.value.playbackSpeed = speed.value;
      api.value.countInVolume = countIn.value ? 1 : 0;
      api.value.metronomeVolume = metronome.value ? 1 : 0;
    }
  });

  const barOf = (tick: number, masterBars: readonly model.MasterBar[]) => masterBars.filter((bar) => bar.start <= tick).length - 1;

  function loopBars(staff: model.Staff, from: number, to: number): void {
    const range = loopTicks(
      staff.track.score.masterBars.map((bar) => ({ start: bar.start, duration: bar.calculateDuration() })),
      from,
      to,
    );
    const beats = (index: number) => staff.bars[index]!.voices[0]!.beats;
    api.value!.highlightPlaybackRange(beats(Math.min(from, to))[0]!, beats(Math.max(from, to)).at(-1)!);
    api.value!.playbackRange = range;
  }

  function attach(alphaTab: AlphaTabApi): void {
    api.value = alphaTab;
    alphaTab.beatMouseUp.on((beat) => {
      if (!beat || (loop.value !== 'first' && loop.value !== 'last')) {
        return;
      }
      const bar = beat.voice.bar;
      if (loop.value === 'first') {
        firstBar = bar.index;
        loop.value = 'last';
      } else {
        loopBars(bar.staff, firstBar, bar.index);
      }
    });
    // A range from dragging or from tapping: loop it.
    alphaTab.playbackRangeChanged.on(({ playbackRange }) => {
      const masterBars = alphaTab.score?.masterBars ?? [];
      if (!playbackRange) {
        return;
      }
      alphaTab.isLooping = true;
      loop.value = 'on';
      bars.value = [barOf(playbackRange.startTick, masterBars) + 1, barOf(playbackRange.endTick - 1, masterBars) + 1];
    });
    // A pass ends when the position jumps from the loop's second half back to its first.
    let last = 0;
    alphaTab.playerPositionChanged.on(({ currentTick }) => {
      const range = alphaTab.playbackRange;
      if (faster.value && loop.value === 'on' && range) {
        const middle = (range.startTick + range.endTick) / 2;
        if (last >= middle && currentTick < middle) {
          speed.value = nextSpeed(speed.value);
        }
      }
      last = currentTick;
    });
  }

  /** The loop button: start tapping bars, or end the loop. */
  function toggleLoop(): void {
    if (loop.value === 'off') {
      loop.value = 'first';
      return;
    }
    loop.value = 'off';
    bars.value = undefined;
    if (api.value) {
      api.value.isLooping = false;
      api.value.playbackRange = null;
      api.value.clearPlaybackRangeHighlight();
    }
  }

  return { speed, countIn, metronome, faster, loop, bars, attach, toggleLoop };
}

export type Practice = ReturnType<typeof usePractice>;
