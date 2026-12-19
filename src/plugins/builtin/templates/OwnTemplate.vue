<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard, TwInput } from '@/shared/ui';

/** A template of one's own: use it, delete it – in pro mode also rename it. */
const { name, action, pro, busy } = defineProps<{
  name: string;
  /** What using it does: begin a song, add a track. */
  action: string;
  pro: boolean;
  busy: boolean;
}>();
const emit = defineEmits<{ use: []; rename: [name: string]; remove: [] }>();
const { t } = useI18n();
const rename = (event: Event) => emit('rename', (event.target as HTMLInputElement).value);
</script>

<template>
  <TwCard as="li" data-testid="template-own">
    <div class="flex flex-wrap items-center gap-2">
      <TwInput
        v-if="pro"
        :model-value="name"
        class="max-w-xs"
        :aria-label="t('templates.own.name')"
        data-testid="template-rename"
        @change="rename"
      />
      <span v-else class="font-semibold">{{ name }}</span>
      <div class="ms-auto flex gap-2">
        <TwButton size="sm" variant="primary" :disabled="busy" data-testid="template-use" @click="emit('use')">{{ action }}</TwButton>
        <TwButton
          size="sm"
          variant="ghost"
          :disabled="busy"
          :aria-label="t('templates.own.removeNamed', { name })"
          data-testid="template-remove"
          @click="emit('remove')"
          >{{ t('templates.own.remove') }}</TwButton
        >
      </div>
    </div>
  </TwCard>
</template>
