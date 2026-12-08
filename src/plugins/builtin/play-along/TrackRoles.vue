<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwBadge, TwSegmentedControl } from '@/shared/ui';

export type Role = 'heard' | 'muted';

/** Every track of the song and what it does in the run: one that is played, or heard / muted in the backing. */
const { tracks, played } = defineProps<{ tracks: readonly { id: string; name: string }[]; played: readonly string[] }>();
const roles = defineModel<Record<string, Role>>({ required: true });
const { t } = useI18n();
const options = computed(() => (['heard', 'muted'] as const).map((role) => ({ value: role, label: t(`play-along.roles.${role}`) })));
const set = (id: string, role: Role) => (roles.value = { ...roles.value, [id]: role });
</script>

<template>
  <ul class="space-y-1" :aria-label="t('play-along.roles.title')" data-testid="play-along-roles">
    <li v-for="track in tracks" :key="track.id" class="flex min-h-10 items-center justify-between gap-2">
      <span class="truncate">{{ track.name }}</span>
      <TwBadge v-if="played.includes(track.id)" tone="primary">{{ t('play-along.roles.played') }}</TwBadge>
      <TwSegmentedControl
        v-else
        :model-value="roles[track.id] ?? 'heard'"
        :options="options"
        :label="t('play-along.roles.of', { track: track.name })"
        :test-id-prefix="`role-${track.id}`"
        @update:model-value="set(track.id, $event)"
      />
    </li>
  </ul>
</template>
