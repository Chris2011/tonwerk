<script setup lang="ts">
import { useRafFn } from '@vueuse/core';
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import {
  persisted,
  playedTab,
  PPQ,
  showNote,
  tabBeatTicks,
  tabOf,
  timelineOf,
  type ClipTab,
  type PluginContext,
  type Project,
} from '@/plugin-api';
import { TwAlert, TwButton, TwPageHeader, TwSegmentedControl, TwToggle } from '@/shared/ui';
import FretPicker from './FretPicker.vue';
import SaveTab from './SaveTab.vue';
import TabSheet from './TabSheet.vue';
import * as edit from './tabEdit';

/** One tab: the sheet with a cursor, a neck to tap the notes on, how long they are. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();
const clipId = computed(() => String(route.params.clipId));
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');

const project = computed(() => ctx.project.get());
const timeline = computed(() => timelineOf(project.value));
const found = computed(() => {
  for (const track of project.value.tracks) {
    const clip = track.kind === 'instrument' ? track.clips.find((c) => c.id === clipId.value) : undefined;
    if (clip) {
      const read = tabOf(clip, timeline.value, project.value.ppq);
      return { track, clip, first: read?.first ?? 0, tab: read && (JSON.parse(JSON.stringify(read.tab)) as ClipTab) };
    }
  }
  return undefined;
});
const first = computed(() => found.value?.first ?? 0);
const barTicks: edit.BarTicks = (bar) => timeline.value.barStart(first.value + bar + 1) - timeline.value.barStart(first.value + bar);

// what is shown is a step ahead of the song while it is being saved, so quick typing loses nothing
const tab = shallowRef(found.value?.tab);
const cursor = shallowRef<edit.Cursor>({ bar: 0, beat: 0, string: Math.max(0, (tab.value?.tuning.length ?? 1) - 1) });
let saving = 0;
function follow(): void {
  tab.value = found.value?.tab;
  cursor.value = tab.value ? edit.within(tab.value, cursor.value) : cursor.value;
}
watch(found, () => !saving && follow());
async function save(next: ClipTab): Promise<void> {
  if (next === tab.value) {
    return;
  }
  tab.value = next;
  saving++;
  const result = await ctx.commands.execute('noteClip.setTab', { id: clipId.value, tab: next });
  saving--;
  if (!result.ok) {
    tell(`errors.${result.error.code}`, result.error.params);
  }
  if (!saving) {
    follow();
  }
}
const tell = (text: string, params?: Record<string, unknown>) => ctx.ui.toast({ kind: 'error', text, params });

/** How long the next note is; on a beat that is there, its own length. */
const wished = shallowRef<edit.Length>({ duration: 4, dots: 0 });
const beat = computed(() => tab.value && edit.beatAt(tab.value, cursor.value));
const note = computed(() => tab.value && edit.noteAt(tab.value, cursor.value));
const length = computed(() => edit.lengthOf(beat.value ?? wished.value));
/** Notes tapped on the neck: one after another, or together on one beat. */
const how = persisted<'melody' | 'chord'>(ctx.storage, 'how', 'melody');
const hows = computed(() => (['melody', 'chord'] as const).map((value) => ({ value, label: t(`notation-editor.how.${value}`) })));

/** Saves what an edit made, or says that the bar is full. */
function change(next: ClipTab | undefined): boolean {
  if (!next) {
    tell('notation-editor.full');
    return false;
  }
  void save(next);
  return true;
}
function move(direction: -1 | 1): void {
  if (!tab.value) {
    return;
  }
  if (direction < 0) {
    cursor.value = edit.back(tab.value, cursor.value);
    return;
  }
  const next = edit.forward(tab.value, cursor.value, barTicks);
  void save(next.tab);
  cursor.value = next.cursor;
}

// hearing a note: on the instrument of the track, for a moment
let letGo: (() => void) | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
function quiet(): void {
  clearTimeout(timer);
  letGo?.();
  letGo = undefined;
}
function sound(string: number, fret: number): void {
  quiet();
  const { track, tab: written } = found.value ?? {};
  try {
    letGo = track && written && ctx.services.get('player').hold(track.id, written.tuning[string]! + written.capo + fret, 92);
    timer = setTimeout(quiet, 400);
  } catch {
    letGo = undefined;
  }
}

