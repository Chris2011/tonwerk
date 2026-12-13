<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwInput, TwSelect } from '@/shared/ui';
import { PART_NAMES } from './sections';
import type { Studio } from './studio';

/** Above the tracks: add a part of the song, and what can be done with the chosen one. */
const { studio, part } = defineProps<{ studio: Studio; part?: { id: string; name: string } }>();
const emit = defineEmits<{ add: [name: string]; loop: []; copy: []; remove: []; rename: [name: string]; unname: [] }>();
const { t } = useI18n();

const kind = shallowRef<(typeof PART_NAMES)[number]>('verse');
const kinds = computed(() => PART_NAMES.map((value) => ({ value, label: t(`studio.parts.names.${value}`) })));
const fromLoop = computed(() => studio.pro.value && !!studio.loop.value);
const busy = computed(() => studio.state.value !== 'idle');

// the name being typed, sent when the field is left
const name = shallowRef('');
watch(
  () => part?.name,
  (value) => (name.value = value ?? ''),
  { immediate: true },
);
const rename = () => name.value.trim() && name.value.trim() !== part?.name && emit('rename', name.value.trim());
</script>

<template>
  <div class="flex flex-wrap items-center gap-2 text-sm" data-testid="studio-part-tools">
    <TwSelect v-model="kind" size="sm" :options="kinds" :label="t('studio.parts.kind')" data-testid="studio-part-kind" />
    <TwButton
      size="sm"
      variant="outline"
      :disabled="busy"
      data-testid="studio-part-add"
      @click="emit('add', t(`studio.parts.names.${kind}`))"
    >
      + {{ t(fromLoop ? 'studio.parts.addLoop' : 'studio.parts.add') }}
    </TwButton>
    <template v-if="part">
      <TwInput
        v-if="studio.pro.value"
        v-model="name"
        class="max-w-40"
        :aria-label="t('studio.parts.name')"
        data-testid="studio-part-name"
        @change="rename"
      />
      <span v-else class="font-semibold">{{ part.name }}</span>
      <TwButton size="sm" variant="outline" data-testid="studio-part-loop" @click="emit('loop')">🔁 {{ t('studio.parts.loop') }}</TwButton>
      <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-part-copy" @click="emit('copy')">{{
        t('studio.parts.copy')
      }}</TwButton>
      <TwButton
        size="sm"
        variant="outline"
        :disabled="busy"
        :title="t('studio.parts.removeHint')"
        data-testid="studio-part-remove"
        @click="emit('remove')"
        >{{ t('studio.parts.remove') }}</TwButton
      >
      <TwButton v-if="studio.pro.value" size="sm" variant="ghost" data-testid="studio-part-unname" @click="emit('unname')">{{
        t('studio.parts.unname')
      }}</TwButton>
    </template>
  </div>
</template>
