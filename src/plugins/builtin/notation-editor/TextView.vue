<script setup lang="ts">
import { watchDebounced } from '@vueuse/core';
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { type PluginContext, type TextProblem } from '@/plugin-api';
import { TwAlert, TwButton, TwPageHeader, TwCodeField, TwSegmentedControl } from '@/shared/ui';
import EditorBar from './EditorBar.vue';
import { partOf } from './part';
import Sheet from './Sheet.vue';
import { writeText } from './songText';
import { spotOf, type DrawnStaff } from './staffPlace';
import { useSound } from './useSound';

/** A clip as text, with its sheet beside it. What cannot be read is told by its line, and changes nothing. */
const { ctx, clipId } = defineProps<{ ctx: PluginContext; clipId: string }>();
const { t } = useI18n();
const project = computed(() => ctx.project.get());
const part = computed(() => partOf(project.value, clipId));
const tab = computed(() => part.value.song.tracks[0]!.kind === 'tab');

const formats = computed(() =>
  ctx.services
    .get('formats')
    .list()
    .filter((f) => f.read && f.write && f.text && (!tab.value || f.text.tabs)),
);
const options = computed(() => formats.value.map((f) => ({ value: f.id, label: t(f.name) })));
const id = shallowRef<string>();
const format = computed(() => formats.value.find((f) => f.id === id.value) ?? formats.value[0]);

/** What the text is about, to tell a change made elsewhere from one of its own. */
const state = computed(() => {
  const { title, tempoMap, meterMap, keyMap, tracks } = part.value.song;
  const words = tracks[0]!.kind === 'instrument' ? tracks[0]!.lyrics : undefined;
  const { notes, tab: strings, lengthTicks } = part.value.clip;
  return JSON.stringify([title, tempoMap, meterMap, keyMap, notes, strings, lengthTicks, words]);
});

/** The last texts as they were typed: with their comments and line ends, and with mistakes not mended yet. */
interface Typed {
  clip: string;
  format: string;
  text: string;
  of: string;
}
const KEPT = 10;
const typed = () => ctx.storage.get<Typed[]>('texts', []);
async function keep(entry: Typed): Promise<void> {
  const others = (await typed()).filter((e) => e.clip !== entry.clip || e.format !== entry.format);
  await ctx.storage.set('texts', [entry, ...others].slice(0, KEPT));
}

const text = shallowRef('');
const problems = shallowRef<TextProblem[]>([]);
/** Each once: the same mistake twice in a line is one to mend. */
const shown = computed(() => [...new Map(problems.value.map((p) => [JSON.stringify(p), p])).entries()].slice(0, 5));
const broken = computed(() => problems.value.some((p) => p.error));
/** The text the song knows. */
let known = '';
let saving = 0;
async function show(): Promise<void> {
  const [of, by] = [state.value, format.value];
  if (!by) {
    return;
  }
  const mine = (await typed()).find((e) => e.clip === clipId && e.format === by.id && e.of === of);
  const next = mine?.text ?? (await writeText(project.value, clipId, by));
  if (of === state.value && by === format.value) {
    text.value = known = next;
    problems.value = await by.text!.check(next);
  }
}
async function take(): Promise<void> {
  const [now, by] = [text.value, format.value];
  if (now === known || !by) {
    return;
  }
  const found = await by.text!.check(now);
  if (now !== text.value) {
    return;
  }
  problems.value = found;
  known = now;
  if (!broken.value) {
    saving++;
    const result = await ctx.commands.execute('notation-editor.setText', { clipId, format: by.id, text: now });
    saving--;
    if (!result.ok) {
      ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
    }
  }
  own = state.value;
  await keep({ clip: clipId, format: by.id, text: now, of: own });
}
/** The state this text made. */
let own = state.value;
watch(state, (now) => !saving && now !== own && void show());
watchDebounced(text, take, { debounce: 400 });
onBeforeUnmount(() => void take());

async function choose(to: string): Promise<void> {
  await take();
  id.value = to;
  await ctx.storage.set('textFormat', to);
  await show();
}
onMounted(async () => {
  id.value = (await ctx.storage.get<string>('textFormat', '')) || 'tonscript';
  await show();
});

const area = useTemplateRef<InstanceType<typeof TwCodeField>>('area');
const line = shallowRef(1);
function follow(): void {
  const { value, selectionStart } = area.value!.field();
  line.value = value.slice(0, selectionStart).split('\n').length;
}
function goTo(to: number): void {
  area.value!.goTo(to);
  follow();
}
const wrong = computed(() => problems.value.filter((p) => p.error).map((p) => p.line));
/** With what the words mean, in the language of the app. */
const suggest = computed(() => {
  const by = format.value?.text?.suggest;
  return (
    by &&
    ((before: string, all: boolean) => {
      const found = by(before, all);
      return found && { ...found, options: found.options.map((o) => ({ ...o, label: o.label && t(o.label) })) };
    })
  );
});

const { playing, position, play } = useSound(ctx);
const now = computed(() => (position.value === undefined ? undefined : position.value - part.value.origin));
const failed = shallowRef(false);
</script>

<template>
  <div class="space-y-4" data-testid="text-editor">
    <TwPageHeader :title="part.track.name" :subtitle="t('notation-editor.text.subtitle')" />
    <EditorBar
      :ctx="ctx"
      :playing="playing"
      :empty="!part.clip.notes.length"
      :where="t('notation-editor.text.line', { line })"
      @play="play(part.clip.startTick)"
    />
    <TwSegmentedControl
      v-if="options.length > 1"
      :model-value="format!.id"
      :options="options"
      :label="t('notation-editor.text.language')"
      test-id-prefix="text-format"
      @update:model-value="choose"
    />
    <div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <div class="space-y-3">
        <TwCodeField
          ref="area"
          v-model="text"
          :rows="14"
          :paint="format?.text?.paint"
          :suggest="suggest"
          :wrong="wrong"
          :hints-label="t('typing.hints')"
          :aria-label="t('notation-editor.text.label')"
          :aria-invalid="broken"
          data-testid="text-area"
          @keyup="follow"
          @click="follow"
        />
        <div role="status" class="space-y-1" data-testid="text-problems">
          <p v-if="broken" class="text-sm">{{ t('notation-editor.text.broken') }}</p>
          <TwButton
            v-for="[key, problem] in shown"
            :key="key"
            size="sm"
            :variant="problem.error ? 'outline' : 'ghost'"
            class="h-auto w-full justify-start py-2 text-start"
            @click="goTo(problem.line)"
            >{{ problem.error ? '✗' : '⚠' }} {{ t('notation-editor.text.line', { line: problem.line }) }}:
            {{ t(problem.text, problem.params ?? {}) }}</TwButton
          >
        </div>
        <p v-if="format" class="text-sm opacity-70">{{ t(format.text!.help) }}</p>
        <p v-if="suggest" class="hidden text-sm opacity-70 pointer-fine:block">{{ t('typing.keys') }}</p>
      </div>
      <div>
        <TwAlert v-if="failed" tone="error">{{ t('notation-editor.notDrawn') }}</TwAlert>
        <Sheet
          :key="String(tab)"
          :ctx="ctx"
          :song="part.song"
          :profile="tab ? 'Tab' : 'Score'"
          :cursor="() => undefined"
          :sounding="(drawn: DrawnStaff) => (now === undefined ? undefined : spotOf(drawn, now))"
          @failed="failed = true"
        />
      </div>
    </div>
  </div>
</template>
