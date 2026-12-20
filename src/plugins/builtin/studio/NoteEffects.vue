<script setup lang="ts">
import { computed, nextTick, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { paramsOf, useSongKey, type NoteEffectType, type Project } from '@/plugin-api';
import { TwIconButton, TwRange, TwSelect, TwToggle } from '@/shared/ui';
import type { Studio } from './studio';

/** The note effects of the armed instrument track: a switch and a preset each – in pro mode a row of them with every knob. */
const { studio, trackId, slots } = defineProps<{
  studio: Studio;
  trackId: string;
  slots: Extract<ReturnType<() => Studio['project']['value']>['tracks'][number], { kind: 'instrument' }>['noteEffects'] | undefined;
}>();
const { t } = useI18n();
const types = studio.noteEffects();
const typeOf = (id: string) => types.find((type) => type.id === id);
const row = computed(() =>
  (slots ?? []).flatMap((slot) => {
    const type = typeOf(slot.effect);
    return type ? [{ slot, type, values: paramsOf(type, slot.params) }] : [];
  }),
);
type Slot = (typeof row.value)[number];

const run = (id: string, params: object) => studio.execute(id, { trackId, ...params }).catch(studio.tell);
const {
  key,
  options: keys,
  label: keyLabel,
} = useSongKey(
  () => studio.project.value as Project,
  (change, params) => studio.execute('studio.changeChords', { change, params }).catch(studio.tell),
);

/** Simple mode: one of each kind, in the order they make sense. */
function toggle(type: NoteEffectType, on: boolean): void {
  const there = row.value.find((r) => r.type === type);
  if (there) {
    void run('noteEffect.set', { id: there.slot.id, bypass: !on });
  } else {
    const before = row.value.filter((r) => types.indexOf(r.type) < types.indexOf(type)).length;
    void run('noteEffect.add', { effect: type.id, at: before });
  }
}
const isOn = (type: NoteEffectType) => row.value.some((r) => r.type === type && !r.slot.bypass);

const presetOf = ({ type, values }: Slot) =>
  type.presets.find((p) => Object.entries(p.params).every(([id, v]) => values[id] === v))?.id ?? '';
const presets = ({ type }: Slot) => [
  { value: '', label: t('studio.noteEffects.own') },
  ...type.presets.map((p) => ({ value: p.id, label: t(p.name) })),
];
function choose({ slot, type }: Slot, id: string): void {
  const preset = type.presets.find((p) => p.id === id);
  if (preset) {
    void run('noteEffect.set', { id: slot.id, params: { ...preset.params } });
  }
}
const turn = ({ slot }: Slot, param: string, value: number) => run('noteEffect.set', { id: slot.id, params: { [param]: value } });

const adding = shallowRef('');
const choices = computed(() => [
  { value: '', label: t('studio.noteEffects.add') },
  ...types.map((type) => ({ value: type.id, label: t(type.name) })),
]);
function add(effect: string): void {
  if (effect) {
    void run('noteEffect.add', { effect });
  }
  // after the select showed the choice, else it would stay there
  void nextTick(() => (adding.value = ''));
}
</script>

<template>
  <div v-if="types.length" class="space-y-3" data-testid="studio-note-effects">
    <ul v-if="!studio.pro.value" class="grid gap-3 sm:grid-cols-3">
      <li v-for="type in types" :key="type.id" class="flex flex-col items-start gap-1" :data-testid="`note-effect-${type.id}`">
        <TwToggle :model-value="isOn(type)" :label="t(type.name)" @update:model-value="toggle(type, $event)" />
        <template v-for="item in row.filter((r) => r.type === type && !r.slot.bypass).slice(0, 1)" :key="item.slot.id">
          <TwSelect
            :model-value="presetOf(item)"
            size="sm"
            :options="presets(item)"
            :label="t('studio.noteEffects.preset', { name: t(type.name) })"
            data-testid="note-effect-preset"
            @update:model-value="choose(item, $event)"
          />
        </template>
        <p v-if="!isOn(type)" class="text-sm opacity-70">{{ t(type.hint) }}</p>
      </li>
    </ul>
    <template v-else>
      <ol class="space-y-2">
        <li
          v-for="(item, i) in row"
          :key="item.slot.id"
          class="flex flex-wrap items-end gap-3 rounded-lg border border-base-300 p-2"
          data-testid="note-effect"
        >
          <TwToggle
            :model-value="!item.slot.bypass"
            :label="t(item.type.name)"
            @update:model-value="run('noteEffect.set', { id: item.slot.id, bypass: !$event })"
          />
          <TwSelect
            v-if="item.type.params.length > 1"
            :model-value="presetOf(item)"
            size="sm"
            :options="presets(item)"
            :label="t('studio.noteEffects.preset', { name: t(item.type.name) })"
            @update:model-value="choose(item, $event)"
          />
          <label v-for="param in item.type.params" :key="param.id" class="text-xs">
            <span class="flex justify-between gap-2 opacity-70">
              <span>{{ t(param.name) }}</span>
              <span v-if="!param.options" class="tabular-nums">{{ item.values[param.id] }} {{ param.unit ?? '' }}</span>
            </span>
            <TwSelect
              v-if="param.options"
              :model-value="String(item.values[param.id])"
              size="sm"
              :options="param.options.map((o) => ({ value: String(o.value), label: t(o.name) }))"
              :label="t(param.name)"
              :data-testid="`note-effect-${param.id}`"
              @update:model-value="turn(item, param.id, Number($event))"
            />
            <TwRange
              v-else
              class="w-28"
              :model-value="item.values[param.id]!"
              :min="param.min"
              :max="param.max"
              :step="param.step ?? 1"
              :label="t(param.name)"
              @update:model-value="turn(item, param.id, $event)"
            />
          </label>
          <div class="ms-auto flex gap-1">
            <TwIconButton
              size="sm"
              :label="t('studio.noteEffects.earlier', { name: t(item.type.name) })"
              :disabled="i === 0"
              data-testid="note-effect-earlier"
              @click="run('noteEffect.set', { id: item.slot.id, at: i - 1 })"
              >←</TwIconButton
            >
            <TwIconButton
              size="sm"
              :label="t('studio.noteEffects.remove', { name: t(item.type.name) })"
              data-testid="note-effect-remove"
              @click="run('noteEffect.remove', { id: item.slot.id })"
              >✕</TwIconButton
            >
          </div>
        </li>
      </ol>
      <TwSelect
        v-model="adding"
        size="sm"
        :options="choices"
        :label="t('studio.noteEffects.add')"
        data-testid="note-effect-add"
        @update:model-value="add"
      />
    </template>
    <div v-if="row.some((r) => !r.slot.bypass)" class="flex flex-wrap items-center gap-2 text-sm">
      <span>{{ keyLabel }}</span>
      <TwSelect v-model="key" size="sm" :options="keys" :label="keyLabel" data-testid="note-effect-key" />
    </div>
  </div>
</template>
