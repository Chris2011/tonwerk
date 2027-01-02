<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { AUTOMATION_RANGE, insertTarget, isFolder, tabOf, valueAt, type AutomationTarget } from '@/plugin-api';
import { TwButton, TwSelect } from '@/shared/ui';
import { barLines, CHORDS, HEAD, LANE, PARTS, RULER, ZOOMS } from './arrange';
import ArrangeChords from './ArrangeChords.vue';
import ArrangeClip from './ArrangeClip.vue';
import ArrangeHead from './ArrangeHead.vue';
import ArrangeNotes from './ArrangeNotes.vue';
import AutomationLane from './AutomationLane.vue';
import ArrangeTools from './ArrangeTools.vue';
import ArrangeSections from './ArrangeSections.vue';
import ChordTools from './ChordTools.vue';
import ClipAudioTools from './ClipAudioTools.vue';
import TrackFolder from './TrackFolder.vue';
import TrackMore from './TrackMore.vue';
import TuneNotes from './TuneNotes.vue';
import RangeTools from './RangeTools.vue';
import { newPart } from './sections';
import SectionTools from './SectionTools.vue';
import type { Studio } from './studio';

/** The tracks of the song along the time, with their clips to move, split, copy and delete. */
const { studio } = defineProps<{ studio: Studio }>();
const { t, te } = useI18n();

/** Room after the last clip (seconds). */
const REST_S = 10;
/** Bar numbers are no closer than this (pixels). */
const LINE_GAP = 48;

const folders = computed(
  () => new Map(studio.project.value.tracks.flatMap((tr) => (isFolder(tr) && tr.kind === 'bus' ? [[tr.id, tr]] : []))),
);
const folderOf = (track: { readonly folder?: string }) => (track.folder ? folders.value.get(track.folder) : undefined);
/** The rows: every track but those in a folded folder. */
const tracks = computed(() => studio.project.value.tracks.filter((tr) => !folderOf(tr)?.folded));
const silent = (track: { readonly mute: boolean; readonly folder?: string }) => track.mute || !!folderOf(track)?.mute;
/** What plays in a folded folder, in its row: a thin line for each track in it. */
const within = computed(() =>
  tracks.value.flatMap((row, lane) => {
    const inside = folders.value.get(row.id)?.folded ? studio.project.value.tracks.filter((tr) => tr.folder === row.id) : [];
    return inside.flatMap((track, i) => {
      const spans =
        track.kind === 'audio'
          ? track.clips.map((c) => ({ id: c.id, at: studio.timeline.value.ms(c.startTick) / 1000, length: studio.clipSeconds(c) }))
          : track.kind === 'instrument'
            ? track.clips.map((c) => {
                const at = studio.timeline.value.ms(c.startTick) / 1000;
                return { id: c.id, at, length: studio.timeline.value.ms(c.startTick + c.lengthTicks) / 1000 - at };
              })
            : [];
      const height = (LANE - 8) / inside.length;
      return spans.map(({ id, at, length }) => ({
        id,
        muted: silent(track) || row.mute,
        style: {
          left: `${at * zoom.value}px`,
          width: `${length * zoom.value}px`,
          top: `${lane * LANE + 4 + i * height}px`,
          height: `${Math.max(1, height - 2)}px`,
        },
      }));
    });
  }),
);
/** The track whose folder is being chosen. */
const placingId = shallowRef<string>();
const placing = computed(() => tracks.value.find((tr) => tr.id === placingId.value));
const placingTools = useTemplateRef<HTMLElement>('placingTools');
watch(placingTools, (el) => el?.scrollIntoView({ block: 'nearest' }));
type Row = (typeof tracks.value)[number];
const takesOf = (track: Row) => (canTakes && track.kind === 'audio' ? (track.takes?.length ?? 0) : 0);
/** Pro mode only: whether it is frozen; undefined for what cannot be. */
const frozenOf = (track: Row) => (studio.pro.value && (track.kind === 'audio' || track.kind === 'instrument') ? !!track.frozen : undefined);
const addFolder = (trackId: string) =>
  run('folder.add', { name: t('studio.folder.newName', { n: folders.value.size + 1 }), trackIds: [trackId] });
