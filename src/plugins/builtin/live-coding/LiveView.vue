<script setup lang="ts">
import { useRafFn, watchDebounced } from '@vueuse/core';
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwPageHeader, TwSegmentedControl, TwSelect, TwTextarea, TwToggle } from '@/shared/ui';
import { EXAMPLES, type ExampleId } from './examples';
import type { createLive } from './live';
import PatternHelp from './PatternHelp.vue';
import PatternPicture from './PatternPicture.vue';
import { readProgram, type Program } from './program';

/** The patterns as text, their picture beside it. While they play, a change is heard as soon as it can be read. */
const { ctx, live } = defineProps<{ ctx: PluginContext; live: ReturnType<typeof createLive> }>();
const { t } = useI18n();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
const project = computed(() => ctx.project.get());

async function run<R>(id: string, params?: unknown): Promise<R | undefined> {
  const result = await ctx.commands.execute<R>(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
    throw result.error;
  }
  return result.value;
}

const text = shallowRef('');
const program = computed(() => readProgram(text.value));
const problems = computed(() => program.value.problems.slice(0, 5));
const ready = computed(() => !program.value.problems.length && program.value.lines.length > 0);
/** What can be heard: the text, or as it was before the mistake in it. */
const heard = shallowRef<Program>();

onMounted(async () => {
  const kept = await ctx.storage.get<string>('text', EXAMPLES.beat);
  // typed already while it loaded
  text.value ||= kept;
  heard.value = program.value;
});
watchDebounced(
  text,
  async (now) => {
    await ctx.storage.set('text', now);
    if (now !== text.value || !ready.value) {
      return;
    }
    heard.value = program.value;
    if (live.playing.value) {
      await run('live-coding.play', { text: now, withSong: withSong.value }).catch(() => undefined);
    }
  },
  { debounce: 300 },
);
const toggle = () =>
  run(live.playing.value ? 'live-coding.stop' : 'live-coding.play', { text: text.value, withSong: withSong.value }).catch(() => undefined);

/** Together with the open song. */
const withSong = shallowRef(false);
async function join(on: boolean): Promise<void> {
  withSong.value = on;
  // what was heard with a song belongs into it
  where.value = on ? 'open' : 'new';
  if (live.playing.value && ready.value) {
    await run('live-coding.play', { text: text.value, withSong: on }).catch(() => undefined);
  }
}

const position = shallowRef<ReturnType<typeof live.position>>();
useRafFn(() => (position.value = live.position()));
const bar = computed(() => position.value?.bar ?? 0);

/** The text before an example took its place. */
const before = shallowRef<string>();
const isExample = (of: string) => Object.values<string>(EXAMPLES).includes(of);
function show(id: ExampleId): void {
  if (text.value.trim() && !isExample(text.value)) {
    before.value = text.value;
  }
  text.value = EXAMPLES[id];
}
function back(): void {
  text.value = before.value!;
  before.value = undefined;
}

const area = useTemplateRef<InstanceType<typeof TwTextarea>>('area');
function goTo(line: number): void {
  const field = area.value!.$el as HTMLTextAreaElement;
  const lines = text.value.split('\n');
  const start = lines.slice(0, line - 1).reduce((sum, l) => sum + l.length + 1, 0);
  field.focus();
  field.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0));
}

const where = shallowRef('new');
const places = computed(() => [
  { value: 'new', label: t('live-coding.newSong') },
  { value: 'open', label: project.value.title },
]);
/** `song`: to its end. */
const chosen = shallowRef('');
const bars = computed({
  get: () => chosen.value || (where.value === 'open' ? 'song' : '4'),
  set: (to) => (chosen.value = to),
});
watch(where, () => (chosen.value = ''));
const lengths = computed(() => [
  ...(where.value === 'open' ? [{ value: 'song', label: t('live-coding.allOfIt') }] : []),
  ...['1', '2', '4', '8', '16', '32'].map((value) => ({ value, label: t('live-coding.bars', Number(value)) })),
]);
const busy = shallowRef(false);
async function add(): Promise<void> {
  busy.value = true;
  try {
    if (where.value === 'new' || !project.value.tracks.length) {
      await run('project.new', { title: t('live-coding.songTitle') });
    }
    await run('live-coding.add', { text: text.value, ...(bars.value !== 'song' && { bars: Number(bars.value) }) });
    await ctx.ui.navigate('/studio/song');
  } catch {
    // told already
  } finally {
    busy.value = false;
  }
}
onBeforeUnmount(() => {
  void ctx.commands.execute('live-coding.stop');
  void ctx.storage.set('text', text.value);
});
</script>

