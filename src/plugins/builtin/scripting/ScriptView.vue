<script setup lang="ts">
import { useRafFn, watchDebounced } from '@vueuse/core';
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCodeField, TwPageHeader } from '@/shared/ui';
import { EXAMPLES } from './examples';
import { taken } from './handOver';
import ScriptHelp from './ScriptHelp.vue';
import { paintScript, suggestScript } from './typing';

/** A script as text; it runs on the open song, and what it says or fails at stands below. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const { song } = ctx.services.get('audio');
const project = computed(() => ctx.project.get());

const code = shallowRef('');
onMounted(async () => {
  before.value = (await ctx.storage.get<string>('before', '')) || undefined;
  const kept = await ctx.storage.get<string>('code', EXAMPLES.beat);
  // typed already while it loaded
  code.value ||= kept;
  const given = taken();
  if (given) {
    put(given);
  }
});
watchDebounced(code, (now) => ctx.storage.set('code', now), { debounce: 300 });
onBeforeUnmount(() => void ctx.storage.set('code', code.value));

interface Outcome {
  output: string[];
  steps?: number;
  problem?: { text: string; line?: number };
}
const outcome = shallowRef<Outcome>();
const busy = shallowRef(false);
/** The script as it ran: once it is changed, the line of the mistake may be another. */
const ran = shallowRef('');
async function start(): Promise<void> {
  if (busy.value) {
    return;
  }
  busy.value = true;
  outcome.value = undefined;
  ran.value = code.value;
  const result = await ctx.commands.execute<{ output: string[]; steps: number }>('scripting.run', { code: code.value });
  if (result.ok) {
    outcome.value = result.value;
  } else {
    const { code: what, params = {} } = result.error;
    outcome.value = {
      output: (params.output as string[] | undefined) ?? [],
      problem: { text: t(`errors.${what}`, params), line: params.line as number | undefined },
    };
  }
  busy.value = false;
}
async function undo(): Promise<void> {
  await ctx.commands.execute('edit.undo');
  outcome.value = undefined;
}

const playing = shallowRef(song.playing);
useRafFn(() => (playing.value = song.playing));
const hear = () => ctx.commands.execute(song.playing ? 'song.stop' : 'song.play');

/** The text before an example took its place. */
const before = shallowRef<string>();
watch(before, (now) => ctx.storage.set('before', now ?? ''));
/** A script made by the app: it can be had again, so it is not kept. */
let made: string | undefined;
function put(script: string): void {
  if (code.value.trim() && code.value !== made && !Object.values<string>(EXAMPLES).includes(code.value)) {
    before.value = code.value;
  }
  made = script;
  code.value = script;
  outcome.value = undefined;
}
function back(): void {
  code.value = before.value!;
  before.value = undefined;
}

const area = useTemplateRef<InstanceType<typeof TwCodeField>>('area');
const suggest = (from: string) => {
  const found = suggestScript(from);
  return found && { ...found, options: found.options.map((o) => ({ ...o, label: o.label && t(o.label) })) };
};
</script>

<template>
  <section class="space-y-6 pb-20" data-testid="scripting">
    <TwPageHeader :title="t('scripting.open')" :subtitle="t('scripting.subtitle')" />
    <div class="flex flex-wrap items-center gap-2">
      <TwButton variant="primary" size="lg" :disabled="busy || !code.trim()" data-testid="script-run" @click="start">{{
        busy ? t('scripting.running') : t('scripting.run')
      }}</TwButton>
      <TwButton v-if="project.tracks.length || playing" variant="outline" data-testid="script-hear" @click="hear">{{
        playing ? `■ ${t('scripting.stop')}` : `▶ ${t('scripting.hear')}`
      }}</TwButton>
      <TwButton variant="ghost" to="/scripting/ideas">{{ t('scripting.ideas.title') }}</TwButton>
      <TwButton variant="ghost" to="/studio/song">{{ t('scripting.studio') }}</TwButton>
      <span class="text-sm opacity-70">{{ t('scripting.song', { title: project.title }) }}</span>
    </div>
    <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <div class="space-y-3">
        <TwCodeField
          ref="area"
          v-model="code"
          :rows="16"
          :paint="paintScript"
          :suggest="suggest"
          :wrong="outcome?.problem?.line && code === ran ? [outcome.problem.line] : []"
          :hints-label="t('typing.hints')"
          :aria-label="t('scripting.label')"
          :aria-invalid="!!outcome?.problem"
          data-testid="script-code"
          @keydown.ctrl.enter.prevent="start"
          @keydown.meta.enter.prevent="start"
        />
        <div role="status" class="space-y-2" data-testid="script-outcome">
          <template v-if="outcome">
            <TwButton
              v-if="outcome.problem?.line"
              size="sm"
              variant="outline"
              class="h-auto w-full justify-start py-2 text-start"
              @click="area?.goTo(outcome.problem.line)"
              >✗ {{ outcome.problem.text }}</TwButton
            >
            <p v-else-if="outcome.problem" class="text-sm">✗ {{ outcome.problem.text }}</p>
            <p v-if="outcome.problem" class="text-sm opacity-70">{{ t('scripting.unchanged') }}</p>
            <div v-else class="flex flex-wrap items-center gap-2 text-sm">
              <span>✓ {{ outcome.steps ? t('scripting.done') : t('scripting.nothing') }}</span>
              <TwButton v-if="outcome.steps" size="sm" variant="ghost" data-testid="script-undo" @click="undo">{{
                t('scripting.undo')
              }}</TwButton>
            </div>
            <pre
              v-if="outcome.output.length"
              class="max-h-60 overflow-auto rounded-box border border-base-300 bg-base-100 p-3 text-sm whitespace-pre-wrap"
              data-testid="script-output"
              >{{ outcome.output.join('\n') }}</pre>
          </template>
        </div>
      </div>
      <ScriptHelp />
    </div>
    <div class="space-y-3">
      <h2 class="font-display text-xl font-semibold">{{ t('scripting.examples.title') }}</h2>
      <div class="flex flex-wrap gap-2">
        <TwButton
          v-for="(example, id) in EXAMPLES"
          :key="id"
          variant="outline"
          :aria-pressed="code === example"
          :data-testid="`script-example-${id}`"
          @click="put(EXAMPLES[id])"
          >{{ t(`scripting.examples.${id}`) }}</TwButton
        >
        <TwButton v-if="before !== undefined" variant="ghost" data-testid="script-back" @click="back">{{ t('scripting.back') }}</TwButton>
      </div>
    </div>
  </section>
</template>
