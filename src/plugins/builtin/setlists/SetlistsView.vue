<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwDialog, TwInput, TwPageHeader } from '@/shared/ui';
import type { Setlist, Setlists } from './setlists';

/** All setlists: make a new one, open one to fill it, play it, delete it. */
const { ctx, setlists } = defineProps<{ ctx: PluginContext; setlists: Setlists }>();
const { t } = useI18n();

const name = shallowRef('');
async function create(): Promise<void> {
  const result = await ctx.commands.execute<string>('setlists.create', { name: name.value });
  if (result.ok) {
    name.value = '';
    void ctx.ui.navigate(`/setlists/${result.value}`);
  } else {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
const play = (list: Setlist) => void ctx.commands.execute('setlists.play', { id: list.id });

const doomed = shallowRef<Setlist>();
const confirmOpen = computed({ get: () => !!doomed.value, set: (open) => !open && (doomed.value = undefined) });
async function remove(): Promise<void> {
  const list = doomed.value!;
  doomed.value = undefined;
  await ctx.commands.execute('setlists.remove', { id: list.id });
  ctx.ui.toast({ kind: 'success', text: 'setlists.page.removed', params: { name: list.name } });
}
</script>

<template>
  <section data-testid="setlists">
    <TwPageHeader :title="t('setlists.page.title')" :subtitle="t('setlists.page.subtitle')" />
    <form class="mb-8 flex max-w-md gap-2" @submit.prevent="create">
      <TwInput
        v-model="name"
        :placeholder="t('setlists.page.newName')"
        :aria-label="t('setlists.page.newName')"
        data-testid="setlist-name"
      />
      <TwButton type="submit" variant="primary" :disabled="!name.trim()" data-testid="setlist-create">{{
        t('setlists.page.create')
      }}</TwButton>
    </form>
    <ul class="grid gap-3 sm:grid-cols-2" data-testid="setlist-list">
      <TwCard v-for="list in setlists.lists.value" :key="list.id" as="li">
        <TwButton variant="bare" class="text-start" :to="`/setlists/${list.id}`" data-testid="setlist-open">
          <span class="font-display block text-xl font-semibold">{{ list.name }}</span>
          <span class="text-sm opacity-70">{{ t('setlists.page.count', { count: list.songs.length }, list.songs.length) }}</span>
        </TwButton>
        <div class="flex gap-2">
          <TwButton size="sm" variant="primary" :disabled="!list.songs.length" data-testid="setlist-play" @click="play(list)">
            ▶ {{ t('setlists.page.play') }}
          </TwButton>
          <TwButton size="sm" variant="ghost" class="ms-auto" data-testid="setlist-delete" @click="doomed = list">
            {{ t('setlists.page.delete') }}
          </TwButton>
        </div>
      </TwCard>
    </ul>
    <p v-if="!setlists.lists.value.length" class="opacity-70">{{ t('setlists.page.empty') }}</p>

    <TwDialog v-model:open="confirmOpen" :label="t('setlists.page.deleteTitle')" :close-label="t('setlists.page.cancel')">
      <div class="space-y-4 p-6">
        <h2 class="font-display text-xl font-semibold">{{ t('setlists.page.deleteTitle') }}</h2>
        <p>{{ t('setlists.page.deleteText', { name: doomed?.name ?? '' }) }}</p>
        <div class="flex justify-end gap-2">
          <TwButton @click="doomed = undefined">{{ t('setlists.page.cancel') }}</TwButton>
          <TwButton variant="error" data-testid="setlist-delete-confirm" @click="remove">{{ t('setlists.page.delete') }}</TwButton>
        </div>
      </div>
    </TwDialog>
  </section>
</template>