/** Every line a track can have: volume, pan, and each knob of its effects that can follow one. */
function targetsOf(trackId: string) {
  const track = tracks.value.find((tr) => tr.id === trackId);
  const effects = studio.effects();
  const knobs = (track?.inserts ?? []).flatMap((slot) => {
    const type = effects.find((e) => e.id === slot.effect);
    return (type?.params ?? [])
      .filter((param) => param.automatable !== false)
      .map((param) => ({
        value: `insert:${slot.id}:${param.id}` as AutomationTarget,
        label: `${t(type!.name)} · ${t(param.name)}`,
        range: [param.min, param.max] as const,
        step: param.step ?? 1,
        format: (v: number) => `${Number(v.toFixed(2))} ${param.unit ?? ''}`.trim(),
      }));
  });
  const db = (v: number) => (v <= AUTOMATION_RANGE.volume[0] ? '−∞ dB' : `${v.toFixed(1)} dB`);
  const pan = (v: number) =>
    Math.abs(v) < 0.005
      ? t('studio.automation.centre')
      : `${Math.round(Math.abs(v) * 100)} % ${t(v < 0 ? 'studio.automation.left' : 'studio.automation.right')}`;
  return [
    { value: 'volume' as AutomationTarget, label: t('studio.automation.volume'), range: AUTOMATION_RANGE.volume, step: 1, format: db },
    { value: 'pan' as AutomationTarget, label: t('studio.automation.pan'), range: AUTOMATION_RANGE.pan, step: 0.05, format: pan },
    ...knobs,
    // smart controls: 0 … 1
    ...(track?.controls ?? []).map((control) => ({
      value: `control:${control.id}` as AutomationTarget,
      label: te(control.name) ? t(control.name) : control.name,
      range: [0, 1] as const,
      step: 0.01,
      format: (v: number) => `${Math.round(v * 100)} %`,
    })),
  ];
}
const locked = computed(() => studio.state.value !== 'idle' && studio.state.value !== 'playing');
const zoom = computed(() => ZOOMS[studio.zoom.value] ?? 40);
/** The row of chords is there once there are some, or while they are being added. */
const chords = computed(() => studio.project.value.chords ?? []);
const withChords = computed(() => studio.chordTools.value || chords.value.length > 0);
const seconds = computed(() => Math.max(studio.length.value, studio.timeline.value.ms(chords.value.at(-1)?.tick ?? 0) / 1000) + REST_S);
const lines = computed(() => barLines(studio.timeline.value, seconds.value, LINE_GAP / zoom.value));
const clips = computed(() =>
  tracks.value.flatMap((track, lane) =>
    track.kind === 'audio'
      ? track.clips.map((clip, i) => ({
          clip,
          lane,
          muted: silent(track),
          label: t('studio.arrange.clip', { n: i + 1, track: track.name }),
          source: studio.sources.get(clip.sourceId),
        }))
      : [],
  ),
);

const noteClips = computed(() =>
  tracks.value.flatMap((track, lane) =>
    track.kind === 'instrument'
      ? track.clips.map((clip, i) => ({
          clip,
          lane,
          muted: silent(track),
          label: t('studio.arrange.notes', { n: i + 1, track: track.name }) + (clip.name ? ` – ${clip.name}` : ''),
        }))
      : [],
  ),
);
const chosenNotes = computed(() => noteClips.value.some(({ clip }) => clip.id === chosenId.value));
const canEditNotes = studio.has('piano-roll.open');
const canEditTab = studio.has('notation-editor.open');
/** The chosen notes are a tab to edit, or can be edited on a staff. */
const chosenTab = computed(() => {
  const track = canEditTab && tracks.value.find((tr) => tr.kind === 'instrument' && tr.clips.some((c) => c.id === chosenId.value));
  if (!track || track.kind !== 'instrument') {
    return undefined;
  }
  const clip = track.clips.find((c) => c.id === chosenId.value)!;
  return tabOf(clip, studio.timeline.value, studio.project.value.ppq) ? 'edit' : 'make';
});
const canKeepLoop = studio.has('loops.keep');
const canTakes = studio.has('takes.open');
/** A beat opens in the grid of the beat maker, other notes in the piano roll. */
function openNotes(id: string): void {
  const track = tracks.value.find((tr) => tr.kind === 'instrument' && tr.clips.some((c) => c.id === id));
  const beat = track?.kind === 'instrument' && studio.instrumentOf(track.instrument)?.drums && studio.has('beat-maker.open');
  void run(beat ? 'beat-maker.open' : 'piano-roll.open', { clipId: id });
}