function put(fret: number): boolean {
  const done = !!tab.value && change(edit.putFret(tab.value, cursor.value, fret, wished.value, barTicks));
  if (done) {
    sound(cursor.value.string, fret);
  }
  return done;
}
function pick(string: number, fret: number): void {
  cursor.value = { ...cursor.value, string };
  if (how.value === 'chord') {
    put(fret);
    return;
  }
  // one after another: the note takes the place of what the beat had
  const at = cursor.value;
  const cleared = tab.value && (edit.beatAt(tab.value, at) ? edit.putRest(tab.value, at, wished.value, barTicks) : tab.value);
  if (cleared && change(edit.putFret(cleared, at, fret, wished.value, barTicks))) {
    sound(string, fret);
    move(1);
  }
}
function rest(): void {
  if (tab.value && change(edit.putRest(tab.value, cursor.value, wished.value, barTicks))) {
    move(1);
  }
}
function remove(): void {
  const next = tab.value && edit.remove(tab.value, cursor.value);
  if (next) {
    void save(next);
  } else {
    // nothing there yet: back to what was written last, as in a text
    move(-1);
  }
}
function setLength(next: edit.Length): void {
  if (!tab.value || !beat.value || change(edit.setLength(tab.value, cursor.value, next, barTicks))) {
    wished.value = next;
  }
}
const lengths = computed(() =>
  (pro.value ? edit.DURATIONS : edit.DURATIONS.slice(0, 5)).map((d) => ({
    value: String(d),
    label: d === 1 ? '1' : `1/${d}`,
    title: t(`notation-editor.lengths.${d}`),
  })),
);
const duration = computed({
  get: () => String(length.value.duration),
  set: (value) => setLength({ ...length.value, duration: Number(value) }),
});
const dotted = computed({ get: () => length.value.dots > 0, set: (on) => setLength({ ...length.value, dots: on ? 1 : 0 }) });
const triplet = computed({
  get: () => !!length.value.tuplet,
  set: (on) => {
    const { tuplet: _tuplet, ...plain } = length.value;
    setLength(on ? { ...plain, tuplet: [3, 2] } : plain);
  },
});

const TECHNIQUES: { technique: edit.Technique; mark: string }[] = [
  { technique: { type: 'hammer' }, mark: 'H' },
  { technique: { type: 'slide' }, mark: '/' },
  { technique: { type: 'bend', semitones: 2 }, mark: '⤴' },
  { technique: { type: 'vibrato' }, mark: '~' },
  { technique: { type: 'palmMute' }, mark: 'PM' },
  { technique: { type: 'letRing' }, mark: '⌒' },
  { technique: { type: 'harmonic' }, mark: '◇' },
  { technique: { type: 'dead' }, mark: '✕' },
];
const has = (type: edit.Technique['type']) => !!note.value?.techniques?.some((x) => x.type === type);
const toggle = (technique: edit.Technique) => {
  const next = tab.value && edit.toggle(tab.value, cursor.value, technique);
  return next && void save(next);
};
const held = computed(() => !!beat.value?.notes.some((n) => n.techniques?.some((x) => x.type === 'tie')));
function hold(): void {
  const next = tab.value && edit.hold(tab.value, cursor.value, wished.value, barTicks);
  if (next) {
    void save(next);
  } else {
    tell('notation-editor.nothingToHold');
  }
}
const insert = () => tab.value && change(edit.insertBeat(tab.value, cursor.value, wished.value, barTicks));
const addBar = () => tab.value && void save(edit.addBar(tab.value, cursor.value.bar));
function removeBar(): void {
  const next = tab.value && edit.removeBar(tab.value, cursor.value.bar);
  if (next) {
    cursor.value = edit.within(next, { ...cursor.value, beat: 0 });
    void save(next);
  }
}

/** Digits typed one after the other quickly are one fret: 1, 2 is 12. */
const QUICK_MS = 800;
let typed: { fret: number; at: number; place: string } | undefined;
function digit(value: number): void {
  const place = JSON.stringify(cursor.value);
  const now = performance.now();
  const both = typed && typed.place === place && now - typed.at < QUICK_MS ? typed.fret * 10 + value : value;
  const fret = both <= 24 ? both : value;
  typed = put(fret) ? { fret, at: now, place } : undefined;
}
function key(event: KeyboardEvent): void {
  const target = event.target as HTMLElement;
  if (event.ctrlKey || event.metaKey || event.altKey || !tab.value || target.closest('input, select, textarea, dialog')) {
    return;
  }
  const string = (by: number) => () => {
    cursor.value = edit.within(tab.value!, { ...cursor.value, string: Math.max(0, cursor.value.string + by) });
  };
  const longer = (by: -1 | 1) => () => {
    const next = edit.DURATIONS[(edit.DURATIONS as readonly number[]).indexOf(length.value.duration) + by];
    return next && setLength({ ...length.value, duration: next });
  };
  const acts: Record<string, (() => unknown) | undefined> = {
    ArrowLeft: () => move(-1),
    ArrowRight: () => move(1),
    ArrowUp: string(1),
    ArrowDown: string(-1),
    Delete: remove,
    Backspace: remove,
    '+': longer(-1),
    '-': longer(1),
    r: rest,
    '.': () => (dotted.value = !dotted.value),
    ' ': target.closest('button, a') ? undefined : () => void play(),
  };
  const act = /^\d$/.test(event.key) ? () => digit(Number(event.key)) : acts[event.key];
  if (act) {
    event.preventDefault();
    event.stopPropagation();
    act();
  }
}

