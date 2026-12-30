<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { computed, onBeforeUnmount, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { DYNAMICS, dynamicOf, GM_DRUMS, persisted, PPQ, showNote, useSongKey, type Articulation, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwPageHeader, TwPianoKeyboard, TwSegmentedControl, TwSelect, TwToggle } from '@/shared/ui';
import DrumPads from './DrumPads.vue';
import { drumOn, isDrum, padOf, PADS } from './drums';
import EditorBar from './EditorBar.vue';
import { forEditor } from './keys';
import MakeTab from './MakeTab.vue';
import MidiKeys from './MidiKeys.vue';
import * as edit from './staffEdit';
import { letterNear, lineOf, pitchOf, type Tapped } from './staffPlace';
import StaffSheet from './StaffSheet.vue';
import { useSound } from './useSound';
import { useStaff } from './useStaff';
import { wordsAfterRemoval, wordsAfterRepeat } from './words';
import WordsField from './WordsField.vue';

/** Notes on a staff: tapped on its lines, on piano keys or drum pads, played on a MIDI keyboard, or typed. */
const { ctx, clipId } = defineProps<{ ctx: PluginContext; clipId: string }>();
const { t } = useI18n();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
const staff = useStaff(ctx, () => clipId);
const { notes, found, grand, hand } = staff;
/** Drums: hits are added to what is there, and a length is only how far the cursor goes on. */
const kit = computed(() => {
  const sound = found.value?.track.instrument;
  return !!sound && 'instrumentId' in sound && sound.instrumentId === GM_DRUMS;
});
const { playing, position, play, sound } = useSound(ctx);

const cursor = shallowRef<edit.Spot>({ tick: staff.least.value });
const chord = computed(() => edit.chordAt(notes.value, cursor.value.tick));
/** How long the next note is; on a note that is there, its own length. */
const wished = shallowRef<edit.Length>({ duration: 4, dotted: false });
const length = computed(() => {
  const { startOf, endOf } = edit.drawn(notes.value);
  return chord.value.length && !kit.value ? edit.lengthOf(Math.max(...chord.value.map((n) => endOf(n) - startOf(n)))) : wished.value;
});
const ticks = computed(() => edit.ticksOf(wished.value));
const how = persisted<'melody' | 'chord'>(ctx.storage, 'how', 'melody');
const hows = computed(() => (['melody', 'chord'] as const).map((value) => ({ value, label: t(`notation-editor.how.${value}`) })));

/** Where the last note went: keys pressed while another is down join it there. */
let last = 0;
function hear(pitch: number): void {
  if (found.value) {
    sound(found.value.track.id, pitch);
  }
}
/** A triplet has its place in a beat; said once where it has none. */
function fits(): boolean {
  const ok = edit.fits(cursor.value.tick, ticks.value);
  if (!ok) {
    ctx.ui.toast({ kind: 'info', text: 'notation-editor.tripletPlace' });
  }
  return ok;
}
/** A hit on a drum; false where none can be. */
function strike(pitch: number, join: boolean): boolean {
  const { tick } = cursor.value;
  if (!join && !fits()) {
    return false;
  }
  const together = how.value === 'chord' && !join;
  const at = join ? last : tick;
  const there = chord.value.some((n) => n.pitch === pitch);
  const after =
    together && there ? edit.remove(notes.value, { tick, pitch }) : edit.hit(notes.value, at, pitch, ticks.value, velocity.value);
  void staff.save(after);
  if (!together && !join) {
    last = tick;
    // over what is there: a kick every beat under a hi-hat in eighths
    cursor.value = { tick: edit.settle(tick + ticks.value, ticks.value) };
  }
  return true;
}
function write(pitch: number, join = false): void {
  const { tick } = cursor.value;
  if (kit.value) {
    if (!strike(pitch, join)) {
      return;
    }
  } else if (join) {
    void staff.save(edit.toggle(notes.value, last, pitch, ticks.value));
  } else if (!fits()) {
    return;
  } else if (how.value === 'chord') {
    void staff.save(edit.toggle(notes.value, tick, pitch, ticks.value, velocity.value));
    cursor.value = { tick, pitch };
  } else {
    last = tick;
    void staff.save(edit.put(notes.value, tick, pitch, ticks.value, velocity.value));
    cursor.value = { tick: edit.settle(tick + ticks.value, ticks.value) };
  }
  next.value = undefined;
  hear(pitch);
}
/** A note that is there is chosen; on a free line one is written. */
function tap({ staff: on, tick, step, pitch }: Tapped): void {
  hand.value = on ? 'left' : 'right';
  cursor.value = { tick: Math.max(staff.least.value, edit.settle(tick, ticks.value, Math.floor)), pitch };
  next.value = undefined;
  if (pitch === undefined) {
    write(kit.value ? drumOn(lineOf(step)) : pitchOf(step, accidentals.value));
  } else {
    hear(pitch);
  }
}
const hands = computed(() => (['right', 'left'] as const).map((value) => ({ value, label: t(`notation-editor.hands.${value}`) })));
function setHand(to: 'right' | 'left'): void {
  hand.value = to;
  cursor.value = { tick: cursor.value.tick };
  next.value = undefined;
}
function move(direction: -1 | 1): void {
  const to = direction > 0 ? edit.forward : edit.back;
  const { tick } = cursor.value;
  next.value = undefined;
  const there = kit.value ? edit.step(notes.value, tick, direction * ticks.value) : to(notes.value, tick, ticks.value);
  cursor.value = { tick: Math.max(staff.least.value, there) };
}
function rest(): void {
  const { tick } = cursor.value;
  if (!fits()) {
    return;
  }
  void staff.save(edit.clear(notes.value, tick, tick + ticks.value));
  cursor.value = { tick: edit.settle(tick + ticks.value, ticks.value) };
}
function remove(): void {
  if (chord.value.length) {
    void staff.save(edit.remove(notes.value, cursor.value));
    cursor.value = { tick: cursor.value.tick };
  } else {
    // nothing there: back to what was written last, as in a text
    move(-1);
  }
}
/** The note at the cursor, or the one just written before it. */
const meant = computed(() =>
  chord.value.length ? cursor.value : { tick: edit.back(notes.value, cursor.value.tick, edit.GRID), pitch: undefined },
);
function transpose(by: number): void {
  const spot = meant.value;
  const moved = edit.transpose(notes.value, spot, by);
  if (!moved) {
    return;
  }
  void staff.save(moved);
  if (cursor.value.pitch !== undefined && spot === cursor.value) {
    cursor.value = { ...cursor.value, pitch: cursor.value.pitch + by };
  }
  hear(cursor.value.pitch ?? edit.chordAt(moved, spot.tick)[0]!.pitch);
}
function setLength(to: edit.Length): void {
  wished.value = edit.possible(to);
  if (kit.value || (chord.value.length && !fits())) {
    return;
  }
  void staff.save(edit.setLength(notes.value, cursor.value.tick, ticks.value));
}
const lengths = computed(() =>
  edit.DURATIONS.map((d) => ({ value: String(d), label: d === 1 ? '1' : `1/${d}`, title: t(`notation-editor.lengths.${d}`) })),
);
const duration = computed({
  get: () => String(length.value.duration),
  set: (value) => setLength({ ...length.value, duration: Number(value) }),
});
const dotted = computed({ get: () => length.value.dotted, set: (on) => setLength({ ...length.value, dotted: on, triplet: false }) });
const triplet = computed({
  get: () => !!length.value.triplet,
  // the switch means the next note where a longer one cannot be one of three
  set: (on) => setLength({ ...length.value, dotted: false, triplet: on }),
});

/** How loud the next note is when that was chosen where none is yet. */
const next = shallowRef<number>();
const velocity = computed(() => next.value ?? edit.velocityAt(notes.value, cursor.value.tick));
const level = computed({
  get: () => String(dynamicOf(velocity.value)),
  set: (value) => {
    void staff.save(edit.setLevel(notes.value, cursor.value.tick, Number(value)));
    next.value = chord.value.length ? undefined : DYNAMICS[Number(value)]!.velocity;
  },
});
/** Simple mode: soft, medium, loud – and what is there. */
const SIMPLE = ['p', 'mf', 'f'];
const levels = computed(() =>
  DYNAMICS.flatMap(({ name }, i) =>
    pro.value || SIMPLE.includes(name) || String(i) === level.value
      ? [{ value: String(i), label: `${pro.value ? `${name} – ` : ''}${t(`notation-editor.levels.${name}`)}` }]
      : [],
  ),
);

const ARTICULATIONS: { articulation: Articulation; mark: string }[] = [
  { articulation: 'staccato', mark: '·' },
  { articulation: 'legato', mark: '⌒' },
];
const played = (articulation: Articulation) => chord.value.some((n) => n.articulation === articulation);
const articulate = (articulation: Articulation) => void staff.save(edit.articulate(notes.value, cursor.value, articulation));

const bar = computed(() => staff.barOf(cursor.value.tick));
/** From where to where the bar of the cursor goes; the first one from where the clip begins. */
const barTicks = (): [number, number] => [staff.barStart(bar.value), staff.barStart(bar.value + 1)];
function repeatBar(): void {
  const [from, to] = barTicks();
  const words = wordsAfterRepeat(staff.words.value, staff.all.value, from, to);
  void staff.saveBars((own) => edit.repeatBar(own, from, to), Math.max(staff.length.value, to) + to - from, words);
  cursor.value = { tick: to };
}
function removeBar(): void {
  const [from, to] = barTicks();
  const words = wordsAfterRemoval(staff.words.value, staff.all.value, from, to);
  void staff.saveBars((own) => edit.removeBar(own, from, to), staff.length.value - (to - from), words);
  cursor.value = { tick: Math.max(staff.least.value, from) };
}
const oneBar = computed(() => staff.length.value <= staff.barStart(1));

const scale = computed(() => staff.scaleAt(cursor.value.tick));
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const accidentals = computed(() => LETTERS.map((letter) => scale.value.find((n) => n.letter === letter)!.accidental));
const {
  key: songKey,
  options: songKeys,
  label: songKeyLabel,
} = useSongKey(
  () => staff.project.value,
  (command, params) => ctx.commands.execute(command, params),
);

const root = useTemplateRef<HTMLElement>('root');
function key(event: KeyboardEvent): void {
  const target = event.target as HTMLElement;
  // piano keys take no focus, so a key may come from the page around the editor
  if (!forEditor(event) || !(root.value?.contains(target) || target.contains(root.value))) {
    return;
  }
  const longer = (by: -1 | 1) => () => {
    const to = edit.DURATIONS[(edit.DURATIONS as readonly number[]).indexOf(length.value.duration) + by];
    return to && setLength({ ...length.value, duration: to });
  };
  const acts: Record<string, (() => unknown) | undefined> = {
    ArrowLeft: () => move(-1),
    ArrowRight: () => move(1),
    ArrowUp: kit.value ? undefined : () => transpose(event.shiftKey ? 12 : 1),
    ArrowDown: kit.value ? undefined : () => transpose(event.shiftKey ? -12 : -1),
    Delete: remove,
    Backspace: remove,
    '+': longer(-1),
    '-': longer(1),
    r: rest,
    PageUp: grand.value ? () => setHand('right') : undefined,
    PageDown: grand.value ? () => setHand('left') : undefined,
    '.': () => (dotted.value = !dotted.value),
    t: () => (triplet.value = !triplet.value),
    ' ': target.closest('button, a') ? undefined : listen,
  };
  // the German H is the B
  const letter = kit.value ? -1 : LETTERS.indexOf(event.key.toUpperCase().replace('H', 'B'));
  const pad = kit.value && /^[1-9]$/.test(event.key) ? PADS[Number(event.key) - 1] : undefined;
  const act = pad ? () => write(pad.pitch) : letter < 0 ? acts[event.key] : () => write(letterNear(letter, near.value, accidentals.value));
  if (act) {
    event.preventDefault();
    event.stopPropagation();
    act();
  }
}
useEventListener(window, 'keydown', key, { capture: true });
const listen = () => play(staff.origin.value + Math.max(staff.least.value, staff.barStart(bar.value)));

/** The middle of the staff. */
const centre = computed(() => (grand.value && hand.value === 'left' ? 50 : 71));
/** The pitch a typed letter goes near to: the note before, or the middle of the staff. */
const near = computed(() => edit.chordAt(notes.value, meant.value.tick)[0]?.pitch ?? centre.value);
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const drumName = (pitch: number) => {
  const pad = padOf(pitch);
  return pad ? t(`notation-editor.drums.${pad.id}`) : t('notation-editor.drums.other', { number: pitch });
};
const nameOf = (pitch: number) =>
  kit.value
    ? drumName(pitch)
    : showNote(`${scale.value.find((n) => n.pc === pitch % 12)?.name ?? NAMES[pitch % 12]!}${Math.floor(pitch / 12) - 1}`);
const where = computed(() => {
  const { tick } = cursor.value;
  const beat = Math.floor((tick - staff.barStart(bar.value)) / ((PPQ * 4) / staff.meterAt(tick).denominator)) + 1;
  const names = [...chord.value].sort((a, b) => a.pitch - b.pitch).map((n) => nameOf(n.pitch));
  return t('notation-editor.staffAt', {
    bar: staff.first.value + bar.value + 1,
    beat,
    notes: names.join(kit.value ? ' + ' : ' ') || t('notation-editor.nothing'),
  });
});
const song = computed(() => staff.songWith(cursor.value));
/** Three octaves of keys: where most of the part is. */
const low = computed(() => {
  const middle = notes.value.length ? notes.value.reduce((sum, n) => sum + n.pitch, 0) / notes.value.length : centre.value;
  return middle < 57 ? 28 : 48;
});
const now = computed(() => (position.value === undefined ? undefined : position.value - staff.origin.value));
const failed = shallowRef(false);
const making = shallowRef(false);
const writing = shallowRef(staff.words.value.length > 0);

// quick, whichever keyboard is used
const midi = ctx.services.get('input').midi;
const down = new Set<number>();
const listening = midi.onNote(({ type, note }) => {
  if (type === 'off') {
    down.delete(note);
    return;
  }
  if (kit.value && !isDrum(note)) {
    return;
  }
  write(note, down.size > 0 && how.value === 'melody');
  down.add(note);
});
onBeforeUnmount(() => listening.dispose());
</script>

<template>
  <div ref="root" class="space-y-4" data-testid="staff-editor">
    <TwPageHeader
      :title="found?.track.name ?? ''"
      :subtitle="t(kit ? 'notation-editor.drums.subtitle' : 'notation-editor.staffSubtitle')"
    />
    <EditorBar :ctx="ctx" :playing="playing" :empty="!staff.all.value.length" :where="where" @play="listen">
      <TwButton
        v-if="!kit"
        variant="ghost"
        size="sm"
        :aria-expanded="writing"
        data-testid="staff-write-words"
        @click="writing = !writing"
        >{{ t('notation-editor.words.label') }}</TwButton
      >
      <TwButton
        v-if="staff.all.value.length && !kit"
        variant="ghost"
        size="sm"
        :aria-expanded="making"
        data-testid="staff-make-tab"
        @click="making = !making"
        >{{ t('notation-editor.asTab') }}</TwButton
      >
    </EditorBar>
    <MakeTab v-if="making" :ctx="ctx" :clip-id="clipId" />
    <TwAlert v-if="failed" tone="error">{{ t('notation-editor.notDrawn') }}</TwAlert>
    <StaffSheet
      v-if="song"
      tabindex="0"
      role="group"
      :aria-label="t('notation-editor.staffSheet')"
      :ctx="ctx"
      :song="song"
      :cursor="cursor"
      :staff="grand && hand === 'left' ? 1 : 0"
      :position="now"
      :ticks="ticks"
      :between="kit"
      @tap="tap"
      @failed="failed = true"
    />
    <WordsField v-if="writing && !kit" :notes="staff.sung.value" :words="staff.words.value" :pro="pro" @write="staff.saveWords" />
    <div class="space-y-2">
      <div class="flex flex-wrap items-center gap-2">
        <TwSegmentedControl
          v-if="grand"
          :model-value="hand"
          :options="hands"
          :label="t('notation-editor.handsLabel')"
          test-id-prefix="staff-hand"
          @update:model-value="setHand"
        />
        <TwSegmentedControl v-model="duration" :options="lengths" :label="t('notation-editor.length')" test-id-prefix="tab-length" />
        <TwToggle
          v-if="pro"
          v-model="dotted"
          :disabled="length.duration === 16"
          :label="t('notation-editor.dotted')"
          data-testid="tab-dotted"
        />
        <TwToggle
          v-if="pro"
          v-model="triplet"
          :disabled="!edit.THREES.includes(length.duration)"
          :label="t('notation-editor.triplet')"
          data-testid="tab-triplet"
        />
        <TwSegmentedControl v-model="how" :options="hows" :label="t('notation-editor.howLabel')" test-id-prefix="tab-how" />
        <TwSelect v-model="level" size="sm" :options="levels" :label="t('notation-editor.loudness')" data-testid="staff-level" />
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <TwButton size="sm" :aria-label="t('notation-editor.previous')" data-testid="tab-back" @click="move(-1)">←</TwButton>
        <TwButton size="sm" data-testid="tab-next" @click="move(1)">{{ t('notation-editor.next') }} →</TwButton>
        <TwButton size="sm" variant="outline" data-testid="tab-rest" @click="rest">{{ t('notation-editor.rest') }}</TwButton>
        <template v-if="!kit">
          <TwButton size="sm" variant="outline" data-testid="staff-lower" @click="transpose(-1)"
            >♭ {{ t('notation-editor.lower') }}</TwButton
          >
          <TwButton size="sm" variant="outline" data-testid="staff-higher" @click="transpose(1)"
            >♯ {{ t('notation-editor.higher') }}</TwButton
          >
        </template>
        <TwButton size="sm" variant="outline" data-testid="tab-delete" @click="remove">⌫ {{ t('notation-editor.delete') }}</TwButton>
        <TwButton size="sm" variant="outline" data-testid="tab-repeat" @click="repeatBar">{{ t('notation-editor.repeat') }}</TwButton>
      </div>
      <div v-if="pro" class="flex flex-wrap items-center gap-2">
        <TwButton
          v-for="{ articulation, mark } in kit ? [] : ARTICULATIONS"
          :key="articulation"
          size="sm"
          :variant="played(articulation) ? 'primary' : 'outline'"
          :aria-pressed="played(articulation)"
          :disabled="!chord.length"
          :data-testid="`staff-${articulation}`"
          @click="articulate(articulation)"
          >{{ mark }} {{ t(`notation-editor.articulations.${articulation}`) }}</TwButton
        >
        <TwButton size="sm" variant="outline" :disabled="oneBar" data-testid="tab-remove-bar" @click="removeBar">{{
          t('notation-editor.removeBar')
        }}</TwButton>
        <TwSelect v-if="!kit" v-model="songKey" size="sm" :options="songKeys" :label="songKeyLabel" data-testid="staff-key" />
      </div>
      <DrumPads v-if="kit" :pressed="chord.map((n) => n.pitch)" :pro="pro" @hit="write($event)" />
      <TwPianoKeyboard
        v-else
        :from="low"
        :to="low + 36"
        :pressed="chord.map((n) => n.pitch)"
        labels="c"
        :label="t('notation-editor.pianoKeys')"
        data-testid="staff-keys"
        @note-on="write($event)"
      />
      <MidiKeys :ctx="ctx" />
      <p class="text-sm opacity-60 pointer-coarse:hidden">
        {{ t(`notation-editor.${kit ? 'drums.keys' : grand ? 'staffKeysPiano' : 'staffKeys'}`) }}
      </p>
    </div>
  </div>
</template>
