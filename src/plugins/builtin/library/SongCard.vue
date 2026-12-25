<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwBadge, TwButton, TwCard, TwIconButton } from '@/shared/ui';
import { openersFor, type Song, type SongOpener } from './songLibrary';

/**
 * One song in the list: title, artist, instruments, its tags, dates; a star, a button per opener, one to edit the tags,
 * one to save it in another format, one to edit it in the studio (when that is on) and one to delete. A tap on a tag filters the list by it.
 */
const { song, openers, studio } = defineProps<{ song: Song; openers: readonly SongOpener[]; studio: boolean }>();
const emit = defineEmits<{
  open: [opener: string];
  remove: [];
  favourite: [on: boolean];
  editTags: [];
  tag: [tag: string];
  saveAs: [];
  studio: [];
}>();
const { t, locale } = useI18n();

const offered = computed(() => openersFor(song, openers));
/** The studio plays notes and tabs; what songs added long ago hold is not known. */
const editable = computed(() => studio && (!song.kinds || song.kinds.some((k) => k === 'tab' || k === 'instrument')));
const date = (iso: string) => new Date(iso).toLocaleDateString(locale.value, { dateStyle: 'medium' });
/** The star per state: icon and words, so its size stays. */
const STAR = {
  true: { icon: '★', label: 'library.page.unstar', class: 'text-warning' },
  false: { icon: '☆', label: 'library.page.star', class: 'opacity-50' },
} as const;
const star = computed(() => STAR[`${!!song.favourite}`]);
const when = computed(() =>
  song.openedAt ? t('library.page.openedOn', { date: date(song.openedAt) }) : t('library.page.addedOn', { date: date(song.addedAt) }),
);
</script>

<template>
  <TwCard as="li">
    <div class="flex items-start gap-3">
      <div class="min-w-0 grow">
        <h2 class="font-display truncate text-lg font-semibold">{{ song.title }}</h2>
        <p class="truncate opacity-70">{{ song.artist || song.fileName }}</p>
      </div>
      <TwIconButton
        size="sm"
        :class="star.class"
        :label="t(star.label, { title: song.title })"
        :aria-pressed="!!song.favourite"
        data-testid="song-star"
        @click="emit('favourite', !song.favourite)"
      >
        {{ star.icon }}
      </TwIconButton>
      <TwIconButton size="sm" :label="t('library.page.delete', { title: song.title })" data-testid="song-delete" @click="emit('remove')">
        🗑️
      </TwIconButton>
    </div>
    <div class="flex flex-wrap gap-1">
      <TwBadge v-for="instrument in song.instruments" :key="instrument">{{ t(`library.instruments.${instrument}`) }}</TwBadge>
      <TwButton
        v-for="tag in song.tags"
        :key="tag"
        size="xs"
        variant="outline"
        :title="t('library.page.filterTag', { tag })"
        data-testid="song-tag"
        @click="emit('tag', tag)"
      >
        #{{ tag }}
      </TwButton>
      <TwButton size="xs" variant="ghost" data-testid="song-tags" @click="emit('editTags')">
        {{ t(song.tags?.length ? 'library.page.editTags' : 'library.page.addTags') }}
      </TwButton>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="text-sm opacity-60">{{ when }}</span>
      <div class="flex flex-wrap gap-2">
        <TwButton size="sm" variant="ghost" data-testid="song-save-as" @click="emit('saveAs')">{{ t('library.page.saveAs') }}</TwButton>
        <TwButton
          v-if="editable"
          size="sm"
          variant="ghost"
          :title="t('library.page.studioHint')"
          data-testid="song-studio"
          @click="emit('studio')"
        >
          {{ t('library.page.studio') }}
        </TwButton>
        <TwButton v-for="opener in offered" :key="opener.id" size="sm" variant="primary" @click="emit('open', opener.id)">
          {{ t(opener.title) }}
        </TwButton>
      </div>
    </div>
  </TwCard>
</template>
