<script setup lang="ts">
import { computed, nextTick, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { paramsOf, type EffectType } from '@/plugin-api';
import { TwButton, TwDialog, TwRange, TwSelect } from '@/shared/ui';

/** The effects of a channel, top to bottom: a preset each, on/off, out – and in pro mode every knob. */
const { inserts, effects, pro, name, keys } = defineProps<{
  inserts: readonly {
    readonly id: string;
    readonly effect: string;
    readonly bypass: boolean;
    readonly params: Readonly<Record<string, number>>;
    readonly key?: string;
  }[];
  effects: readonly EffectType[];
  pro: boolean;
  name: string;
  /** Tracks that may drive an effect that listens to one (sidechain). */
  keys: readonly { readonly id: string; readonly name: string }[];
}>();
const emit = defineEmits<{
  add: [effect: string];
  set: [id: string, params: Record<string, number>];
  bypass: [id: string, bypass: boolean];
  remove: [id: string];
  key: [id: string, key: string];
  settings: [id: string, command: string];
}>();
const { t } = useI18n();

const MAX = 8;
const typeOf = (id: string) => effects.find((e) => e.id === id);
const adding = shallowRef('');
const addOptions = computed(() => [{ value: '', label: t('mixer.addEffect') }, ...effects.map((e) => ({ value: e.id, label: t(e.name) }))]);
function add(id: string): void {
  if (id) {
    emit('add', id);
  }
  // after the select showed the choice: set back in the same tick, Vue would see no change and leave it there
  void nextTick(() => (adding.value = ''));
}

/** Which preset the knobs are at – or none, when turned by hand. */
function presetOf(slot: (typeof inserts)[number]): string {
  const type = typeOf(slot.effect);
  const now = type && paramsOf(type, slot.params);
  return type?.presets.find((p) => Object.entries(p.params).every(([k, v]) => now?.[k] === v))?.id ?? '';
}
const keyOptions = computed(() => [{ value: '', label: t('mixer.noKey') }, ...keys.map((k) => ({ value: k.id, label: k.name }))]);
const presetOptions = (type: EffectType) => [
  { value: '', label: t('mixer.ownSettings') },
  ...type.presets.map((p) => ({ value: p.id, label: t(p.name) })),
];
function choose(slotId: string, type: EffectType, presetId: string): void {
  const preset = type.presets.find((p) => p.id === presetId);
  if (preset) {
    emit('set', slotId, { ...preset.params });
  }
}

const open = shallowRef<string>();
const dialogOpen = computed({ get: () => !!open.value, set: (v) => !v && (open.value = undefined) });
const knobs = computed(() => {
  const slot = inserts.find((s) => s.id === open.value);
  const type = slot && typeOf(slot.effect);
  return slot && type ? { slot, type, values: paramsOf(type, slot.params) } : undefined;
});
</script>

<template>
  <div class="w-full space-y-1 border-t border-base-300 pt-2" data-testid="mixer-inserts">
    <div v-for="slot in inserts" :key="slot.id" class="space-y-1" data-testid="mixer-insert">
      <template v-if="typeOf(slot.effect)">
        <div class="flex items-center gap-1 text-xs">
          <span class="min-w-0 flex-1 truncate font-semibold" :class="{ 'line-through opacity-50': slot.bypass }">{{
            t(typeOf(slot.effect)!.name)
          }}</span>
          <TwButton
            v-if="pro && typeOf(slot.effect)!.params.length"
            size="xs"
            variant="ghost"
            square
            :aria-label="t('mixer.knobs', { effect: t(typeOf(slot.effect)!.name) })"
            data-testid="mixer-insert-knobs"
            @click="open = slot.id"
            >⚙</TwButton
          >
          <TwButton
            size="xs"
            variant="ghost"
            square
            :aria-label="t('mixer.removeEffect', { effect: t(typeOf(slot.effect)!.name) })"
            @click="emit('remove', slot.id)"
            >✕</TwButton
          >
        </div>
        <TwButton
          v-if="typeOf(slot.effect)!.settings"
          size="xs"
          block
          variant="outline"
          data-testid="mixer-insert-settings"
          @click="emit('settings', slot.id, typeOf(slot.effect)!.settings!)"
          >{{ t('mixer.settings') }}</TwButton
        >
        <TwSelect
          v-if="typeOf(slot.effect)!.presets.length"
          :model-value="presetOf(slot)"
          size="sm"
          class="w-full"
          :options="presetOptions(typeOf(slot.effect)!)"
          :label="t('mixer.preset', { effect: t(typeOf(slot.effect)!.name) })"
          data-testid="mixer-insert-preset"
          @update:model-value="choose(slot.id, typeOf(slot.effect)!, $event)"
        />
        <label v-if="typeOf(slot.effect)!.key && keys.length" class="block text-xs" data-testid="mixer-insert-key">
          <span class="opacity-70">{{ t(typeOf(slot.effect)!.key!) }}</span>
          <TwSelect
            :model-value="slot.key ?? ''"
            size="sm"
            class="w-full"
            :options="keyOptions"
            :label="t(typeOf(slot.effect)!.key!)"
            @update:model-value="emit('key', slot.id, $event)"
          />
        </label>
        <TwButton
          size="xs"
          block
          :variant="slot.bypass ? 'outline' : 'primary'"
          :aria-pressed="!slot.bypass"
          data-testid="mixer-insert-on"
          @click="emit('bypass', slot.id, !slot.bypass)"
          >{{ t(slot.bypass ? 'mixer.off' : 'mixer.on') }}</TwButton
        >
      </template>
      <p v-else class="text-xs opacity-60">{{ t('mixer.effectGone') }}</p>
    </div>
    <TwSelect
      v-if="effects.length && inserts.length < MAX"
      v-model="adding"
      size="sm"
      class="w-full"
      :options="addOptions"
      :label="t('mixer.addEffectTo', { name })"
      data-testid="mixer-insert-add"
      @update:model-value="add"
    />

    <TwDialog v-model:open="dialogOpen" :label="t('mixer.knobsTitle')" :close-label="t('mixer.close')">
      <div v-if="knobs" class="space-y-4 p-6" data-testid="mixer-knobs">
        <h2 class="font-display text-xl font-semibold">{{ t(knobs.type.name) }} · {{ name }}</h2>
        <label v-for="param in knobs.type.params" :key="param.id" class="block space-y-1">
          <span class="flex justify-between text-sm"
            ><span>{{ t(param.name) }}</span
            ><span class="tabular-nums">{{ knobs.values[param.id] }} {{ param.unit ?? '' }}</span></span
          >
          <TwRange
            :model-value="knobs.values[param.id]!"
            :min="param.min"
            :max="param.max"
            :step="param.step ?? 1"
            :label="t(param.name)"
            @update:model-value="emit('set', knobs.slot.id, { [param.id]: $event })"
          />
        </label>
        <div class="flex justify-end">
          <TwButton @click="open = undefined">{{ t('mixer.close') }}</TwButton>
        </div>
      </div>
    </TwDialog>
  </div>
</template>
