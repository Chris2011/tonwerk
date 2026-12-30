<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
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
import BarTools from './BarTools.vue';
import EditorBar from './EditorBar.vue';
import FretPicker from './FretPicker.vue';
import { forEditor } from './keys';
import TabSheet from './TabSheet.vue';
import * as edit from './tabEdit';
import { useSound } from './useSound';

/** One tab: the sheet with a cursor, a neck to tap the notes on, how long they are. */
const { ctx, clipId } = defineProps<{ ctx: PluginContext; clipId: string }>();
const { t } = useI18n();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');

const project = computed(() => ctx.project.get());
const timeline = computed(() => timelineOf(project.value));
const found = computed(() => {
  for (const track of project.value.tracks) {
    const clip = track.kind === 'instrument' ? track.clips.find((c) => c.id === clipId) : undefined;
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
const whole = shallowRef(found.value?.tab);
/** The voice one writes: 0 the first, 1 the second one, the bass below a melody. */
const voice = shallowRef(0);
/** The tab as it is edited: the `beats` of its bars are those of the voice one writes. */
const tab = computed(() => whole.value && (voice.value ? edit.swapped(whole.value) : whole.value));
const cursor = shallowRef<edit.Cursor>({ bar: 0, beat: 0, string: Math.max(0, (tab.value?.tuning.length ?? 1) - 1) });
let saving = 0;
function follow(): void {
  whole.value = found.value?.tab;
  cursor.value = tab.value ? edit.within(tab.value, cursor.value) : cursor.value;
}
watch(found, () => !saving && follow());
async function save(given: ClipTab): Promise<void> {
  if (given === tab.value) {
    return;
  }
  const next = voice.value ? edit.swapped(given) : given;
  whole.value = next;
  saving++;
  const result = await ctx.commands.execute('noteClip.setTab', { id: clipId, tab: next });
  saving--;
  if (!result.ok) {
    tell(`errors.${result.error.code}`, result.error.params);
  }
  if (!saving) {
    follow();
  }
}
const tell = (text: string, params?: Record<string, unknown>) => ctx.ui.toast({ kind: 'error', text, params });

/** The voices are to choose from in pro mode, and where a tab has two. */
const two = computed(() => pro.value || !!voice.value || !!whole.value?.measures.some((m) => m.second?.length));
const voices = computed(() => ['0', '1'].map((value) => ({ value, label: t(`notation-editor.voices.${value}`) })));
const chosen = computed({
  get: () => String(voice.value),
  set: (value) => {
    if (tab.value && Number(value) !== voice.value) {
      const there = edit.across(tab.value, cursor.value);
      voice.value = Number(value);
      cursor.value = there;
    }
  },
});
/** A tap on a note of the other voice goes over to it. */
function tap(at: edit.Cursor, other?: edit.Cursor): void {
  if (other && !edit.noteAt(tab.value!, at) && edit.noteAt(edit.swapped(tab.value!), other)) {
    voice.value = 1 - voice.value;
    cursor.value = other;
  } else {
    cursor.value = edit.within(tab.value!, at);
  }
}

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

const { playing, position, play: playFrom, sound: hear } = useSound(ctx);
function sound(string: number, fret: number): void {
  const { track, tab: written } = found.value ?? {};
  if (track && written) {
    hear(track.id, written.tuning[string]! + written.capo + fret);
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
/** What the tools for whole bars made, of both voices. */
function edited(next: ClipTab, to: edit.Cursor): void {
  cursor.value = to;
  void save(voice.value ? edit.swapped(next) : next);
}

/** Digits typed one after the other quickly are one fret: 1, 2 is 12. */
const QUICK_MS = 800;
let typed: { fret: number; at: number; place: string } | undefined;
function digit(value: number): void {
  const place = JSON.stringify([voice.value, cursor.value]);
  const now = performance.now();
  const both = typed && typed.place === place && now - typed.at < QUICK_MS ? typed.fret * 10 + value : value;
  const fret = both <= 24 ? both : value;
  typed = put(fret) ? { fret, at: now, place } : undefined;
}
function key(event: KeyboardEvent): void {
  const target = event.target as HTMLElement;
  if (!tab.value || !forEditor(event)) {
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
    v: () => two.value && (chosen.value = voice.value ? '0' : '1'),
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

/** The beat that sounds; the same object as long as it does. */
const sounding = computed<(edit.Cursor & { voice: number }) | undefined>((before) => {
  const tick = position.value;
  if (tick === undefined || !tab.value) {
    return undefined;
  }
  const bar = timeline.value.bar(tick) - first.value;
  let at = timeline.value.barStart(bar + first.value);
  const { beats = [], second = [] } = tab.value.measures[bar] ?? {};
  // where the voice one writes is empty, the other one shows the place
  const on = beats.length ? voice.value : 1 - voice.value;
  const now = (beats.length ? beats : second).findIndex((b) => tick < (at += tabBeatTicks(b, PPQ)));
  if (now < 0) {
    return undefined;
  }
  return before?.bar === bar && before.beat === now && before.voice === on ? before : { bar, beat: now, string: 0, voice: on };
});
const play = () => playFrom(timeline.value.barStart(first.value + cursor.value.bar));

/** The tab alone, from its first bar, for the sheet: a rest stands where the next note goes, and in empty bars. */
const song = computed<Project | undefined>(() => {
  const { track } = found.value ?? {};
  if (!tab.value || track?.kind !== 'instrument') {
    return undefined;
  }
  const { bar, beat: at } = cursor.value;
  const next = beat.value ? undefined : edit.fitting(tab.value, bar, wished.value, barTicks);
  const silent = (l: edit.Length): edit.Beat => ({ ...l, rest: true, notes: [] });
  const shown = tab.value.measures.map((measure, i) => {
    const { beats } = measure;
    if (i === bar && next && at === beats.length) {
      return { ...measure, beats: [...beats, silent(next)] };
    }
    return { ...measure, beats: beats.length ? beats : [silent({ duration: 1, dots: 0 })] };
  });
  const { measures } = voice.value ? edit.swapped({ ...tab.value, measures: shown }) : { measures: shown };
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
</script>

<template>
  <div v-if="tab && song" class="space-y-4" @keydown="key">
    <TwPageHeader :title="found?.track.name ?? ''" :subtitle="t('notation-editor.subtitle')" />
    <EditorBar :ctx="ctx" :playing="playing" :empty="!notes" :where="where" @play="play" />
    <TwAlert v-if="failed" tone="error">{{ t('notation-editor.notDrawn') }}</TwAlert>
    <TabSheet
      tabindex="0"
      :aria-label="t('notation-editor.sheet')"
      role="group"
      :ctx="ctx"
      :song="song"
      :strings="tab.tuning.length"
      :cursor="cursor"
      :voice="voice"
      :playing="sounding"
      @tap="tap"
      @failed="failed = true"
    />

    <div class="space-y-2">
      <div class="flex flex-wrap items-center gap-2">
        <TwSegmentedControl v-model="duration" :options="lengths" :label="t('notation-editor.length')" test-id-prefix="tab-length" />
        <template v-if="pro">
          <TwToggle v-model="dotted" :label="t('notation-editor.dotted')" data-testid="tab-dotted" />
          <TwToggle v-model="triplet" :label="t('notation-editor.triplet')" data-testid="tab-triplet" />
        </template>
        <TwSegmentedControl v-if="two" v-model="chosen" :options="voices" :label="t('notation-editor.voice')" test-id-prefix="tab-voice" />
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
        </template>
      </div>
      <BarTools v-if="whole" :ctx="ctx" :tab="whole" :cursor="cursor" :pro="pro" @edit="edited" />
      <div v-if="pro" class="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap" role="group" :aria-label="t('notation-editor.techniquesLabel')">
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
      <p class="hidden text-xs opacity-60 pointer-fine:block">
        {{ t('notation-editor.keys') }} {{ two ? t('notation-editor.voiceKey') : '' }}
      </p>
    </div>
  </div>
</template>
