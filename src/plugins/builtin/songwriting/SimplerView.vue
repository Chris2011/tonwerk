<script setup lang="ts">
import { computed, reactive, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { showNote, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwPageHeader, TwSegmentedControl, TwSelect, TwToggle } from '@/shared/ui';
import { LEVELS, type Level } from './simpler';
import { WHAT, type Simpler, type SimplerAsked } from './simplerCommand';
import { tunesOf } from './tracks';
import { useSong } from './useSong';

/** The open song, easier to play: one button, and in pro mode what of it changes and on which track. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const { pro, project, busy, run, sounds, listen } = useSong(ctx);

const ALL = 'all';
const level = shallowRef<Level>('easier');
const levels = computed(() => LEVELS.map((value) => ({ value, label: t(`songwriting.simpler.levels.${value}`) })));
const what = reactive({ key: true, chords: true, notes: true });
const tunes = computed(() => tunesOf(project.value));
const chosen = shallowRef(ALL);
const tracks = computed(() => [
  { value: ALL, label: t('songwriting.simpler.allTracks') },
  ...tunes.value.map((track) => ({ value: track.id, label: track.name })),
]);
const trackId = computed({
  get: () => (tracks.value.some((track) => track.value === chosen.value) ? chosen.value : ALL),
  set: (id) => (chosen.value = id),
});
const nothing = computed(() => !tunes.value.length && !project.value.chords?.some((c) => c.chord));

const done = shallowRef<Simpler>();
async function simplify(): Promise<void> {
  const asked: SimplerAsked = { level: level.value };
  if (pro.value) {
    asked.keep = WHAT.filter((one) => !what[one]);
    Object.assign(asked, trackId.value !== ALL && what.notes && { trackId: trackId.value });
  }
  done.value = await run<Simpler>('songwriting.simplify', asked);
}
async function undo(): Promise<void> {
  await run('edit.undo');
  done.value = undefined;
}
const said = computed(() => {
  const { changed, moved, key, before, after, recorded } = done.value!;
  return [
    !changed && t('songwriting.simpler.already'),
    moved && t('songwriting.simpler.moved', { key: showNote(key) }),
    after < before && t('songwriting.simpler.fewer', { before, after }),
    changed && t('songwriting.simpler.done'),
    recorded && t('songwriting.simpler.recorded'),
  ].filter(Boolean);
});
</script>

<template>
  <section class="space-y-5 pb-20" data-testid="simpler">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('songwriting.back') }}</TwButton>
    <TwPageHeader :title="t('songwriting.simpler.title', { title: project.title })" :subtitle="t('songwriting.simpler.subtitle')" />
    <TwAlert v-if="nothing" data-testid="simpler-nothing">{{ t('errors.songwriting.nothing') }}</TwAlert>
    <template v-else>
      <div class="flex flex-wrap gap-3">
        <TwButton size="lg" :variant="sounds ? 'default' : 'outline'" :disabled="busy" data-testid="simpler-play" @click="listen">{{
          sounds ? `■ ${t('songwriting.stop')}` : `▶ ${t('songwriting.listen')}`
        }}</TwButton>
      </div>
      <TwCard as="section">
        <form class="space-y-4" @submit.prevent="simplify">
          <TwSegmentedControl v-model="level" :options="levels" :label="t('songwriting.simpler.level')" test-id-prefix="simpler-level" />
          <p class="text-sm opacity-70">{{ t(`songwriting.simpler.hints.${level}`) }}</p>
          <div v-if="pro" class="flex flex-wrap items-center gap-x-6 gap-y-3">
            <TwToggle
              v-for="one in WHAT"
              :key="one"
              v-model="what[one]"
              :label="t(`songwriting.simpler.what.${one}`)"
              :data-testid="`simpler-${one}`"
            />
            <TwSelect
              v-if="what.notes && tunes.length > 1"
              v-model="trackId"
              :options="tracks"
              :label="t('songwriting.simpler.track')"
              data-testid="simpler-track"
            />
          </div>
          <TwButton type="submit" variant="primary" :disabled="busy || (pro && !WHAT.some((one) => what[one]))" data-testid="simpler-make"
            >🪶 {{ t('songwriting.simpler.make') }}</TwButton
          >
        </form>
      </TwCard>
      <TwAlert v-if="done" data-testid="simpler-done">
        <div class="space-y-2">
          <p v-for="line in said" :key="String(line)">{{ line }}</p>
          <TwButton v-if="done.changed" size="sm" :disabled="busy" data-testid="simpler-undo" @click="undo"
            >↶ {{ t('songwriting.undo') }}</TwButton
          >
        </div>
      </TwAlert>
    </template>
  </section>
</template>
