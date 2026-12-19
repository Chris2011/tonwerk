<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCardButton, TwPageHeader } from '@/shared/ui';
import KeepTemplate from './KeepTemplate.vue';
import type { OwnInfo } from './own';
import OwnTemplate from './OwnTemplate.vue';
import { SONGS } from './songs';

/** Songs to begin with, and templates of one's own – made in pro mode. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
const project = computed(() => ctx.project.get());

const own = shallowRef<(OwnInfo & { builtin?: boolean })[]>([]);
const lists = computed(() =>
  (['song', 'track'] as const)
    .map((kind) => ({ kind, templates: own.value.filter((o) => o.kind === kind) }))
    .filter(({ kind, templates }) => templates.length && (kind === 'song' || pro.value)),
);
const busy = shallowRef(false);

async function load(): Promise<void> {
  const result = await ctx.commands.execute<typeof own.value>('templates.list');
  own.value = result.ok ? result.value.filter((o) => !o.builtin) : [];
}
onMounted(load);

/** Runs a command and tells what went wrong; whether it went well. */
async function run(id: string, params: unknown): Promise<boolean> {
  busy.value = true;
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
  await load();
  busy.value = false;
  return result.ok;
}
/** Begins a song or adds a track, and shows it. */
async function use(id: string, params: unknown): Promise<void> {
  if (await run(id, params)) {
    void ctx.ui.navigate('/studio/song');
  }
}
async function keep(id: string, params: unknown): Promise<void> {
  if (await run(id, params)) {
    ctx.ui.toast({ kind: 'success', text: 'templates.kept' });
  }
}
</script>

<template>
  <section class="space-y-8 pb-20" data-testid="templates">
    <div>
      <TwButton variant="ghost" size="sm" to="/studio">← {{ t('templates.back') }}</TwButton>
      <TwPageHeader :title="t('templates.open')" :subtitle="t('templates.subtitle')" />
      <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <li v-for="song in SONGS" :key="song.id">
          <TwCardButton
            class="h-full"
            :icon="song.icon"
            :title="t(`templates.songs.${song.id}.name`)"
            :description="t(`templates.songs.${song.id}.text`)"
            :disabled="busy"
            :data-testid="`template-${song.id}`"
            @click="use('templates.begin', { id: song.id })"
          />
        </li>
      </ul>
    </div>

    <section v-for="{ kind, templates } in lists" :key="kind" class="space-y-3" :data-testid="`templates-own-${kind}`">
      <h2 class="text-lg font-semibold">{{ t(`templates.own.${kind}.title`) }}</h2>
      <ul class="space-y-2">
        <OwnTemplate
          v-for="{ id, name } in templates"
          :key="id"
          :name="name"
          :action="t(`templates.own.${kind}.use`)"
          :pro="pro"
          :busy="busy"
          @use="use(kind === 'song' ? 'templates.begin' : 'templates.addTrack', { id })"
          @rename="run('templates.rename', { id, name: $event })"
          @remove="run('templates.remove', { id })"
        />
      </ul>
    </section>

    <KeepTemplate
      v-if="pro"
      :project="project"
      :busy="busy"
      @song="keep('templates.keepSong', $event)"
      @track="keep('templates.keepTrack', { trackId: $event })"
    />
  </section>
</template>