const chosenId = shallowRef<string>();
const chosen = computed(() => clips.value.find(({ clip }) => clip.id === chosenId.value));
/** Where in the chosen clip the song is, in its samples. */
const cut = computed(() => {
  if (!chosen.value) {
    return 0;
  }
  const { clip, source } = chosen.value;
  const inside = studio.position.value - studio.timeline.value.ms(clip.startTick) / 1000;
  return Math.round(inside * (source?.sampleRate ?? 48_000));
});
const canSplit = computed(() => !locked.value && !!chosen.value && cut.value > 0 && cut.value < chosen.value.clip.lengthSamples);

const run = <R>(id: string, params: unknown) => studio.execute<R>(id, params).catch(studio.tell);
function move(id: string, startTick: number, lane: number): void {
  const track = tracks.value[lane];
  void run('clip.move', { id, startTick, trackId: track?.kind === 'audio' ? track.id : undefined });
}
function split(): void {
  if (canSplit.value) {
    void run('clip.split', { id: chosenId.value, atSamples: cut.value });
  }
}
async function copy(): Promise<void> {
  const id = await run<string>('clip.copy', { id: chosenId.value });
  chosenId.value = id ?? chosenId.value;
}
const remove = () => void run('clip.remove', { id: chosenId.value });

// the lane of automation shown: one at a time, over its track
const envelope = computed(() => {
  const shown = studio.automation.value;
  const lane = tracks.value.findIndex((tr) => tr.id === shown?.trackId);
  const track = tracks.value[lane];
  const target = shown && targetsOf(shown.trackId).find((option) => option.value === shown.target);
  return shown && track && target
    ? { ...shown, ...target, lane, name: track.name, points: track.automation?.find((l) => l.target === shown.target)?.points ?? [] }
    : undefined;
});
function toggleLines(trackId: string): void {
  studio.automation.value = studio.automation.value?.trackId === trackId ? undefined : { trackId, target: 'volume' };
}
const setEnvelope = (points: { tick: number; value: number }[]) =>
  envelope.value && void run('automation.set', { trackId: envelope.value.trackId, target: envelope.value.target, points });

/** Without a mouse: a point where the red line is, on the line – or at the fader's value when there is none yet. */
function addAtPlayhead(): void {
  const shown = envelope.value;
  const track = tracks.value.find((tr) => tr.id === shown?.trackId);
  if (!shown || !track) {
    return;
  }
  const tick = studio.timeline.value.tick(studio.position.value * 1000);
  const knob = insertTarget(shown.target);
  const slot = knob && track.inserts.find((s) => s.id === knob.slot);
  const fallback =
    shown.target === 'volume' ? track.volumeDb : shown.target === 'pan' ? track.pan : (slot?.params[knob!.knob] ?? shown.range[0]);
  const value = shown.points.length ? valueAt(shown.points, tick) : fallback;
  setEnvelope([...shown.points, { tick, value }].sort((a, b) => a.tick - b.tick));
}

/** A tap on the ruler moves the song there; with Shift held, a drag sets the loop – on whole bars. */
let looping: { from: number; left: number } | undefined;
const barTick = (x: number) => {
  const timeline = studio.timeline.value;
  return timeline.barStart(timeline.bar(timeline.tick((Math.max(0, x) / zoom.value) * 1000)));
};
function seek(event: PointerEvent): void {
  if (locked.value) {
    return;
  }
  const left = (event.currentTarget as HTMLElement).getBoundingClientRect().left;
  if (event.shiftKey) {
    // the pointer may be gone already (a quick tap): then the drag simply ends with it
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch {
      // nothing to hold on to
    }
    looping = { from: barTick(event.clientX - left), left };
    return;
  }
  studio.seek(Math.max(0, event.clientX - left) / zoom.value);
}
function loopTo(event: PointerEvent): void {
  if (!looping) {
    return;
  }
  const to = barTick(event.clientX - looping.left);
  const timeline = studio.timeline.value;
  const [a, b] = [Math.min(looping.from, to), Math.max(looping.from, to)];
  studio.setLoop({ startTick: a, endTick: timeline.barStart(timeline.bar(b) + 1) });
}
const loopBox = computed(() => {
  const range = studio.loop.value;
  const at = (tick: number) => (studio.timeline.value.ms(tick) / 1000) * zoom.value;
  return range && { left: `${at(range.startTick)}px`, width: `${at(range.endTick) - at(range.startTick)}px` };
});

