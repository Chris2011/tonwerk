<script setup lang="ts" generic="D">
import type { AlphaTabApi } from '@coderline/alphatab';
import { computed, onBeforeUnmount, onMounted, shallowRef, triggerRef, useTemplateRef, watch } from 'vue';
import type { PluginContext, Project } from '@/plugin-api';

/** The first track of a song as alphaTab draws it, with the cursor over it: a column, and a box round what is chosen. */
interface Mark {
  x: number;
  top: number;
  height: number;
  /** The middle of the box. */
  y?: number;
}
const { ctx, song, profile, cursor, sounding } = defineProps<{
  ctx: PluginContext;
  song: Project;
  profile: 'Tab' | 'Score';
  /** Where they are, by what alphaTab says it drew. */
  cursor: (drawn: D) => Mark | undefined;
  sounding: (drawn: D) => Mark | undefined;
}>();
const emit = defineEmits<{ tap: [drawn: D, x: number, y: number]; failed: [] }>();

const sheet = useTemplateRef<HTMLElement>('sheet');
const scroller = useTemplateRef<HTMLElement>('scroller');
/** Above and below the lines: what belongs to them, like stems and bends. */
const ROOM = 40;
const drawn = shallowRef<{ bounds: D }>();
let api: AlphaTabApi | undefined;
let asked = 0;

async function draw(): Promise<void> {
  const mine = ++asked;
  const score = await ctx.services.get('alphaTab').projectToSheet(song, 'always');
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
    const always = ['ScoreTitle', 'ScoreArtist', 'TrackNames', 'GuitarTuning', 'EffectTempo'] as const;
    // tabs do not say how loud they are
    const hidden = profile === 'Score' ? always : ([...always, 'EffectDynamics'] as const);
    api = new alphaTab.AlphaTabApi(sheet.value, {
      core: { fontDirectory: `${import.meta.env.BASE_URL}font/`, includeNoteBounds: true },
      // a second voice in a grey one can read
      display: { staveProfile: profile, scale: 1.2, resources: { secondaryGlyphColor: '#595959' } },
      notation: { rhythmMode: 'ShowWithBars', elements: new Map(hidden.map((element) => [element, false])) },
      player: { playerMode: 'Disabled', enableCursor: false, enableUserInteraction: false },
    });
    api.postRenderFinished.on(() => {
      const bounds = api?.renderer.boundsLookup;
      drawn.value = bounds ? { bounds: bounds as unknown as D } : undefined;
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

const place = computed(() => drawn.value && cursor(drawn.value.bounds));
const now = computed(() => drawn.value && sounding(drawn.value.bounds));
// the row of the cursor in sight: only the sheet scrolls, never the page
watch([() => place.value?.x, () => place.value?.top], () => {
  const [box, at] = [scroller.value, place.value];
  if (box && at && (at.top - ROOM < box.scrollTop || at.top + at.height + ROOM > box.scrollTop + box.clientHeight)) {
    box.scrollTo({ top: at.top + at.height / 2 - box.clientHeight / 2 });
  }
});

function tap(event: MouseEvent): void {
  const box = sheet.value!.getBoundingClientRect();
  if (drawn.value) {
    emit('tap', drawn.value.bounds, event.clientX - box.left, event.clientY - box.top);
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
        v-if="now"
        class="pointer-events-none absolute w-1 bg-primary/60"
        :style="{ left: `${now.x - 2}px`, top: `${now.top - 8}px`, height: `${now.height + 16}px` }"
      ></div>
      <template v-if="place">
        <div
          class="pointer-events-none absolute w-6 rounded bg-primary/15"
          :style="{ left: `${place.x - 12}px`, top: `${place.top - 10}px`, height: `${place.height + 20}px` }"
          data-testid="tab-cursor"
        ></div>
        <div
          v-if="place.y !== undefined"
          class="pointer-events-none absolute size-6 rounded border-2 border-primary"
          :style="{ left: `${place.x - 12}px`, top: `${place.y - 12}px` }"
        ></div>
      </template>
    </div>
  </div>
</template>
