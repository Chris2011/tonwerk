<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { chordAt, chordsToText, repeatChords, showNote, textToChords, useSongKey } from '@/plugin-api';
import { TwButton, TwCard, TwSelect, TwTextarea } from '@/shared/ui';
import type { Studio } from './studio';

/** Puts chords into the song: those of its key with a tap each, a bar a chord – in pro mode all of them as text. */
const { studio } = defineProps<{ studio: Studio }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
/** Changes the chords or the key – and with them the loops and the band. */
const change = (command: string, params: unknown) => studio.execute('studio.changeChords', { change: command, params });
const run = (id: string, params: unknown) => change(id, params).catch(studio.tell);

const { key, options, label, now } = useSongKey(() => studio.project.value, run);
const chords = computed(() => studio.project.value.chords ?? []);
const locked = computed(() => studio.state.value !== 'idle' && studio.state.value !== 'playing');
/** The three-note chords of the key; the diminished one, hard to place, in pro mode only. */
const palette = computed(() =>
  studio
    .keyChords(now.value)
    .filter((c) => studio.pro.value || c.triad !== 'diminished')
    .map((c) => c.symbol),
);

const tick = computed(() => studio.timeline.value.tick(studio.position.value * 1000));
/** Where a tap writes: the chord that begins at the playhead, else its bar. */
const at = computed(() => {
  const timeline = studio.timeline.value;
  return chords.value.find((c) => Math.abs(c.tick - tick.value) < 2)?.tick ?? timeline.barStart(timeline.bar(tick.value + 1));
});
const bar = computed(() => studio.timeline.value.bar(at.value));
const current = computed(() => chordAt(chords.value, at.value));
const begins = computed(() => chords.value.some((c) => c.tick === at.value));
const next = computed(() => chords.value.find((c) => c.tick > at.value && c.chord)?.chord);

const goTo = (to: number) => studio.seek(studio.timeline.value.ms(to) / 1000);
async function put(chord: string): Promise<void> {
  const idle = studio.state.value === 'idle';
  studio.hearChord(chord);
  const following = studio.timeline.value.barStart(bar.value + 1);
  await run('chord.set', { tick: at.value, chord });
  // on to the next bar: tap after tap makes a song
  if (idle) {
    goTo(following);
  }
}

/** What is repeated: up to the playhead when it is behind the last chord, else to the end of that one's bar. */
async function repeat(): Promise<void> {
  const timeline = studio.timeline.value;
  const last = chords.value.at(-1)!;
  const until = Math.max(at.value > last.tick ? at.value : 0, timeline.barStart(timeline.bar(last.tick) + 1));
  await run('chord.write', { chords: repeatChords(chords.value, until, await studio.end()) });
}

/** Worked out for the tune in the song – others, when there are some. */
const canFind = computed(
  () => studio.has('songwriting.chords') && studio.project.value.tracks.some((track) => track.kind === 'instrument' && track.clips.length),
);
const find = () => studio.execute('songwriting.chords', { other: chords.value.length > 0 }).catch(studio.tell);

// as text: what is typed, until it is taken over
const typed = shallowRef<string>();
const text = computed({
  get: () => typed.value ?? chordsToText(chords.value, studio.timeline.value).replace(/[^\s|]+/g, showNote),
  set: (value) => (typed.value = value),
});
async function apply(): Promise<void> {
  try {
    await change('chord.write', { chords: textToChords(text.value.replaceAll('♯', '#').replaceAll('♭', 'b'), studio.timeline.value) });
    typed.value = undefined;
  } catch (error) {
    studio.tell(error);
  }
}
</script>

<template>
  <TwCard data-testid="studio-chord-tools">
    <div class="space-y-3">
      <div class="flex flex-wrap items-center gap-3">
        <p class="text-sm" data-testid="studio-chord-now">
          {{ t('studio.chords.bar', { bar: bar + 1 }) }}
          <strong class="text-lg">{{ showNote(current) || '–' }}</strong>
          <span v-if="next" class="opacity-70"> → {{ showNote(next) }}</span>
        </p>
        <TwSelect v-model="key" size="sm" :options="options" :label="label" data-testid="studio-chord-key" />
        <TwButton size="sm" variant="ghost" class="ms-auto" data-testid="studio-chord-close" @click="emit('close')">{{
          t('studio.chords.close')
        }}</TwButton>
      </div>
      <div class="flex flex-wrap gap-2" role="group" :aria-label="t('studio.chords.choose')">
        <TwButton
          v-for="chord in palette"
          :key="chord"
          variant="outline"
          class="min-w-14"
          :disabled="locked"
          :data-testid="`studio-chord-${chord}`"
          @click="put(chord)"
          >{{ showNote(chord) }}</TwButton
        >
        <TwButton
          variant="ghost"
          :disabled="locked || !begins"
          data-testid="studio-chord-remove"
          @click="run('chord.remove', { tick: at })"
          >{{ t('studio.chords.remove') }}</TwButton
        >
        <TwButton variant="ghost" :disabled="locked || !chords.length" data-testid="studio-chord-repeat" @click="repeat"
          >🔁 {{ t('studio.chords.repeat') }}</TwButton
        >
        <TwButton v-if="canFind" variant="ghost" :disabled="locked" data-testid="studio-chord-find" @click="find"
          >🪄 {{ t(chords.length ? 'studio.chords.other' : 'studio.chords.find') }}</TwButton
        >
      </div>
      <form v-if="studio.pro.value" class="space-y-2" @submit.prevent="apply">
        <TwTextarea
          v-model="text"
          :rows="3"
          class="w-full font-mono text-sm"
          :aria-label="t('studio.chords.text')"
          placeholder="C | Am | F G | %"
          data-testid="studio-chord-text"
        />
        <div class="flex flex-wrap items-center gap-3">
          <TwButton type="submit" size="sm" variant="outline" :disabled="locked || typed === undefined" data-testid="studio-chord-apply">{{
            t('studio.chords.apply')
          }}</TwButton>
          <span class="text-sm opacity-70">{{ t('studio.chords.textHint') }}</span>
        </div>
      </form>
      <p v-else class="text-sm opacity-70">{{ t('studio.chords.hint') }}</p>
    </div>
  </TwCard>
</template>
