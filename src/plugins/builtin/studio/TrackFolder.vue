<script setup lang="ts">
import { shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwInput } from '@/shared/ui';

/** Where a track lies: in a new folder, in one there is, or in none. For a folder itself: its name. */
const { track, folders } = defineProps<{
  track: { readonly id: string; readonly name: string; readonly folder?: string };
  /** Whether the track is a folder itself. */
  isFolder: boolean;
  folders: readonly { readonly id: string; readonly name: string }[];
}>();
const emit = defineEmits<{ add: []; put: [folder: string]; rename: [name: string]; close: [] }>();
const { t } = useI18n();
const name = shallowRef('');
watch(
  () => track.name,
  (now) => (name.value = now),
  { immediate: true },
);
function rename(): void {
  if (name.value.trim()) {
    emit('rename', name.value.trim());
  } else {
    name.value = track.name;
  }
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2 text-sm" data-testid="studio-folder-tools">
    <template v-if="isFolder">
      <span aria-hidden="true">📁</span>
      <TwInput v-model="name" class="max-w-48" :aria-label="t('studio.folder.name')" data-testid="studio-folder-name" @change="rename" />
    </template>
    <template v-else>
      <span class="font-semibold">📁 {{ t('studio.folder.where', { name: track.name }) }}</span>
      <TwButton
        v-for="folder in folders"
        :key="folder.id"
        size="sm"
        :variant="folder.id === track.folder ? 'primary' : 'outline'"
        :aria-pressed="folder.id === track.folder"
        data-testid="studio-folder-put"
        @click="emit('put', folder.id === track.folder ? '' : folder.id)"
        >{{ folder.name }}</TwButton
      >
      <TwButton size="sm" variant="outline" data-testid="studio-folder-add" @click="emit('add')">＋ {{ t('studio.folder.add') }}</TwButton>
      <TwButton v-if="track.folder" size="sm" variant="ghost" data-testid="studio-folder-out" @click="emit('put', '')">{{
        t('studio.folder.out')
      }}</TwButton>
    </template>
    <TwButton size="sm" variant="ghost" data-testid="studio-folder-close" @click="emit('close')">{{ t('studio.folder.close') }}</TwButton>
  </div>
</template>
