<script setup lang="ts">
import { computed, type ShallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { showNote, type PluginContext } from '@/plugin-api';
import { TwCard, TwPageHeader, TwPianoKeyboard, TwSegmentedControl, TwSelect } from '@/shared/ui';
import ChordDiagram from './ChordDiagram.vue';
import { diagramOf } from './diagram';
import { COMMON_TYPES, INSTRUMENTS, ROOTS, stringsOf, TYPES, type Instrument } from './library';

/**
 * The chord dictionary: pick a root and a kind of chord (or open `/chord-library/Am7`), see its generated shapes for
 * guitar, bass or ukulele – mirrored for left-handed players – and its notes on a piano.
 */
const { ctx, instrument, leftHanded } = defineProps<{
  ctx: PluginContext;
  instrument: ShallowRef<Instrument>;
  leftHanded: () => boolean;
}>();
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const theory = ctx.services.get('theory');

/** The chord comes from the address, so it can be linked to (a chord in a sheet …); "C" when there is none. */
const chord = computed(() => {
  const text = String(route.params.chord ?? '');
  return theory.parseChord(text) ? text : 'C';
});
const parsed = computed(() => theory.parseChord(chord.value)!);
const show = (root: string, type: string) => void router.replace(`/chord-library/${encodeURIComponent(root + type)}`);
const root = computed({
  get: () => ROOTS.find((name) => theory.parseChord(name)!.root === parsed.value.root) ?? 'C',
  set: (name) => show(name, type.value),
});
const type = computed({
  get: () => (TYPES.includes(parsed.value.suffix) ? parsed.value.suffix : ''),
  set: (suffix) => show(root.value, suffix),
});
const rootOptions = computed(() => ROOTS.map((name) => ({ value: name, label: showNote(name) })));
/** Simple mode: the kinds songs mostly use, and the one shown. */
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');
const typeOptions = computed(() =>
  TYPES.filter((suffix, i) => pro.value || i < COMMON_TYPES || suffix === type.value).map((suffix) => ({
    value: suffix,
    label: showNote(root.value + suffix),
  })),
);
const instrumentOptions = computed(() => INSTRUMENTS.map(({ id }) => ({ value: id, label: t(`chord-library.instruments.${id}`) })));

const strings = computed(() => stringsOf(instrument.value, theory));
const shapes = computed(() => theory.voicings(chord.value, strings.value));
const name = (fret: number | null) => (fret === null ? 'x' : String(fret));

/** The chord on the piano: the root from middle C, the other tones above it, a slash bass an octave lower. */
const keys = computed(() => {
  const tones = theory.chordTones(chord.value)!;
  const up = tones.tones.map((pc) => 60 + tones.root + ((pc - tones.root + 12) % 12));
  return tones.bass === tones.root ? up : [48 + tones.bass, ...up];
});
const noteNames = computed(() => {
  const spelling = parsed.value.spelling;
  return [...new Set(keys.value.map((midi) => showNote(theory.chordSymbol({ root: midi % 12, suffix: '', spelling }))))].join(' ');
});
</script>

<template>
  <section data-testid="chord-library">
    <TwPageHeader :title="t('chord-library.page.title')" :subtitle="t('chord-library.page.subtitle')" />
    <div class="mb-6 flex flex-wrap items-center gap-3">
      <TwSelect v-model="root" :options="rootOptions" :label="t('chord-library.page.root')" data-testid="chord-root" />
      <TwSelect v-model="type" :options="typeOptions" :label="t('chord-library.page.type')" data-testid="chord-type" />
      <TwSegmentedControl
        v-model="instrument.value"
        :options="instrumentOptions"
        :label="t('chord-library.page.instrument')"
        test-id-prefix="chord-instrument"
      />
    </div>
    <h2 class="font-display mb-1 text-2xl font-semibold" data-testid="chord-name">{{ showNote(chord) }}</h2>
    <p class="mb-4 opacity-70" data-testid="chord-notes">{{ t('chord-library.page.notes', { notes: noteNames }) }}</p>
    <ul class="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" data-testid="chord-shapes">
      <TwCard v-for="shape in shapes" :key="shape.frets.join()" as="li" class="items-center">
        <ChordDiagram
          :diagram="diagramOf(shape, leftHanded())"
          :label="t('chord-library.page.shape', { chord: showNote(chord), frets: shape.frets.map(name).join(' ') })"
        />
      </TwCard>
    </ul>
    <p v-if="!shapes.length" class="mb-8 opacity-70">{{ t('chord-library.page.noShape') }}</p>
    <h2 class="font-display mb-3 text-lg font-semibold">{{ t('chord-library.page.piano') }}</h2>
    <TwPianoKeyboard :from="48" :to="83" :marked="keys" labels="c" :label="t('chord-library.page.piano')" data-testid="chord-piano" />
  </section>
</template>