<template>
  <section class="space-y-6 pb-20" data-testid="live-coding">
    <TwPageHeader :title="t('live-coding.open')" :subtitle="t('live-coding.subtitle')" />
    <div class="flex flex-wrap items-center gap-2">
      <TwButton variant="primary" size="lg" :disabled="!live.playing.value && !ready" data-testid="live-play" @click="toggle">{{
        live.playing.value ? `■ ${t('live-coding.stop')}` : `▶ ${t('live-coding.play')}`
      }}</TwButton>
      <span v-if="position !== undefined" class="px-2 text-sm tabular-nums opacity-70" data-testid="live-bar">{{
        t('live-coding.bar', { bar: bar + 1 })
      }}</span>
      <TwToggle
        v-if="project.tracks.length"
        :model-value="withSong"
        :label="t('live-coding.withSong', { title: project.title })"
        data-testid="live-with-song"
        @update:model-value="join"
      />
    </div>
    <p v-if="withSong" class="text-sm opacity-70" data-testid="live-song-tempo">{{ t('live-coding.songTempo') }}</p>
    <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <div class="space-y-3">
        <TwTextarea
          ref="area"
          v-model="text"
          :rows="9"
          class="font-mono text-sm"
          wrap="off"
          spellcheck="false"
          autocapitalize="off"
          autocomplete="off"
          :aria-label="t('live-coding.label')"
          :aria-invalid="problems.length > 0"
          data-testid="live-text"
        />
        <div role="status" class="space-y-1" data-testid="live-problems">
          <p v-if="problems.length && live.playing.value" class="text-sm">{{ t('live-coding.goesOn') }}</p>
          <TwButton
            v-for="problem in problems"
            :key="problem.line"
            size="sm"
            variant="outline"
            class="h-auto w-full justify-start py-2 text-start"
            @click="goTo(problem.line)"
            >✗ {{ t('live-coding.line', { line: problem.line }) }}: {{ t(problem.text, problem.params ?? {}) }}</TwButton
          >
        </div>
      </div>
      <PatternPicture v-if="heard" class="lg:row-span-2" :lines="heard.lines" :bar="bar" :at="position?.at" />
      <PatternHelp :all="pro" />
    </div>
    <div class="space-y-3">
      <h2 class="font-display text-xl font-semibold">{{ t('live-coding.examples.title') }}</h2>
      <div class="flex flex-wrap gap-2">
        <TwButton
          v-for="(example, id) in EXAMPLES"
          :key="id"
          variant="outline"
          :aria-pressed="text === example"
          :data-testid="`live-example-${id}`"
          @click="show(id)"
          >{{ t(`live-coding.examples.${id}`) }}</TwButton
        >
        <TwButton v-if="before !== undefined" variant="ghost" data-testid="live-back" @click="back">{{ t('live-coding.back') }}</TwButton>
      </div>
    </div>
    <div class="space-y-3">
      <h2 class="font-display text-xl font-semibold">{{ t('live-coding.toSong') }}</h2>
      <p class="text-sm opacity-70">{{ t('live-coding.toSongText') }}</p>
      <div class="flex flex-wrap items-center gap-2">
        <TwSegmentedControl
          v-if="project.tracks.length"
          v-model="where"
          :options="places"
          :label="t('live-coding.where')"
          test-id-prefix="live-where"
        />
        <TwSelect v-if="pro" v-model="bars" :options="lengths" :label="t('live-coding.length')" data-testid="live-bars" />
        <TwButton :disabled="busy || !ready" data-testid="live-add" @click="add">{{ t('live-coding.add') }}</TwButton>
      </div>
    </div>
  </section>
</template>
