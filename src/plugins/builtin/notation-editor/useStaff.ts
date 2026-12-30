import { computed, shallowRef, watch } from 'vue';
import { handOf, isPiano, syllablesOf, timelineOf, twoHands, type Note, type PluginContext, type Project } from '@/plugin-api';
import { drawn, GRID, type Notes, type Spot } from './staffEdit';
import { keepWords, type Words } from './words';

/** The notes of a clip as a staff has them, from the bar line the clip begins in, and the way back into the song. */
export function useStaff(ctx: PluginContext, clipId: () => string) {
  const project = computed(() => ctx.project.get());
  const timeline = computed(() => timelineOf(project.value));
  const found = computed(() => {
    for (const track of project.value.tracks) {
      const clip = track.kind === 'instrument' ? track.clips.find((c) => c.id === clipId()) : undefined;
      if (clip && track.kind === 'instrument') {
        return { track, clip };
      }
    }
    return undefined;
  });
  const first = computed(() => timeline.value.bar(found.value?.clip.startTick ?? 0));
  const origin = computed(() => timeline.value.barStart(first.value));
  /** The clip may begin inside its bar; nothing can be written before it. */
  const offset = computed(() => (found.value?.clip.startTick ?? 0) - origin.value);
  const least = computed(() => Math.ceil(offset.value / GRID) * GRID);
  const barOf = (tick: number) => timeline.value.bar(origin.value + tick) - first.value;
  const barStart = (bar: number) => timeline.value.barStart(first.value + bar) - origin.value;

  const read = () => (found.value?.clip.notes ?? []).map((n): Note => ({ ...n, tick: n.tick + offset.value }));
  const end = () => offset.value + (found.value?.clip.lengthTicks ?? 0);
  // what is shown is a step ahead of the song while it is being saved, so quick playing loses nothing
  const all = shallowRef<Notes>(read());
  /** A piano has two staves, one for each hand; what is edited is one of them. */
  const grand = computed(() => !!found.value && (isPiano(found.value.track) || twoHands(found.value.track)));
  const hand = shallowRef<'right' | 'left'>('right');
  const notes = computed<Notes>(() => (grand.value ? all.value.filter((n) => handOf(n) === hand.value) : all.value));
  /** The words sung in this clip; they stand under the right hand, or under the left where that is all there is. */
  const readWords = (): Words => {
    const { track, clip } = found.value ?? {};
    const [from, to] = [clip?.startTick ?? 0, (clip?.startTick ?? 0) + (clip?.lengthTicks ?? 0)];
    const own = (track?.lyrics ?? []).filter((l) => l.tick >= from && l.tick < to);
    return syllablesOf(own).map((l) => ({ ...l, tick: l.tick - origin.value }));
  };
  const words = shallowRef<Words>(readWords());
  const sung = computed<Notes>(() => {
    const right = grand.value ? all.value.filter((n) => handOf(n) === 'right') : [];
    return right.length ? right : all.value;
  });
  const length = shallowRef(end());
  let saving = 0;
  function follow(): void {
    all.value = read();
    words.value = readWords();
    length.value = end();
  }
  // a command changes the notes of the clip and leaves the clip the same
  watch(
    [found, () => found.value?.clip.notes, () => found.value?.clip.lengthTicks, () => found.value?.track.lyrics],
    () => !saving && follow(),
  );
  /** The notes of this hand anew; it is written with them, so they stay on their staff wherever they move. */
  async function save(next: Notes): Promise<void> {
    if (next !== notes.value) {
      const other = all.value.filter((n) => !notes.value.includes(n));
      await saveAll(grand.value ? [other, next.map((n) => ({ ...n, hand: hand.value }))] : [next]);
    }
  }
  /** A change of whole bars, for both hands. */
  const saveBars = (change: (notes: Notes) => Notes, until: number, next: Words) =>
    saveAll(
      (grand.value ? (['right', 'left'] as const).map((h) => all.value.filter((n) => handOf(n) === h)) : [all.value]).map(change),
      until,
      next,
    );
  const saveWords = (next: Words) => saveAll([all.value], length.value, next);
  /** `until`: where the part ends now; it grows by whole bars when a note goes past that. */
  async function saveAll(hands: Notes[], until = length.value, said?: Words): Promise<void> {
    const last = Math.max(0, ...hands.flatMap((own) => own.map(drawn(own).endOf)));
    const next = hands.flat();
    const spoken = said ?? keepWords(words.value, all.value, next);
    const changed = spoken !== words.value;
    all.value = next;
    words.value = spoken;
    length.value = last > until ? barStart(barOf(last - 1) + 1) : until;
    saving++;
    const result = await ctx.commands.execute('noteClip.setNotes', {
      id: clipId(),
      notes: next.map((n) => ({ ...n, tick: Math.max(0, n.tick - offset.value) })),
      lengthTicks: length.value - offset.value,
      ...(changed && { lyrics: spoken.map((w) => ({ ...w, tick: Math.max(0, w.tick - offset.value) })) }),
    });
    saving--;
    if (!result.ok) {
      ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
    }
    if (!saving) {
      follow();
    }
  }

  /** This part alone, from its first bar, for the sheet, with the bar of the cursor. */
  function songWith(cursor: Spot): Project | undefined {
    const { track, clip } = found.value ?? {};
    if (!track || !clip) {
      return undefined;
    }
    const bars = Array.from({ length: Math.max(barOf(cursor.tick), barOf(length.value - 1)) + 1 }, (_, i) => i);
    const { noteEffects: _effects, lyrics: _lyrics, ...part } = track;
    return {
      ...project.value,
      tempoMap: project.value.tempoMap.slice(0, 1),
      meterMap: bars.map((bar) => ({ ...timeline.value.meter(first.value + bar), bar })),
      keyMap: project.value.keyMap.map((key) => ({ ...key, tick: Math.max(0, key.tick - origin.value) })),
      chords: [],
      tracks: [
        { ...part, lyrics: words.value, clips: [{ id: clip.id, startTick: 0, lengthTicks: length.value, notes: all.value }] },
        // never drawn: a song has as many bars as its longest tab, so this one keeps the empty bars at the end
        {
          ...part,
          id: 'bars',
          kind: 'tab',
          instrument: 'guitar',
          tuning: [40],
          capo: 0,
          sound: part.instrument,
          measures: bars.map(() => ({ beats: [] })),
        },
      ],
    } as unknown as Project;
  }

  /** The key at a time of the part: C major while the song names none. */
  const { keyFor, keyScale } = ctx.services.get('theory');
  function scaleAt(tick: number) {
    const key = [...project.value.keyMap].reverse().find((k) => k.tick <= origin.value + tick);
    return keyScale(keyFor(key?.tonic ?? 0, key?.mode ?? 'major'));
  }
  const meterAt = (tick: number) => timeline.value.meter(first.value + barOf(tick));
  return {
    project,
    found,
    first,
    origin,
    least,
    all,
    notes,
    grand,
    hand,
    length,
    words,
    sung,
    barOf,
    barStart,
    meterAt,
    save,
    saveBars,
    saveWords,
    songWith,
    scaleAt,
  };
}
