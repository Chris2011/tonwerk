<script setup lang="ts">
import { computed, shallowRef, type ShallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import type { PluginContext, ServiceMap } from '@/plugin-api';
import CircleOfFifths from './CircleOfFifths.vue';
import type { GuideProgress } from './guide';
import KeysGuide from './KeysGuide.vue';
import { TwBadge, TwButton, TwCard, TwPageHeader, TwPianoKeyboard, TwSegmentedControl, TwSelect } from '@/shared/ui';

type Theory = ServiceMap['theory'];
type Key = ReturnType<Theory['keyFor']>;
type KeyMode = Key['mode'];
type ScaleNote = ReturnType<Theory['keyScale']>[number];
type KeyChord = ReturnType<Theory['keyChords']>[number];

/**
 * A key's notes and chords: choose major or minor and the tonic (or open `/keys/F%23m`). The notes with their degrees,
 * on a piano and to hear; the chords on each degree, to hear, with diagrams when the chord library is on.
 */
const { ctx, guide } = defineProps<{ ctx: PluginContext; guide: ShallowRef<GuideProgress> }>();
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const theory = ctx.services.get('theory');

/** The key comes from the address; C major when there is none (or one spelled with more than seven ♯ or ♭). */
const key = computed(() => {
  const parsed = theory.parseKey(String(route.params.key ?? ''));
  return parsed && Math.abs(theory.keySignature(parsed)) <= 7 ? parsed : theory.keyFor(0, 'major');
});
const go = (next: Key) => void router.replace(`/keys/${encodeURIComponent(theory.keyName(next))}`);
const tonic = computed(() => theory.keyTonic(key.value));
const mode = computed({ get: () => key.value.mode, set: (next: KeyMode) => go(theory.keyFor(tonic.value, next)) });
const tonicChoice = computed({
  get: () => String(tonic.value),
  set: (pc: string) => go(theory.keyFor(Number(pc), key.value.mode)),
});

/** Note names as the language writes them: "F♯"/"Fis", "B♭"/"B", "B"/"H". */
const note = (n: Pick<ScaleNote, 'letter' | 'accidental'>) =>
  t(`keys.notes.${n.letter}${n.accidental > 0 ? 's' : n.accidental < 0 ? 'b' : ''}`);
const keyLabel = (k: Key) => {
  const root = note(k);
  return t(`keys.keyName.${k.mode}`, { root, lower: root.toLowerCase() });
};
const chordLabel = (c: KeyChord) => {
  const root = note(c.root);
  return t(`keys.triads.${c.triad}`, { root, lower: root.toLowerCase() });
};

const modeOptions = computed(() => (['major', 'minor'] as const).map((value) => ({ value, label: t(`keys.modes.${value}`) })));
const tonicOptions = computed(() =>
  Array.from({ length: 12 }, (_, pc) => ({ value: String(pc), label: note(theory.keyFor(pc, key.value.mode)) })),
);
const relative = computed(() => theory.relativeKey(key.value));
const signature = computed(() => theory.keySignature(key.value));
const signatureText = computed(() =>
  signature.value > 0
    ? t('keys.page.sharps', { count: signature.value })
    : signature.value < 0
      ? t('keys.page.flats', { count: -signature.value })
      : t('keys.page.noSignature'),
);

const scale = computed(() => theory.keyScale(key.value));
const chords = computed(() => theory.keyChords(key.value));
/** A pitch class as a key from middle C up, above `from`. */
const above = (from: number, pc: number) => from + ((pc - from + 120) % 12);
const scaleKeys = computed(() => {
  const home = 60 + tonic.value;
  return [...scale.value.map((n) => above(home, n.pc)), home + 12];
});
const chordKeys = (c: KeyChord) => {
  const root = 60 + c.root.pc;
  return c.pcs.map((pc) => above(root, pc));
};

/** The circle of fifths: its labels, and where the chosen key's major sits on it. */
const circle = theory.CIRCLE_OF_FIFTHS;
const shortName = (k: Key) => {
  const root = note(k);
  return t(`keys.triads.${k.mode}`, { root, lower: root.toLowerCase() });
};
const majors = computed(() => circle.map(shortName));
const minors = computed(() => circle.map((k) => shortName(theory.relativeKey(k))));
const signs = computed(() =>
  circle.map((k) => {
    const count = theory.keySignature(k);
    return count > 0 ? `${count}♯` : count < 0 ? `${-count}♭` : '';
  }),
);
const majorIndex = computed(() => {
  const major = key.value.mode === 'major' ? key.value : relative.value;
  return circle.findIndex((k) => theory.keyTonic(k) === theory.keyTonic(major));
});
const choose = (index: number, ring: 'outer' | 'inner') => go(ring === 'outer' ? circle[index]! : theory.relativeKey(circle[index]!));

/** The key finder: tapped notes (pitch classes) → the keys that hold them, best fit first. */
const picked = shallowRef<number[]>([]);
const pickedKeys = computed(() => picked.value.map((pc) => 60 + pc));
function pick(midi: number): void {
  const pc = midi % 12;
  picked.value = picked.value.includes(pc) ? picked.value.filter((p) => p !== pc) : [...picked.value, pc];
  if (picked.value.includes(pc)) {
    void sounds?.play('piano', midi, { duration: 0.8 });
  }
}
/** The keys with the fewest picked notes outside – those that hold all of them, else the nearest. */
const fits = computed(() => {
  const all = theory.keysWithNotes(picked.value);
  const best = all[0]?.outside.length ?? 0;
  return all.filter((fit) => fit.outside.length === best).slice(0, 6);
});
/** A picked note, spelled as the best fitting key writes it (G♯ in A major, not A♭). */
const pcName = (pc: number) => {
  const inKey = fits.value[0] && theory.keyScale(fits.value[0].key).find((n) => n.pc === pc);
  return note(inKey || theory.keyFor(pc, 'major'));
};

/** Recordings of the `sounds` plugin – no play buttons while it is switched off. */
const sounds = (() => {
  try {
    return ctx.services.get('sounds');
  } catch {
    return undefined;
  }
})();
/** What was done on the page this visit, for the guide's tasks: "G:scale", "G:chord:5", "finder". */
const actions = shallowRef<ReadonlySet<string>>(new Set());
const record = (action: string) => (actions.value = new Set([...actions.value, action]));
const guideState = computed(() => ({ key: theory.keyName(key.value), signature: signature.value, actions: actions.value }));
const show = (target: string) =>
  document.querySelector(`[data-guide="${target}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

async function playScale(): Promise<void> {
  record(`${theory.keyName(key.value)}:scale`);
  const engine = ctx.services.get('audio').engine;
  await engine.resume();
  const start = engine.context.currentTime + 0.05;
  scaleKeys.value.forEach((midi, i) => void sounds?.play('piano', midi, { at: start + i * 0.35, duration: 0.6 }));
}
function playChord(c: KeyChord): void {
  record(`${theory.keyName(key.value)}:chord:${c.degree}`);
  void sounds?.play('piano', chordKeys(c), { duration: 1.5 });
}

/** The chord library's diagrams – none when it is switched off. */
const shapes = (() => {
  try {
    return ctx.services.get('chordLibrary').shapes;
  } catch {
    return undefined;
  }
})();
</script>

<template>
  <section data-testid="keys">
    <TwPageHeader :title="t('keys.page.title')" :subtitle="t('keys.page.subtitle')" />
    <KeysGuide v-model="guide.value" :state="guideState" @show="show" />
    <div class="mb-6 flex flex-wrap items-center gap-3" data-guide="controls">
      <TwSegmentedControl v-model="mode" :options="modeOptions" :label="t('keys.page.mode')" test-id-prefix="key-mode" />
      <TwSelect v-model="tonicChoice" :options="tonicOptions" :label="t('keys.page.tonic')" data-testid="key-tonic" />
    </div>

    <div class="mb-8 flex flex-wrap items-center gap-3" data-guide="name">
      <h2 class="font-display text-3xl font-semibold" data-testid="key-name">{{ keyLabel(key) }}</h2>
      <TwBadge data-testid="key-signature">{{ signatureText }}</TwBadge>
      <TwButton variant="ghost" size="sm" data-testid="key-relative" @click="go(relative)">
        {{ t('keys.page.relative', { key: keyLabel(relative) }) }}
      </TwButton>
    </div>

    <h3 class="font-display mb-1 text-xl font-semibold" data-guide="notes">{{ t('keys.page.notes', { key: keyLabel(key) }) }}</h3>
    <p class="mb-3 opacity-70">{{ t('keys.page.notesHint') }}</p>
    <ol class="mb-4 grid max-w-xl grid-cols-7 gap-1.5 sm:gap-2" data-testid="key-notes">
      <li
        v-for="n in scale"
        :key="n.degree"
        class="rounded-box border-base-300 bg-base-100 flex flex-col items-center border py-2"
        :aria-label="`${t('keys.page.degree', { degree: n.degree })}: ${note(n)}`"
        data-testid="key-note"
      >
        <span class="text-xs opacity-60">{{ n.degree }}</span>
        <span class="text-lg font-semibold">{{ note(n) }}</span>
      </li>
    </ol>
    <TwButton v-if="sounds" class="mb-4" data-testid="key-play-scale" @click="playScale">▶ {{ t('keys.page.playScale') }}</TwButton>
    <TwPianoKeyboard
      class="mb-10 max-w-xl"
      :from="60"
      :to="84"
      :marked="scaleKeys"
      labels="c"
      :label="t('keys.page.piano', { key: keyLabel(key) })"
      data-testid="key-piano"
    />

    <h3 class="font-display mb-1 text-xl font-semibold" data-guide="chords">{{ t('keys.page.chords', { key: keyLabel(key) }) }}</h3>
    <p class="mb-3 opacity-70">{{ t('keys.page.chordsHint') }}</p>
    <ul class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7" data-testid="key-chords">
      <TwCard v-for="c in chords" :key="c.degree" as="li" class="items-center text-center" data-testid="key-chord">
        <span class="font-display text-sm opacity-60">{{ c.roman }}</span>
        <span class="text-2xl font-semibold" data-testid="key-chord-name">{{ chordLabel(c) }}</span>
        <span class="text-sm opacity-70">{{ t(`keys.triadNames.${c.triad}`) }}</span>
        <span class="text-sm opacity-70">{{ c.pcs.map((pc) => note(scale.find((n) => n.pc === pc)!)).join(' ') }}</span>
        <component :is="shapes" v-if="shapes" :chord="c.symbol" :limit="1" />
        <div class="flex flex-wrap justify-center gap-1">
          <TwButton v-if="sounds" size="sm" :aria-label="t('keys.page.playChord', { chord: chordLabel(c) })" @click="playChord(c)"
            >▶</TwButton
          >
          <TwButton v-if="shapes" size="sm" variant="ghost" :to="`/chord-library/${encodeURIComponent(c.symbol)}`">
            {{ t('keys.page.allShapes') }}
          </TwButton>
        </div>
      </TwCard>
    </ul>

    <h3 class="font-display mt-10 mb-1 text-xl font-semibold" data-guide="circle">{{ t('keys.page.circle') }}</h3>
    <p class="mb-3 max-w-2xl opacity-70">{{ t('keys.page.circleHint') }}</p>
    <CircleOfFifths
      :majors="majors"
      :minors="minors"
      :signatures="signs"
      :major-index="majorIndex"
      :mode="key.mode"
      :label="t('keys.page.circle')"
      @choose="choose"
    />

    <h3 class="font-display mt-10 mb-1 text-xl font-semibold" data-guide="finder">{{ t('keys.finder.title') }}</h3>
    <p class="mb-3 max-w-2xl opacity-70">{{ t('keys.finder.hint') }}</p>
    <TwPianoKeyboard
      class="mb-3 max-w-md"
      :from="60"
      :to="71"
      :pressed="pickedKeys"
      labels="c"
      :label="t('keys.finder.piano')"
      data-testid="finder-piano"
      @note-on="pick"
    />
    <div class="mb-4 flex min-h-8 flex-wrap items-center gap-2">
      <span data-testid="finder-picked">{{ t('keys.finder.picked', { notes: picked.map(pcName).join(' ') || '–' }) }}</span>
      <TwButton v-if="picked.length" size="sm" variant="ghost" data-testid="finder-clear" @click="picked = []">
        {{ t('keys.finder.clear') }}
      </TwButton>
    </div>
    <ul v-if="picked.length" class="flex flex-wrap gap-2" data-testid="finder-keys">
      <li v-for="fit in fits" :key="fit.key.letter + fit.key.accidental">
        <TwButton variant="outline" data-testid="finder-key" @click="(record('finder'), go(fit.key))">
          {{ keyLabel(fit.key) }} / {{ keyLabel(theory.relativeKey(fit.key)) }}
        </TwButton>
      </li>
    </ul>
    <p v-if="picked.length && fits[0]?.outside.length" class="mt-2 opacity-70" data-testid="finder-outside">
      {{ t('keys.finder.outside', { count: fits[0].outside.length }, fits[0].outside.length) }}
    </p>
  </section>
</template>