// the song from the bar of the cursor, and the beat that sounds
const audio = ctx.services.get('audio');
const playing = shallowRef(false);
const sounding = shallowRef<edit.Cursor>();
useRafFn(() => {
  playing.value = audio.song.playing;
  if (!playing.value || !tab.value) {
    sounding.value = undefined;
    return;
  }
  const tick = audio.song.positionTick;
  const bar = timeline.value.bar(tick) - first.value;
  let at = timeline.value.barStart(bar + first.value);
  const now = tab.value.measures[bar]?.beats.findIndex((b) => tick < (at += tabBeatTicks(b, PPQ))) ?? -1;
  if (now < 0) {
    sounding.value = undefined;
  } else if (sounding.value?.bar !== bar || sounding.value.beat !== now) {
    sounding.value = { bar, beat: now, string: 0 };
  }
});
async function play(): Promise<void> {
  if (audio.song.playing) {
    await ctx.commands.execute('song.stop');
    return;
  }
  audio.song.seek(audio.song.secondsAt(timeline.value.barStart(first.value + cursor.value.bar)));
  await ctx.commands.execute('song.play');
}
const undo = () => ctx.commands.execute('edit.undo');
onBeforeUnmount(() => {
  quiet();
  if (audio.song.playing) {
    void ctx.commands.execute('song.stop');
  }
});