// the audio tools on the chosen recording, when that plugin is on; the clip may be replaced by others
const canTools = studio.has('audio-tools.normalise');
const canTranscribe = studio.has('transcribe.open');
const canStems = studio.has('stem-split.open');
const working = shallowRef(false);
async function tool(id: string, params: object): Promise<void> {
  working.value = true;
  try {
    const result = await run<string | number>(id, { id: chosenId.value, ...params });
    chosenId.value = typeof result === 'string' ? result : id === 'audio-tools.normalise' ? chosenId.value : undefined;
  } finally {
    working.value = false;
  }
}

// the parts of the song: one chosen at a time; their bars move with the music in them
const chosenPart = shallowRef<string>();
const parts = computed(() => studio.project.value.sections);
const part = computed(() => parts.value.find((p) => p.id === chosenPart.value));
const barsOf = (p: { startTick: number; endTick: number }) => ({
  start: studio.timeline.value.bar(p.startTick),
  end: studio.timeline.value.bar(p.endTick),
});
async function addPart(name: string): Promise<void> {
  const timeline = studio.timeline.value;
  const loop = studio.pro.value && studio.loop.value;
  const bars = loop ? barsOf(loop) : newPart(parts.value.map(barsOf), timeline.bar(timeline.tick(studio.position.value * 1000)));
  const id = await run<string>('section.add', { name, startBar: bars.start, endBar: bars.end });
  if (id) {
    chosenPart.value = id;
  }
}
const movePart = (id: string, toBar: number) => {
  const p = parts.value.find((x) => x.id === id);
  return p && run('time.move', { startBar: barsOf(p).start, endBar: barsOf(p).end, toBar });
};
function partTool(action: 'loop' | 'copy' | 'remove' | 'unname', id = chosenPart.value): void {
  const p = parts.value.find((x) => x.id === id);
  if (!p) {
    return;
  }
  const { start, end } = barsOf(p);
  if (action === 'loop') {
    studio.setLoop({ startTick: p.startTick, endTick: p.endTick });
  } else if (action === 'copy') {
    void run('time.move', { startBar: start, endBar: end, toBar: end, copy: true });
  } else {
    chosenPart.value = undefined;
    void run(action === 'remove' ? 'time.remove' : 'section.remove', action === 'remove' ? { startBar: start, endBar: end } : { id: p.id });
  }
}

// while it plays, the place in the song stays in sight
const scroller = useTemplateRef<HTMLElement>('scroller');
watch(
  () => studio.position.value * zoom.value,
  (x) => {
    const el = scroller.value;
    if (el && studio.state.value !== 'idle' && (x < el.scrollLeft || x > el.scrollLeft + el.clientWidth - HEAD - 40)) {
      el.scrollLeft = x - 20;
    }
  },
);
</script>

