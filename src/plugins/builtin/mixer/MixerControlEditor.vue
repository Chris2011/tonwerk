<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { EffectType, SmartControl } from '@/plugin-api';
import { TwButton, TwDialog, TwInput, TwSelect } from '@/shared/ui';
import type { Knob } from './smart';

type Target = SmartControl['maps'][number];

/** Pro mode: what one smart control turns – each target between the numbers at its two ends –, its name; or a new one. */
const open = defineModel<boolean>('open', { required: true });
const { control, track, effects } = defineProps<{
  /** None: a new knob. */
  control?: Knob;
  track: { readonly name: string; readonly inserts: readonly { readonly id: string; readonly effect: string }[] };
  effects: readonly EffectType[];
}>();
const emit = defineEmits<{ save: [name: string, maps: Target[]]; remove: [] }>();
const { t, te } = useI18n();

const name = shallowRef('');
const maps = shallowRef<{ target: string; from: string; to: string }[]>([]);
watch(
  open,
  (now) => {
    if (now) {
      name.value = control ? (te(control.name) ? t(control.name) : control.name) : t('mixer.smart.newName');
      maps.value = (control?.maps ?? []).map((m) => ({ target: m.target, from: String(m.from), to: String(m.to) }));
    }
  },
  { immediate: true },
);
/** Everything on the track a knob can turn, with its range for a new target. */
const targets = computed(() => [
  { value: 'volume', label: t('mixer.smart.volume'), range: [-24, 6] as const },
  { value: 'pan', label: t('mixer.smart.pan'), range: [-1, 1] as const },
  ...track.inserts.flatMap((slot) => {
    const type = effects.find((e) => e.id === slot.effect);
    return (type?.params ?? []).map((param) => ({
      value: `insert:${slot.id}:${param.id}`,
      label: `${t(type!.name)} · ${t(param.name)}`,
      range: [param.min, param.max] as const,
    }));
  }),
]);
const options = computed(() => targets.value.map(({ value, label }) => ({ value, label })));
function add(): void {
  const free = targets.value.find((x) => !maps.value.some((m) => m.target === x.value)) ?? targets.value[0]!;
  maps.value = [...maps.value, { target: free.value, from: String(free.range[0]), to: String(free.range[1]) }];
}
const change = (i: number, part: Partial<(typeof maps.value)[number]>) =>
  (maps.value = maps.value.map((m, n) => (n === i ? { ...m, ...part } : m)));
const fine = computed(
  () =>
    name.value.trim() &&
    maps.value.every((m) => m.from.trim() && m.to.trim() && Number.isFinite(Number(m.from)) && Number.isFinite(Number(m.to))),
);
function save(): void {
  emit(
    'save',
    name.value.trim(),
    maps.value.map((m) => ({ target: m.target as Target['target'], from: Number(m.from), to: Number(m.to) })),
  );
  open.value = false;
}
</script>

<template>
  <TwDialog v-model:open="open" :label="t('mixer.smart.editTitle', { name: track.name })" :close-label="t('mixer.smart.cancel')">
    <div class="space-y-3 p-5" data-testid="mixer-control-editor">
      <h2 class="text-lg font-semibold">{{ t('mixer.smart.editTitle', { name: track.name }) }}</h2>
      <TwInput v-model="name" :aria-label="t('mixer.smart.name')" data-testid="mixer-control-name" />
      <p class="text-sm opacity-70">{{ t('mixer.smart.mapHint') }}</p>
      <ul class="space-y-2">
        <li v-for="(map, i) in maps" :key="i" class="flex items-center gap-2" data-testid="mixer-control-map">
          <TwSelect
            :model-value="map.target"
            size="sm"
            class="min-w-0 flex-1"
            :options="options"
            :label="t('mixer.smart.target')"
            @update:model-value="change(i, { target: $event })"
          />
          <span class="w-20 shrink-0">
            <TwInput
              :model-value="map.from"
              :aria-label="t('mixer.smart.from')"
              data-testid="mixer-control-from"
              @update:model-value="change(i, { from: $event })"
            />
          </span>
          <span aria-hidden="true">→</span>
          <span class="w-20 shrink-0">
            <TwInput
              :model-value="map.to"
              :aria-label="t('mixer.smart.to')"
              data-testid="mixer-control-to"
              @update:model-value="change(i, { to: $event })"
            />
          </span>
          <TwButton
            size="xs"
            variant="ghost"
            square
            :aria-label="t('mixer.smart.removeTarget')"
            @click="maps = maps.filter((_, n) => n !== i)"
            >✕</TwButton
          >
        </li>
      </ul>
      <TwButton size="sm" variant="outline" data-testid="mixer-control-map-add" @click="add">＋ {{ t('mixer.smart.addTarget') }}</TwButton>
      <div class="flex flex-wrap justify-end gap-2 border-t border-base-300 pt-3">
        <TwButton v-if="control" size="sm" variant="ghost" data-testid="mixer-control-remove" @click="(emit('remove'), (open = false))">{{
          t('mixer.smart.remove')
        }}</TwButton>
        <TwButton size="sm" :disabled="!fine" data-testid="mixer-control-save" @click="save">{{ t('mixer.smart.save') }}</TwButton>
      </div>
    </div>
  </TwDialog>
</template>
