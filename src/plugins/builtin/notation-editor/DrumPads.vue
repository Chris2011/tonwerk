<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import { padOf, PADS } from './drums';

/** A drum kit to tap; the drums that sound at the cursor are lit. */
const { pressed, pro } = defineProps<{ pressed: readonly number[]; pro: boolean }>();
const emit = defineEmits<{ hit: [pitch: number] }>();
const { t } = useI18n();
const pads = computed(() => PADS.filter((p) => pro || p.basic));
const lit = computed(() => pressed.map((pitch) => padOf(pitch)?.id));
</script>

<template>
  <div
    class="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9"
    role="group"
    :aria-label="t('notation-editor.drums.label')"
    data-testid="staff-pads"
  >
    <TwButton
      v-for="{ id, pitch } in pads"
      :key="id"
      class="h-16"
      :variant="lit.includes(id) ? 'primary' : 'outline'"
      :aria-pressed="lit.includes(id)"
      :data-testid="`staff-pad-${id}`"
      @click="emit('hit', pitch)"
      >{{ t(`notation-editor.drums.${id}`) }}</TwButton
    >
  </div>
</template>