/** The tab alone, from its first bar, for the sheet: a rest stands where the next note goes, and in empty bars. */
const song = computed<Project | undefined>(() => {
  const { track } = found.value ?? {};
  if (!tab.value || track?.kind !== 'instrument') {
    return undefined;
  }
  const { bar, beat: at } = cursor.value;
  const next = beat.value ? undefined : edit.fitting(tab.value, bar, wished.value, barTicks);
  const silent = (l: edit.Length): edit.Beat => ({ ...l, rest: true, notes: [] });
  const measures = tab.value.measures.map(({ beats }, i) => {
    if (i === bar && next && at === beats.length) {
      return { beats: [...beats, silent(next)] };
    }
    return { beats: beats.length ? beats : [silent({ duration: 1, dots: 0 })] };
  });
  const { instrument, tuning, capo } = tab.value;
  const { clips: _clips, instrument: sounds, noteEffects: _effects, lyrics: _lyrics, ...base } = track;
  return {
    ...project.value,
    tempoMap: project.value.tempoMap.slice(0, 1),
    meterMap: measures.map((_, i) => ({ ...timeline.value.meter(first.value + i), bar: i })),
    chords: [],
    tracks: [{ ...base, kind: 'tab', instrument, tuning, capo, sound: sounds, measures }],
  } as unknown as Project;
});

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const tuned = computed(() => tab.value?.tuning.map((pitch) => pitch + tab.value!.capo) ?? []);
const where = computed(() => {
  const { bar, beat: at, string } = cursor.value;
  const name = showNote(NAMES[(tuned.value[string] ?? 0) % 12]!);
  return t('notation-editor.at', { bar: first.value + bar + 1, beat: at + 1, string: name, number: tuned.value.length - string });
});
const notes = computed(() => tab.value && playedTab(tab.value, timeline.value, first.value, PPQ).notes.length);
/** The onboarding plugin may be switched off; then the neck is drawn right-handed. */
const leftHanded = (() => {
  try {
    return ctx.services.get('onboarding').hand() === 'left';
  } catch {
    return false;
  }
})();
const failed = shallowRef(false);
const savingAs = shallowRef(false);
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="tab-editor" @keydown="key">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('notation-editor.back') }}</TwButton>
    <TwPageHeader :title="found?.track.name ?? t('notation-editor.name')" :subtitle="t('notation-editor.subtitle')" />
    <p v-if="!tab || !song" class="opacity-70" data-testid="tab-gone">{{ t(found ? 'notation-editor.noTab' : 'notation-editor.gone') }}</p>
    <template v-else>
      <div class="flex flex-wrap items-center gap-2">
        <TwButton :variant="playing ? 'default' : 'primary'" :disabled="!notes && !playing" data-testid="tab-play" @click="play">
          {{ playing ? `■ ${t('notation-editor.stop')}` : `▶ ${t('notation-editor.play')}` }}
        </TwButton>
        <TwButton variant="ghost" size="sm" data-testid="tab-undo" @click="undo">↶ {{ t('notation-editor.undo') }}</TwButton>
        <TwButton variant="ghost" size="sm" :disabled="!notes" data-testid="tab-save" @click="savingAs = true"
          >⤓ {{ t('notation-editor.saveAs') }}</TwButton
        >
        <span class="text-sm opacity-70 sm:ms-auto" role="status" data-testid="tab-where">{{ where }}</span>
      </div>

      <TwAlert v-if="failed" tone="error">{{ t('notation-editor.notDrawn') }}</TwAlert>
      <TabSheet
        tabindex="0"
        :aria-label="t('notation-editor.sheet')"
        role="group"
        :ctx="ctx"
        :song="song"
        :strings="tab.tuning.length"
        :cursor="cursor"
        :playing="sounding"
        @tap="cursor = edit.within(tab, $event)"
        @failed="failed = true"
      />

      <div class="space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <TwSegmentedControl v-model="duration" :options="lengths" :label="t('notation-editor.length')" test-id-prefix="tab-length" />
          <template v-if="pro">
            <TwToggle v-model="dotted" :label="t('notation-editor.dotted')" data-testid="tab-dotted" />
            <TwToggle v-model="triplet" :label="t('notation-editor.triplet')" data-testid="tab-triplet" />
          </template>
          <TwSegmentedControl v-model="how" :options="hows" :label="t('notation-editor.howLabel')" test-id-prefix="tab-how" />
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <TwButton size="sm" :aria-label="t('notation-editor.previous')" data-testid="tab-back" @click="move(-1)">←</TwButton>
          <TwButton size="sm" data-testid="tab-next" @click="move(1)">{{ t('notation-editor.next') }} →</TwButton>
          <TwButton size="sm" variant="outline" data-testid="tab-rest" @click="rest">{{ t('notation-editor.rest') }}</TwButton>
          <TwButton size="sm" variant="outline" data-testid="tab-delete" @click="remove">⌫ {{ t('notation-editor.delete') }}</TwButton>
          <template v-if="pro">
            <TwButton size="sm" :variant="held ? 'primary' : 'outline'" :aria-pressed="held" data-testid="tab-hold" @click="hold">{{
              t('notation-editor.hold')
            }}</TwButton>
            <TwButton size="sm" variant="outline" data-testid="tab-insert" @click="insert">{{ t('notation-editor.insert') }}</TwButton>
            <TwButton size="sm" variant="outline" data-testid="tab-add-bar" @click="addBar">＋ {{ t('notation-editor.bar') }}</TwButton>
            <TwButton size="sm" variant="outline" :disabled="tab.measures.length < 2" data-testid="tab-remove-bar" @click="removeBar"
              >− {{ t('notation-editor.bar') }}</TwButton
            >
          </template>
        </div>
        <div
          v-if="pro"
          class="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap"
          role="group"
          :aria-label="t('notation-editor.techniquesLabel')"
        >
          <TwButton
            v-for="{ technique, mark } in TECHNIQUES"
            :key="technique.type"
            size="xs"
            class="shrink-0"
            :variant="has(technique.type) ? 'primary' : 'outline'"
            :aria-pressed="has(technique.type)"
            :disabled="!note"
            :data-testid="`tab-technique-${technique.type}`"
            @click="toggle(technique)"
            >{{ mark }} {{ t(`notation-editor.techniques.${technique.type}`) }}</TwButton
          >
        </div>
        <FretPicker
          :tuning="tuned"
          :frets="pro ? 24 : 12"
          :notes="beat?.notes ?? []"
          :string="cursor.string"
          :left-handed="leftHanded"
          @pick="pick"
        />
        <p class="hidden text-xs opacity-60 pointer-fine:block">{{ t('notation-editor.keys') }}</p>
      </div>
      <SaveTab v-model:open="savingAs" :ctx="ctx" />
    </template>
  </section>
</template>
