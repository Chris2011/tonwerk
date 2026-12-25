<script setup lang="ts">
import { useRafFn } from '@vueuse/core';
import { computed, onMounted, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { GRIDS, nextTick, persisted, PPQ, showNote, snapTick, timelineOf, type Grid, type PluginContext } from '@/plugin-api';
import { TwButton, TwIconButton, TwPageHeader, TwSelect } from '@/shared/ui';
import {
  articulationOf,
  chosenOrAll,
  isBlack,
  moveNotes,
  noteName,
  quantiseNotes,
  removeNotes,
  resizeNotes,
  setArticulation,
  setVelocity,
  type EditNote,
} from './noteEdit';

/** The notes of one clip on a grid of keys and time: draw, move, lengthen, set how hard, quantise, transpose. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const route = useRoute();
const clipId = computed(() => String(route.params.clipId));
const { t } = useI18n();

const ROW = 16;
const KEYS = 52;
const LANE_H = 72;
/** Pixels a beat. */
const ZOOMS = [12, 20, 32, 48, 72, 108, 160];
/** Less is a shaky tap (pixels); the right edge of a note this wide lengthens it. */
const DRAG_FROM = 3;
const EDGE = 8;

const zoom = persisted(ctx.storage, 'zoom', 3);
const grid = persisted<Grid>(ctx.storage, 'grid', 'quarter');
const grids = computed(() => GRIDS.map((value) => ({ value, label: t(`piano-roll.grid.${value}`) })));
const perTick = computed(() => (ZOOMS[zoom.value] ?? 48) / PPQ);

const project = computed(() => ctx.project.get());
const timeline = computed(() => timelineOf(project.value));
const found = computed(() => {
  for (const track of project.value.tracks) {
    const clip = track.kind === 'instrument' ? track.clips.find((c) => c.id === clipId.value) : undefined;
    if (clip) {
      return { track, clip };
    }
  }
  return undefined;
});
const start = computed(() => found.value?.clip.startTick ?? 0);
const saved = computed<EditNote[]>(() => found.value?.clip.notes.map((n) => ({ ...n })) ?? []);
/** What is shown: the saved notes, or what a drag would make of them. */
const draft = shallowRef<EditNote[]>();
const notes = computed(() => draft.value ?? saved.value);
const chosen = shallowRef(new Set<number>());

/** Ticks shown: the clip and four bars more to draw in. */
const span = computed(() => Math.max(found.value?.clip.lengthTicks ?? 0, ...notes.value.map((n) => n.tick + n.durationTicks)) + PPQ * 16);
const lines = computed(() => {
  const out = [];
  for (let tick = start.value; tick < start.value + span.value; tick = nextTick(tick, 1, 'beat', timeline.value)) {
    const bar = timeline.value.bar(tick);
    out.push({ x: (tick - start.value) * perTick.value, bar: timeline.value.barStart(bar) === tick ? bar + 1 : undefined });
  }
  return out;
});
/** Grid in ticks of the clip. */
const snap = (tick: number) => snapTick(start.value + tick, grid.value, timeline.value) - start.value;
const step = (tick: number, direction: -1 | 1) => nextTick(start.value + tick, direction, grid.value, timeline.value) - start.value - tick;
/** How long a new note is: a step of the grid, a quarter beat without one. */
const fresh = (tick: number) => (grid.value === 'off' ? PPQ / 4 : Math.max(1, step(snap(tick), 1)));

async function save(next: EditNote[]): Promise<void> {
  const result = await ctx.commands.execute('noteClip.setNotes', { id: clipId.value, notes: next });
  draft.value = undefined;
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}

// hearing a note: on the clip's instrument, while the key is held
let letGo: (() => void) | undefined;
function sound(pitch: number, velocity = 100): void {
  letGo?.();
  try {
    letGo = found.value && ctx.services.get('player').hold(found.value.track.id, pitch, velocity);
  } catch {
    letGo = undefined;
  }
}
const quiet = () => {
  letGo?.();
  letGo = undefined;
};

type Drag = { kind: 'move' | 'resize' | 'draw' | 'velocity'; x: number; y: number; moved: boolean; index: number; top?: number };
let drag: Drag | undefined;

function grab(event: PointerEvent, kind: Drag['kind'], index: number): void {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  drag = { kind, x: event.clientX, y: event.clientY, moved: false, index };
  if (kind === 'velocity') {
    drag.top = (event.currentTarget as HTMLElement).parentElement!.getBoundingClientRect().top;
    follow(event);
  }
}

function pressNote(event: PointerEvent, index: number): void {
  if (event.button !== 0) {
    return;
  }
  const picked = new Set(event.shiftKey ? chosen.value : chosen.value.has(index) ? chosen.value : []);
  picked.add(index);
  chosen.value = picked;
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  grab(event, event.clientX > box.right - EDGE ? 'resize' : 'move', index);
  sound(notes.value[index]!.pitch, notes.value[index]!.velocity);
}

/** A press on an empty place draws a note there; dragging makes it longer. */
function pressGrid(event: PointerEvent): void {
  if (event.button !== 0) {
    return;
  }
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const tick = Math.max(0, snap((event.clientX - box.left) / perTick.value));
  const pitch = 127 - Math.floor((event.clientY - box.top) / ROW);
  const note = { tick, durationTicks: fresh(tick), pitch, velocity: 100 };
  draft.value = [...saved.value, note];
  chosen.value = new Set([saved.value.length]);
  grab(event, 'draw', saved.value.length);
  sound(pitch);
}

function follow(event: PointerEvent): void {
  if (!drag) {
    return;
  }
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  drag.moved ||= Math.hypot(dx, dy) > DRAG_FROM || drag.kind === 'velocity';
  if (!drag.moved) {
    return;
  }
  const base = drag.kind === 'draw' ? draft.value! : saved.value;
  const anchor = base[drag.index]!;
  if (drag.kind === 'velocity') {
    const velocity = 127 * (1 - (event.clientY - drag.top!) / LANE_H);
    draft.value = setVelocity(base, chosen.value.has(drag.index) ? chosen.value : new Set([drag.index]), velocity);
  } else if (drag.kind === 'move') {
    // the note taken hold of snaps; the others go along with it
    const ticks = snap(anchor.tick + dx / perTick.value) - anchor.tick;
    const semitones = -Math.round(dy / ROW);
    const next = moveNotes(base, chosen.value, ticks, semitones);
    if (next[drag.index]!.pitch !== notes.value[drag.index]!.pitch) {
      sound(next[drag.index]!.pitch);
    }
    draft.value = next;
  } else {
    const end = snap(anchor.tick + anchor.durationTicks + dx / perTick.value);
    const by = end - anchor.tick - anchor.durationTicks;
    draft.value = resizeNotes(base, drag.kind === 'draw' ? new Set([drag.index]) : chosen.value, by, fresh(anchor.tick) / 2 || 1);
  }
}

function release(): void {
  quiet();
  const kept = drag;
  drag = undefined;
  if (draft.value && (kept?.moved || kept?.kind === 'draw')) {
    void save(draft.value);
  } else {
    draft.value = undefined;
  }
}

const transpose = (semitones: number) => void save(moveNotes(saved.value, chosenOrAll(saved.value, chosen.value), 0, semitones));
const quantise = () => void save(quantiseNotes(saved.value, chosenOrAll(saved.value, chosen.value), snap));

// how the notes are played; drums are only struck
const HOWS = ['normal', 'staccato', 'legato', 'pizzicato'] as const;
/** As drawn on a note. */
const MARKS = { staccato: '•', legato: '‿', pizzicato: '+' } as const;
const drums = computed(() => {
  const track = found.value?.track;
  return track?.kind === 'instrument' && ctx.services.get('instruments').forTrack(track.instrument)?.drums;
});
const how = computed({
  get: () => articulationOf(saved.value, chosenOrAll(saved.value, chosen.value)) ?? 'mixed',
  set: (value) => value !== 'mixed' && void save(setArticulation(saved.value, chosenOrAll(saved.value, chosen.value), value)),
});
const hows = computed(() =>
  [...HOWS, ...(how.value === 'mixed' ? (['mixed'] as const) : [])].map((value) => ({ value, label: t(`piano-roll.how.${value}`) })),
);
function remove(): void {
  if (chosen.value.size) {
    void save(removeNotes(saved.value, chosen.value));
    chosen.value = new Set();
  }
}
/** Without a mouse: a note after the last chosen one – or at the start, middle C. */
function add(): void {
  const last = [...chosen.value].map((i) => saved.value[i]!).sort((a, b) => b.tick - a.tick)[0];
  const tick = last ? last.tick + last.durationTicks : 0;
  const note = { tick, durationTicks: fresh(tick), pitch: last?.pitch ?? 60, velocity: last?.velocity ?? 100 };
  chosen.value = new Set([saved.value.length]);
  void save([...saved.value, note]);
}

function key(event: KeyboardEvent): void {
  const mod = event.ctrlKey || event.metaKey;
  const first = [...chosen.value][0];
  const ticks = (direction: -1 | 1) => (first === undefined ? 0 : step(saved.value[first]!.tick, direction));
  const acts: Record<string, (() => void) | undefined> = mod
    ? { a: () => (chosen.value = new Set(saved.value.map((_, i) => i))) }
    : {
        ArrowLeft: () => void save(moveNotes(saved.value, chosen.value, ticks(-1), 0)),
        ArrowRight: () => void save(moveNotes(saved.value, chosen.value, ticks(1), 0)),
        ArrowUp: () => void save(moveNotes(saved.value, chosen.value, 0, event.shiftKey ? 12 : 1)),
        ArrowDown: () => void save(moveNotes(saved.value, chosen.value, 0, event.shiftKey ? -12 : -1)),
        Delete: remove,
        Backspace: remove,
        Escape: () => (chosen.value = new Set()),
      };
  const act = acts[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (act && (chosen.value.size || mod)) {
    event.preventDefault();
    act();
  }
}

// the place in the song, while it plays
const audio = ctx.services.get('audio');
const playhead = shallowRef<number>();
useRafFn(() => {
  const tick = audio.song.playing ? audio.song.positionTick - start.value : undefined;
  playhead.value = tick !== undefined && tick >= 0 ? tick * perTick.value : undefined;
});
const playing = computed(() => playhead.value !== undefined || audio.song.playing);
async function toggle(): Promise<void> {
  if (audio.song.playing) {
    await ctx.commands.execute('song.stop');
    return;
  }
  audio.song.seek(audio.song.secondsAt(start.value));
  await ctx.commands.execute('song.play');
}

const scroller = useTemplateRef<HTMLElement>('scroller');
onMounted(() => {
  // the notes in sight, or middle C
  const pitches = saved.value.map((n) => n.pitch);
  const middle = pitches.length ? (Math.min(...pitches) + Math.max(...pitches)) / 2 : 60;
  scroller.value?.scrollTo({ top: (127 - middle) * ROW - (scroller.value.clientHeight - LANE_H) / 2 });
});

const rows = Array.from({ length: 128 }, (_, i) => 127 - i);
const label = (n: EditNote) => {
  const tick = start.value + n.tick;
  const bar = timeline.value.bar(tick);
  const place = t('piano-roll.note', {
    name: showNote(noteName(n.pitch)),
    bar: bar + 1,
    beat: Math.floor((tick - timeline.value.barStart(bar)) / PPQ) + 1,
  });
  return n.articulation ? `${place}, ${t(`piano-roll.how.${n.articulation}`)}` : place;
};
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="piano-roll">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('piano-roll.back') }}</TwButton>
    <TwPageHeader :title="t('piano-roll.title', { track: found?.track.name ?? '' })" :subtitle="t('piano-roll.subtitle')" />
    <p v-if="!found" class="opacity-70">{{ t('piano-roll.gone') }}</p>
    <template v-else>
      <div class="flex flex-wrap items-center gap-2">
        <TwButton size="sm" :variant="playing ? 'default' : 'primary'" data-testid="piano-roll-play" @click="toggle">
          {{ playing ? `■ ${t('piano-roll.stop')}` : `▶ ${t('piano-roll.play')}` }}
        </TwButton>
        <TwIconButton size="sm" :label="t('piano-roll.zoomOut')" :disabled="zoom === 0" @click="zoom--">−</TwIconButton>
        <TwIconButton size="sm" :label="t('piano-roll.zoomIn')" :disabled="zoom === ZOOMS.length - 1" @click="zoom++">+</TwIconButton>
        <TwSelect v-model="grid" size="sm" :options="grids" :label="t('piano-roll.gridLabel')" data-testid="piano-roll-grid" />
        <TwButton size="sm" variant="outline" data-testid="piano-roll-add" @click="add">＋ {{ t('piano-roll.add') }}</TwButton>
        <TwButton size="sm" variant="outline" :disabled="!saved.length" data-testid="piano-roll-quantise" @click="quantise">{{
          t('piano-roll.quantise')
        }}</TwButton>
        <TwButton size="sm" variant="outline" :disabled="!saved.length" data-testid="piano-roll-down" @click="transpose(-1)">♭ −1</TwButton>
        <TwButton size="sm" variant="outline" :disabled="!saved.length" data-testid="piano-roll-up" @click="transpose(1)">♯ +1</TwButton>
        <TwSelect
          v-if="!drums && saved.length"
          v-model="how"
          size="sm"
          :options="hows"
          :label="t('piano-roll.howLabel')"
          data-testid="piano-roll-how"
        />
        <TwButton size="sm" variant="ghost" :disabled="!chosen.size" data-testid="piano-roll-delete" @click="remove">{{
          t('piano-roll.delete')
        }}</TwButton>
      </div>
      <p class="text-sm opacity-70">{{ t(chosen.size ? 'piano-roll.toolsChosen' : 'piano-roll.toolsAll') }}</p>

      <div
        ref="scroller"
        class="h-[28rem] overflow-auto rounded-xl border border-base-300 bg-base-100"
        data-testid="piano-roll-grid-area"
        @keydown="key"
      >
        <div class="relative" :style="{ width: `${KEYS + span * perTick}px`, height: `${128 * ROW + LANE_H}px` }">
          <!-- the keys, to hear a pitch -->
          <div class="sticky start-0 z-20 bg-base-200" :style="{ width: `${KEYS}px` }" aria-hidden="true">
            <div
              v-for="pitch in rows"
              :key="pitch"
              class="flex cursor-pointer items-center justify-end border-b border-base-300 pe-1 text-[10px]"
              :class="isBlack(pitch) ? 'bg-ebony text-ivory' : 'bg-ivory text-ebony'"
              :style="{ height: `${ROW}px` }"
              @pointerdown="sound(pitch)"
              @pointerup="quiet"
              @pointerleave="quiet"
            >
              {{ pitch % 12 === 0 ? noteName(pitch) : '' }}
            </div>
          </div>
          <!-- rows and lines; a press here draws -->
          <div
            class="absolute top-0 cursor-crosshair"
            :style="{ left: `${KEYS}px`, width: `${span * perTick}px`, height: `${128 * ROW}px` }"
            data-testid="piano-roll-canvas"
            @pointerdown="pressGrid"
            @pointermove="follow"
            @pointerup="release"
            @pointercancel="release"
          >
            <div
              v-for="pitch in rows"
              :key="pitch"
              class="border-b border-base-300/50"
              :class="{ 'bg-base-200/60': isBlack(pitch) }"
              :style="{ height: `${ROW}px` }"
            ></div>
            <span
              v-for="line in lines"
              :key="line.x"
              class="pointer-events-none absolute inset-y-0 border-s"
              :class="line.bar ? 'border-base-content/30' : 'border-base-content/10'"
              :style="{ left: `${line.x}px` }"
            ></span>
            <span
              class="pointer-events-none absolute inset-y-0 bg-base-content/5"
              :style="{ left: `${found.clip.lengthTicks * perTick}px`, right: 0 }"
            ></span>
            <TwButton
              v-for="(note, i) in notes"
              :key="i"
              variant="bare"
              class="absolute cursor-grab rounded-sm border text-start text-[10px] leading-none text-secondary-content"
              :class="chosen.has(i) ? 'z-10 border-base-content bg-secondary' : 'border-secondary bg-secondary/70'"
              :style="{
                left: `${note.tick * perTick}px`,
                top: `${(127 - note.pitch) * ROW + 1}px`,
                width: `${Math.max(4, note.durationTicks * perTick)}px`,
                height: `${ROW - 2}px`,
                opacity: 0.45 + (note.velocity / 127) * 0.55,
              }"
              :aria-label="label(note)"
              :aria-pressed="chosen.has(i)"
              data-testid="piano-roll-note"
              @pointerdown.stop="pressNote($event, i)"
              @pointermove="follow"
              @pointerup="release"
              @pointercancel="release"
              @focus="!chosen.has(i) && (chosen = new Set([i]))"
              >{{ note.articulation && MARKS[note.articulation] }}</TwButton
            >
            <span
              v-if="playhead !== undefined"
              class="pointer-events-none absolute inset-y-0 z-10 border-s-2 border-error"
              :style="{ left: `${playhead}px` }"
            ></span>
          </div>
          <!-- how hard each note is played -->
          <div
            class="sticky bottom-0 z-30 border-t border-base-300 bg-base-200"
            :style="{ width: `${KEYS + span * perTick}px`, height: `${LANE_H}px` }"
            :aria-label="t('piano-roll.velocity')"
            data-testid="piano-roll-velocity"
          >
            <span
              class="sticky start-0 z-10 flex h-full items-center bg-base-300 px-1 text-[10px] leading-tight"
              :style="{ width: `${KEYS}px` }"
              >{{ t('piano-roll.velocityShort') }}</span
            >
            <span
              v-for="(note, i) in notes"
              :key="i"
              class="absolute bottom-0 w-2 cursor-ns-resize rounded-t-sm"
              :class="chosen.has(i) ? 'bg-secondary' : 'bg-secondary/60'"
              :style="{ left: `${KEYS + note.tick * perTick}px`, height: `${(note.velocity / 127) * LANE_H}px` }"
              aria-hidden="true"
              @pointerdown.stop="grab($event, 'velocity', i)"
              @pointermove="follow"
              @pointerup="release"
            ></span>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>
