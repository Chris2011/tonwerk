<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * Which number is which finger, with a drawn left (fretting) or right (piano) hand: the numbers sit on the
 * fingertips, the fingers of this chord are lit. Guitars count from the index finger (thumb: T), the piano from
 * the thumb. For a chord box it also says what "o" and "×" mean.
 */
const {
  scheme,
  used,
  marks = [],
} = defineProps<{
  scheme: 'guitar' | 'piano';
  /** Finger numbers this chord uses. */
  used: readonly number[];
  /** Marks shown in the chord box: open strings, strings not played. */
  marks?: readonly ('open' | 'muted')[];
}>();
const { t } = useI18n();

/**
 * The hand from thumb to little finger: where each fingertip is (SVG units) and its number per scheme. The
 * guitar's hand frets with the left hand, so it is drawn mirrored (thumb on the right).
 */
const FINGERS = [
  { x: 14, y: 62, height: 30, guitar: 'T', piano: 1 },
  { x: 34, y: 18, height: 52, guitar: 1, piano: 2 },
  { x: 52, y: 10, height: 58, guitar: 2, piano: 3 },
  { x: 70, y: 16, height: 54, guitar: 3, piano: 4 },
  { x: 87, y: 30, height: 42, guitar: 4, piano: 5 },
] as const;
const MIRROR = { guitar: 'translate(110 0) scale(-1 1)', piano: '' } as const;
const NAMES = { guitar: [1, 2, 3, 4, 'T'], piano: [1, 2, 3, 4, 5] } as const;
const fingers = computed(() => FINGERS.map((f) => ({ ...f, number: f[scheme], lit: used.includes(f[scheme] as number) })));
const LOOKS = { true: 'fill-primary', false: 'fill-base-300' } as const;
const TEXT_LOOKS = { true: 'fill-primary-content', false: 'fill-base-content' } as const;
const ROWS = { true: 'font-semibold', false: 'opacity-60' } as const;
/** The thumb's mark on a guitar hand is a letter, in the reader's language (T, D …). */
const mark = (number: number | string) => (number === 'T' ? t('onboarding.fingers.thumbMark') : number);
</script>

<template>
  <div class="flex items-center justify-center gap-4 text-left text-sm" data-testid="finger-legend">
    <svg viewBox="0 0 110 130" class="h-28 w-auto shrink-0" aria-hidden="true">
      <g :transform="MIRROR[scheme]">
        <rect x="24" y="66" width="78" height="60" rx="22" class="fill-base-300" />
        <g v-for="finger in fingers" :key="finger.x">
          <rect :x="finger.x - 8" :y="finger.y" width="16" :height="finger.height + 20" rx="8" :class="LOOKS[`${finger.lit}`]" />
        </g>
      </g>
      <!-- Numbers stay readable: drawn outside the mirror, at the mirrored places. -->
      <text
        v-for="finger in fingers"
        :key="`n${finger.x}`"
        :x="scheme === 'guitar' ? 110 - finger.x : finger.x"
        :y="finger.y + 14"
        text-anchor="middle"
        font-size="12"
        font-weight="700"
        :class="TEXT_LOOKS[`${finger.lit}`]"
      >
        {{ mark(finger.number) }}
      </text>
    </svg>
    <div>
      <p class="mb-1 font-medium">{{ t(`onboarding.fingers.title.${scheme}`) }}</p>
      <ul class="space-y-0.5">
        <li v-for="name in NAMES[scheme]" :key="name" :class="ROWS[`${used.includes(name as number)}`]">
          <span class="inline-block w-5 font-bold tabular-nums">{{ mark(name) }}</span>
          {{ t(`onboarding.fingers.${scheme}.${name}`) }}
        </li>
      </ul>
      <ul v-if="marks.length" class="mt-1 space-y-0.5 opacity-80">
        <li v-for="sign in marks" :key="sign">{{ t(`onboarding.fingers.marks.${sign}`) }}</li>
      </ul>
    </div>
  </div>
</template>
