<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { showNote, type ClipTab, type PluginContext } from '@/plugin-api';
import { TwButton, TwSelect } from '@/shared/ui';
import * as edit from './tabEdit';

/** Whole bars: repeated, and in pro mode copied, put in and taken out; pro mode also tunes the strings. */
const { ctx, tab, cursor, pro } = defineProps<{ ctx: PluginContext; tab: ClipTab; cursor: edit.Cursor; pro: boolean }>();
const emit = defineEmits<{ edit: [tab: ClipTab, cursor: edit.Cursor] }>();
const { t } = useI18n();

const SPANS = ['1', '2', '4', '8'] as const;
const span = shallowRef<(typeof SPANS)[number]>('1');
const spans = computed(() => SPANS.map((value) => ({ value, label: t('notation-editor.bars', { count: Number(value) }) })));
/** Simple mode knows one bar at a time. */
const count = computed(() => (pro ? Number(span.value) : 1));
const copied = shallowRef<ClipTab['measures']>([]);
const at = (bar: number) => ({ ...cursor, bar, beat: 0 });

const chosen = () => tab.measures.slice(cursor.bar, cursor.bar + count.value);
function repeat(): void {
  const bars = chosen();
  const next = cursor.bar + bars.length;
  emit('edit', edit.insertBars(tab, next, bars), at(next));
}
/** Into the bar of the cursor when it is empty, else after it. */
function paste(): void {
  const { beats, second } = tab.measures[cursor.bar]!;
  const empty = !beats.length && !second?.length;
  const bar = empty ? cursor.bar : cursor.bar + 1;
  emit('edit', edit.insertBars(tab, bar, copied.value, empty ? 1 : 0), at(bar));
}
const add = () => emit('edit', edit.insertBars(tab, cursor.bar + 1, [{ beats: [] }]), at(cursor.bar + 1));
function remove(): void {
  const next = edit.removeBars(tab, cursor.bar, count.value);
  emit('edit', next, edit.within(next, at(cursor.bar)));
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const notesOf = (strings: readonly number[]) => strings.map((pitch) => showNote(NAMES[pitch % 12]!)).join(' ');
const { TUNINGS } = ctx.services.get('theory');
const known = computed(() => TUNINGS.filter((x) => x.instrument.startsWith(tab.instrument) && x.strings.length === tab.tuning.length));
const OWN = 'own';
const tunings = computed(() => [
  ...(tuning.value === OWN ? [{ value: OWN, label: `${t('notation-editor.tunings.own')} (${notesOf(tab.tuning)})` }] : []),
  ...known.value.map(({ id, strings }) => ({ value: id as string, label: `${t(`notation-editor.tunings.${id}`)} (${notesOf(strings)})` })),
]);
const tuning = computed({
  get: (): string => known.value.find((x) => x.strings.join() === tab.tuning.join())?.id ?? OWN,
  set: (id) => {
    const strings = known.value.find((x) => x.id === id)?.strings;
    if (strings) {
      emit('edit', { ...tab, tuning: [...strings] }, cursor);
    }
  },
});
const CAPOS = Array.from({ length: 13 }, (_, i) => i);
const capos = computed(() =>
  CAPOS.map((fret) => ({ value: String(fret), label: t(fret ? 'notation-editor.capoAt' : 'notation-editor.noCapo', { fret }) })),
);
const capo = computed({ get: () => String(tab.capo), set: (fret) => emit('edit', { ...tab, capo: Number(fret) }, cursor) });
</script>

<template>
  <div class="flex flex-wrap items-center gap-2" data-testid="tab-bar-tools">
    <TwSelect v-if="pro" v-model="span" size="sm" :options="spans" :label="t('notation-editor.span')" data-testid="tab-span" />
    <TwButton size="sm" variant="outline" data-testid="tab-repeat" @click="repeat">{{ t('notation-editor.repeat') }}</TwButton>
    <template v-if="pro">
      <TwButton size="sm" variant="outline" data-testid="tab-copy" @click="copied = chosen()">{{ t('notation-editor.copy') }}</TwButton>
      <TwButton size="sm" variant="outline" :disabled="!copied.length" data-testid="tab-paste" @click="paste">{{
        t('notation-editor.paste')
      }}</TwButton>
      <TwButton size="sm" variant="outline" data-testid="tab-add-bar" @click="add">{{ t('notation-editor.addBar') }}</TwButton>
      <TwButton size="sm" variant="outline" :disabled="tab.measures.length <= count" data-testid="tab-remove-bar" @click="remove">{{
        t('notation-editor.removeBar')
      }}</TwButton>
      <TwSelect
        v-model="tuning"
        size="sm"
        class="max-w-full"
        :options="tunings"
        :label="t('notation-editor.tuning')"
        :title="t('notation-editor.tuningHint')"
        data-testid="tab-tuning"
      />
      <TwSelect v-model="capo" size="sm" :options="capos" :label="t('notation-editor.capo')" data-testid="tab-capo" />
    </template>
  </div>
</template>
