<script setup lang="ts">
import type { AlphaTabApi } from '@coderline/alphatab';
import { computed, onBeforeUnmount, onMounted, shallowRef, triggerRef, useTemplateRef, watch } from 'vue';
import type { PluginContext, Project } from '@/plugin-api';
import { cursorAt, placeOf, type Drawn } from './place';
import type { Cursor } from './tabEdit';

/** The tab as alphaTab draws it, with the cursor over it. A tap says which beat and string was meant. */
const { ctx, song, strings, cursor, playing } = defineProps<{
  ctx: PluginContext;
  /** A song of only this tab, from its first bar. */
  song: Project;
  strings: number;
  cursor: Cursor;
  /** The beat that sounds now. */
  playing?: Cursor;
}>();
const emit = defineEmits<{ tap: [cursor: Cursor]; failed: [] }>();

const sheet = useTemplateRef<HTMLElement>('sheet');
const scroller = useTemplateRef<HTMLElement>('scroller');
/** Above and below the lines: what belongs to them, like stems and bends. */
const ROOM = 40;
const drawn = shallowRef<Drawn>();
let api: AlphaTabApi | undefined;
let asked = 0;

async function draw(): Promise<void> {
  const mine = ++asked;
  const score = await ctx.services.get('alphaTab').projectToScore(song);
  // typed on meanwhile: only the newest is drawn
  if (mine === asked) {
    api?.renderScore(score, [0]);
  }
}

onMounted(async () => {
  try {
    const alphaTab = await import('@coderline/alphatab');
    if (!sheet.value) {
      return;
    }
    const hidden = ['ScoreTitle', 'ScoreArtist', 'TrackNames', 'GuitarTuning', 'EffectTempo', 'EffectDynamics'] as const;
    api = new alphaTab.AlphaTabApi(sheet.value, {
      core: { fontDirectory: `${import.meta.env.BASE_URL}font/`, includeNoteBounds: true },
      display: { staveProfile: 'Tab', scale: 1.2 },
      notation: { rhythmMode: 'ShowWithBars', elements: new Map(hidden.map((element) => [element, false])) },
      player: { playerMode: 'Disabled', enableCursor: false, enableUserInteraction: false },
    });
    api.postRenderFinished.on(() => {
      drawn.value = (api?.renderer.boundsLookup ?? undefined) as unknown as Drawn | undefined;
      triggerRef(drawn);
    });
    await draw();
  } catch {
    emit('failed');
  }
});
onBeforeUnmount(() => {
  asked++;
  api?.destroy();
});
watch(
  () => song,
  () => void draw().catch(() => emit('failed')),
);

const place = computed(() => drawn.value && placeOf(drawn.value, cursor, strings));
const sounding = computed(() => drawn.value && playing && placeOf(drawn.value, playing, strings));
// the row of the cursor in sight: only the sheet scrolls, never the page
watch([() => cursor.bar, () => cursor.beat, () => place.value?.top], () => {
  const [box, at] = [scroller.value, place.value];
  if (box && at && (at.top - ROOM < box.scrollTop || at.top + at.height + ROOM > box.scrollTop + box.clientHeight)) {
    box.scrollTo({ top: at.top + at.height / 2 - box.clientHeight / 2 });
  }
});

function tap(event: MouseEvent): void {
  const box = sheet.value!.getBoundingClientRect();
  const at = drawn.value && cursorAt(drawn.value, event.clientX - box.left, event.clientY - box.top, strings);
  if (at) {
    emit('tap', at);
  }
}
</script>

<template>
  <!-- alphaTab draws black on paper, in both themes, like a printed sheet -->
  <div
    ref="scroller"
    class="sticky top-18 z-10 isolate max-h-[30vh] overflow-y-auto rounded-box border border-base-300 bg-white text-black sm:max-h-[45vh]"
  >
    <div class="relative cursor-pointer" @click="tap">
      <div ref="sheet" class="min-h-32" data-testid="tab-sheet"></div>
      <div
        v-if="sounding"
        class="pointer-events-none absolute w-1 bg-primary/60"
        :style="{ left: `${sounding.x - 2}px`, top: `${sounding.top - 8}px`, height: `${sounding.height + 16}px` }"
      ></div>
      <template v-if="place">
        <div
          class="pointer-events-none absolute w-6 rounded bg-primary/15"
          :style="{ left: `${place.x - 12}px`, top: `${place.top - 10}px`, height: `${place.height + 20}px` }"
        ></div>
        <div
          class="pointer-events-none absolute size-6 rounded border-2 border-primary"
          :style="{ left: `${place.x - 12}px`, top: `${place.y - 12}px` }"
          data-testid="tab-cursor"
        ></div>
      </template>
    </div>
  </div>
</template>
