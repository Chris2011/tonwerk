<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core';
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSongKey, type PluginContext } from '@/plugin-api';
import { TwButton, TwChoiceCard, TwPageHeader, TwSegmentedControl, TwSelect } from '@/shared/ui';
import { GENERATORS, keyName, scriptOf, usual, type Generator, type GeneratorId, type Values } from './generators';
import { handOver } from './handOver';

/** Generators without code: choose one, set it, hear it with the song, and take another one until it pleases. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const { song } = ctx.services.get('audio');
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
const project = computed(() => ctx.project.get());

async function run(id: string, params?: unknown): Promise<boolean> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
  return result.ok;
}

const chosen = shallowRef<GeneratorId>('chords');
const generator = computed<Generator>(() => GENERATORS[chosen.value]);
const values = shallowRef<Values>({});
/** Chosen here, instead of that of the song. */
const otherKey = shallowRef<string>();
watch(
  chosen,
  (id) => {
    values.value = usual(id);
    // that of the song again: chords made here have set it
    otherKey.value = undefined;
    // as long as the song, if it has a length
    if ('bars' in values.value && project.value.tracks.length) {
      values.value.bars = 'song';
    }
  },
  { immediate: true },
);

const { key: songKey, options: keys } = useSongKey(
  () => project.value,
  () => undefined,
);
const key = computed({ get: () => otherKey.value ?? songKey.value, set: (to) => (otherKey.value = to) });
const hasKey = computed(() => generator.value.body.includes('key'));
/** The chords of the song say which notes fit; the key is asked for where they do not. */
const follows = computed(() => generator.value.body.includes('tw.chords(') && !!project.value.chords?.length);

const shown = computed(() =>
  Object.entries(generator.value.settings)
    .filter(([setting]) => pro.value || generator.value.simple.includes(setting))
    .map(([setting, choices]) => ({
      setting,
      label: t(`scripting.set.${setting}`),
      options: [...(setting === 'bars' && project.value.tracks.length ? ['song'] : []), ...choices].map((choice) => ({
        value: String(choice),
        label:
          choice === 'song'
            ? t('scripting.choice.song')
            : setting === 'bars'
              ? t('scripting.choice.bars', { n: choice })
              : t(`scripting.choice.${setting}.${choice}`),
      })),
    })),
);
function set(setting: string, to: string): void {
  values.value = { ...values.value, [setting]: Number.isNaN(Number(to)) ? to : Number(to) };
}

const script = () => {
  const [tonic, mode] = key.value.split(':');
  return scriptOf(
    chosen.value,
    t(`scripting.ideas.${chosen.value}.track`),
    keyName(Number(tonic), mode as 'major' | 'minor'),
    values.value,
  );
};

const busy = shallowRef(false);
const kept = shallowRef(false);
/** The song as the last idea left it: only then an undo takes back that idea and nothing else. */
const made = shallowRef<string>();
const songNow = () =>
  JSON.stringify([project.value.id, project.value.tracks, project.value.chords, project.value.keyMap, project.value.tempoMap]);
async function takeBack(): Promise<void> {
  const ours = made.value !== undefined && made.value === songNow();
  made.value = undefined;
  if (ours) {
    await run('song.stop');
    await run('edit.undo');
  }
}
async function make(): Promise<void> {
  if (busy.value) {
    return;
  }
  busy.value = true;
  kept.value = false;
  await takeBack();
  if (await run('scripting.run', { code: script() })) {
    made.value = songNow();
  }
  busy.value = false;
}
function keep(): void {
  made.value = undefined;
  kept.value = true;
}
// another kind of idea joins the one before
watch(chosen, () => made.value !== undefined && keep());

const playing = shallowRef(song.playing);
useIntervalFn(() => (playing.value = song.playing), 100);
const hear = () => run(song.playing ? 'song.stop' : 'song.play');

async function show(): Promise<void> {
  handOver(script());
  await ctx.ui.navigate('/scripting');
}
</script>

<template>
  <section class="space-y-6 pb-20" data-testid="ideas">
    <TwPageHeader :title="t('scripting.ideas.title')" :subtitle="t('scripting.ideas.subtitle')" />
    <fieldset :disabled="busy">
      <legend class="mb-3 font-display text-xl font-semibold">{{ t('scripting.ideas.what') }}</legend>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <TwChoiceCard
          v-for="(of, id) in GENERATORS"
          :key="id"
          v-model="chosen"
          name="idea"
          :value="id"
          :title="`${of.icon} ${t(`scripting.ideas.${id}.name`)}`"
          :hint="t(`scripting.ideas.${id}.text`)"
          :data-testid="`idea-${id}`"
        />
      </div>
    </fieldset>
    <div class="flex flex-wrap items-end gap-x-6 gap-y-4">
      <div v-if="hasKey && !follows" class="space-y-1">
        <p class="text-sm opacity-70" aria-hidden="true">{{ t('scripting.set.key') }}</p>
        <TwSelect v-model="key" :options="keys" :label="t('scripting.set.key')" data-testid="idea-key" />
      </div>
      <div v-for="{ setting, label, options } in shown" :key="setting" class="max-w-full space-y-1">
        <p class="text-sm opacity-70" aria-hidden="true">{{ label }}</p>
        <TwSelect
          v-if="options.length > 4"
          :model-value="String(values[setting])"
          :options="options"
          :label="label"
          :data-testid="`idea-set-${setting}`"
          @update:model-value="set(setting, $event)"
        />
        <TwSegmentedControl
          v-else
          :model-value="String(values[setting])"
          :options="options"
          :label="label"
          :test-id-prefix="`idea-${setting}`"
          @update:model-value="set(setting, $event)"
        />
      </div>
    </div>
    <p v-if="follows" class="text-sm opacity-70" data-testid="idea-follows">{{ t('scripting.ideas.chordsHint') }}</p>
    <div class="flex flex-wrap items-center gap-2">
      <TwButton variant="primary" size="lg" :disabled="busy" data-testid="idea-make" @click="make"
        >🎲 {{ busy ? t('scripting.ideas.making') : made === undefined ? t('scripting.ideas.make') : t('scripting.ideas.again') }}</TwButton
      >
      <TwButton v-if="project.tracks.length || playing" variant="outline" data-testid="idea-hear" @click="hear">{{
        playing ? `■ ${t('scripting.stop')}` : `▶ ${t('scripting.hear')}`
      }}</TwButton>
      <template v-if="made !== undefined && !busy">
        <TwButton variant="outline" data-testid="idea-keep" @click="keep">✓ {{ t('scripting.ideas.keep') }}</TwButton>
        <TwButton variant="ghost" data-testid="idea-back" @click="takeBack">{{ t('scripting.ideas.back') }}</TwButton>
      </template>
    </div>
    <p role="status" class="text-sm opacity-70" data-testid="idea-status">
      {{ made !== undefined ? t('scripting.ideas.made') : kept ? t('scripting.ideas.kept') : '' }}
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <TwButton v-if="project.tracks.length" variant="ghost" to="/studio/song">{{ t('scripting.studio') }}</TwButton>
      <TwButton v-if="pro" variant="ghost" data-testid="idea-script" @click="show">{{ t('scripting.ideas.script') }}</TwButton>
      <TwButton v-if="pro" variant="ghost" to="/scripting">{{ t('scripting.ideas.own') }}</TwButton>
    </div>
  </section>
</template>