<template>
  <div v-if="tracks.length || withChords" class="space-y-3">
    <div v-if="envelope" class="flex flex-wrap items-center gap-2 text-sm" data-testid="studio-automation-tools">
      <span class="font-semibold">〰 {{ envelope.name }}</span>
      <TwSelect
        :model-value="envelope.target"
        size="sm"
        :options="targetsOf(envelope.trackId).map(({ value, label }) => ({ value, label }))"
        :label="t('studio.automation.target')"
        data-testid="studio-automation-target"
        @update:model-value="studio.automation.value = { trackId: envelope.trackId, target: $event as AutomationTarget }"
      />
      <TwButton size="sm" variant="outline" data-testid="studio-automation-add" @click="addAtPlayhead">{{
        t('studio.automation.add')
      }}</TwButton>
      <TwButton
        size="sm"
        variant="ghost"
        :disabled="!envelope.points.length"
        data-testid="studio-automation-clear"
        @click="setEnvelope([])"
        >{{ t('studio.automation.clear') }}</TwButton
      >
      <span class="opacity-70">{{ t('studio.automation.hint') }}</span>
    </div>
    <ArrangeTools
      v-model:zoom="studio.zoom.value"
      v-model:grid="studio.grid.value"
      :chosen="(!!chosen || chosenNotes) && !locked"
      :notes="chosenNotes && canEditNotes"
      :tab="chosenTab"
      :can-split="canSplit"
      :loops="studio.pro.value && (chosenNotes || !!chosen) && canKeepLoop"
      @loop="run('loops.keep', { clipId: chosenId })"
      @split="split"
      @copy="copy"
      @remove="remove"
      @notes="openNotes(chosenId!)"
      @tab="run('notation-editor.open', { clipId: chosenId })"
      :follows="studio.pro.value && chosen ? !chosen.clip.fixedTempo : undefined"
      @follow="run('clip.set', { id: chosenId, fixedTempo: !$event })"
    />
    <ClipAudioTools
      v-if="canTools && chosen && !locked"
      :pro="studio.pro.value"
      :busy="working"
      :grid="studio.grid.value"
      :notes="canTranscribe"
      :stems="canStems"
      @stems="run('stem-split.open', { clipId: chosenId })"
      @notes="run('transcribe.open', { clipId: chosenId })"
      @normalise="tool('audio-tools.normalise', { targetDb: $event })"
      @reverse="tool('audio-tools.reverse', {})"
      @strip="tool('audio-tools.stripSilence', { thresholdDb: $event })"
      @tempo="tool('audio-tools.tempo', { percent: $event })"
      @pitch="tool('audio-tools.pitch', { semitones: $event })"
      @quantise="(grid, sensitivity) => tool('audio-tools.quantise', { grid, sensitivity })"
      @smart-tempo="tool('audio-tools.smartTempo', { sensitivity: $event })"
      @tune="tool('audio-tools.tune', { amount: $event })"
    />
    <TuneNotes
      v-if="canTools && chosen && !locked && studio.pro.value"
      :studio="studio"
      :clip-id="chosenId!"
      :busy="working"
      @tune="tool('audio-tools.tune', { notes: $event })"
    />
    <div v-if="placing && !locked" ref="placingTools" class="scroll-my-20 space-y-2">
      <TrackMore
        :name="placing.name"
        :lines="studio.automation.value?.trackId === placing.id"
        :takes="takesOf(placing)"
        :frozen="frozenOf(placing)"
        @lines="toggleLines(placing.id)"
        @takes="run('takes.open', { trackId: placing.id })"
        @freeze="run('track.set', { id: placing.id, frozen: !frozenOf(placing) })"
        @remove="run('track.remove', { id: placing.id })"
      />
      <TrackFolder
        :track="placing"
        :is-folder="folders.has(placing.id)"
        :folders="[...folders.values()]"
        @add="addFolder(placing.id)"
        @put="run('folder.put', { trackId: placing.id, folder: $event })"
        @rename="run('track.set', { id: placing.id, name: $event })"
        @close="placingId = undefined"
      />
    </div>
    <RangeTools :studio="studio" />
    <SectionTools
      :studio="studio"
      :part="part"
      @add="addPart"
      @loop="partTool('loop')"
      @copy="partTool('copy')"
      @remove="partTool('remove')"
      @unname="partTool('unname')"
      @rename="run('section.rename', { id: chosenPart, name: $event })"
    />
    <ChordTools v-if="studio.chordTools.value" :studio="studio" @close="studio.chordTools.value = false" />
    <div ref="scroller" class="overflow-x-auto rounded-xl border border-base-300 bg-base-100" data-testid="studio-arrange">
      <div class="relative min-w-full" :style="{ width: `${HEAD + seconds * zoom}px` }" @pointerdown="chosenId = undefined">
        <div
          class="relative cursor-pointer border-b border-base-300"
          :style="{ height: `${RULER}px`, marginLeft: `${HEAD}px` }"
          aria-hidden="true"
          data-testid="studio-ruler"
          @pointerdown.stop="seek"
          @pointermove="loopTo"
          @pointerup="looping = undefined"
        >
          <span v-if="loopBox" class="absolute inset-y-0 rounded-sm bg-info/40" :style="loopBox" data-testid="studio-loop-range"></span>
          <span
            v-for="line in lines"
            :key="line.bar"
            class="absolute ps-1 text-xs leading-7 opacity-60"
            :style="{ left: `${line.at * zoom}px` }"
            >{{ line.bar + 1 }}</span
          >
        </div>
        <ArrangeSections
          :style="{ height: `${PARTS}px`, marginLeft: `${HEAD}px` }"
          :parts="parts"
          :zoom="zoom"
          :timeline="studio.timeline.value"
          :chosen="chosenPart"
          :locked="locked"
          @pointerdown.stop
          @choose="chosenPart = $event"
          @move="movePart"
          @copy="partTool('copy', $event)"
          @remove="partTool('remove', $event)"
        />
        <ArrangeChords
          v-if="withChords"
          :style="{ height: `${CHORDS}px`, marginLeft: `${HEAD}px` }"
          :chords="chords"
          :zoom="zoom"
          :timeline="studio.timeline.value"
          :end="seconds"
          :position="studio.position.value"
          :locked="locked"
          @pointerdown.stop
          @go="studio.seek(studio.timeline.value.ms($event) / 1000)"
          @remove="run('studio.changeChords', { change: 'chord.remove', params: { tick: $event } })"
        />
        <div
          class="pointer-events-none absolute end-0 bottom-0"
          :style="{ left: `${HEAD}px`, top: `${RULER + PARTS + (withChords ? CHORDS : 0)}px` }"
        >
          <span v-if="loopBox" class="absolute inset-y-0 bg-info/10" :style="loopBox"></span>
          <span
            v-for="line in lines"
            :key="line.bar"
            class="absolute inset-y-0 border-s border-base-content/10"
            :style="{ left: `${line.at * zoom}px` }"
          ></span>
          <span
            v-for="part in within"
            :key="part.id"
            class="absolute rounded-sm bg-primary"
            :class="part.muted ? 'opacity-20' : 'opacity-60'"
            :style="part.style"
            data-testid="studio-folded-clip"
          ></span>
          <ArrangeNotes
            v-for="{ clip, lane, muted, label } in noteClips"
            :key="clip.id"
            :clip="clip"
            :lane="lane"
            :zoom="zoom"
            :timeline="studio.timeline.value"
            :grid="studio.grid.value"
            :label="label"
            :selected="clip.id === chosenId"
            :locked="locked"
            :muted="muted"
            @select="chosenId = clip.id"
            @open="chosenTab === 'edit' ? run('notation-editor.open', { clipId: clip.id }) : canEditNotes && openNotes(clip.id)"
            @move="run('clip.move', { id: clip.id, startTick: $event })"
            @copy="copy"
            @remove="remove"
          />
          <ArrangeClip
            v-for="{ clip, lane, muted, label, source } in clips"
            :key="clip.id"
            :clip="clip"
            :lane="lane"
            :lanes="tracks.length"
            :source="source ?? { sampleRate: 48_000 }"
            :zoom="zoom"
            :grid="studio.grid.value"
            :timeline="studio.timeline.value"
            :label="label"
            :selected="clip.id === chosenId"
            :locked="locked"
            :muted="muted"
            @select="chosenId = clip.id"
            @move="(tick, to) => move(clip.id, tick, to)"
            @reshape="run('clip.set', { id: clip.id, ...$event })"
            @split="split"
            @copy="copy"
            @remove="remove"
          />
          <AutomationLane
            v-if="envelope && !locked"
            :key="`${envelope.trackId}:${envelope.target}`"
            :points="envelope.points"
            :range="envelope.range"
            :step="envelope.step"
            :format="envelope.format"
            :lane="envelope.lane"
            :zoom="zoom"
            :width="seconds"
            :timeline="studio.timeline.value"
            :grid="studio.grid.value"
            :name="envelope.name"
            @change="setEnvelope"
          />
          <span
            class="absolute inset-y-0 z-10 border-s-2 border-error"
            :style="{ left: `${studio.position.value * zoom}px` }"
            data-testid="studio-playhead"
          ></span>
        </div>
        <ul data-testid="studio-tracks">
          <li
            v-for="track in tracks"
            :key="track.id"
            class="border-b border-base-300 last:border-0"
            :style="{ height: `${LANE}px` }"
            data-testid="studio-track"
          >
            <ArrangeHead
              class="sticky start-0 z-20 h-full border-e border-base-300 bg-base-200"
              :style="{ width: `${HEAD}px` }"
              :name="track.name"
              :mute="track.mute"
              :locked="locked"
              :folded="folders.get(track.id)?.folded"
              :inside="!!folderOf(track)"
              :placing="placingId === track.id"
              :frozen="frozenOf(track)"
              @freeze="run('track.set', { id: track.id, frozen: !track.frozen })"
              @fold="run('track.set', { id: track.id, folded: !folders.get(track.id)?.folded })"
              @place="placingId = placingId === track.id ? undefined : track.id"
              @mute="run('track.set', { id: track.id, mute: !track.mute })"
              @remove="run('track.remove', { id: track.id })"
              :arm="track.kind === 'instrument' ? 'keys' : track.kind === 'audio' ? 'mic' : undefined"
              :armed="studio.armed.value === track.id"
              :lines="studio.automation.value?.trackId === track.id"
              @lines="toggleLines(track.id)"
              :takes="takesOf(track)"
              @takes="run('takes.open', { trackId: track.id })"
              @arm="studio.armed.value = studio.armed.value === track.id ? undefined : track.id"
            />
          </li>
        </ul>
      </div>
    </div>
  </div>
  <p v-else class="text-center opacity-70">{{ t('studio.tracks.empty') }}</p>
</template>
