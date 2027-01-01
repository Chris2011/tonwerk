<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef } from 'vue';
import type { CodeHint, CodeHints, CodePiece, CodeTone } from './codeText';
import TwTextarea from './TwTextarea.vue';

/**
 * A text field for a small language: a plain TwTextarea, with its text in colours behind it and what may come next in a
 * list below the caret. Give it an accessible name; other attributes go to the <textarea>. Suggestions come while typing
 * and with Ctrl+Space; Tab takes the first, arrows and Enter another, Escape closes the list.
 */
defineOptions({ inheritAttrs: false });
const model = defineModel<string>({ required: true });
const {
  rows = 9,
  paint = (line: string): CodePiece[] => [{ text: line }],
  suggest,
  wrong = [],
  hintsLabel,
} = defineProps<{
  rows?: number;
  /** The colours of a line. */
  paint?: (line: string) => CodePiece[];
  /** What may follow the text of a line up to the caret; `all`: asked for, so also where nothing is typed yet. */
  suggest?: (before: string, all: boolean) => CodeHints | undefined;
  /** Lines with a mistake, from 1. */
  wrong?: readonly number[];
  /** Name of the list of suggestions. */
  hintsLabel: string;
}>();

const TONES: Record<CodeTone, string> = {
  name: 'text-secondary',
  value: 'text-primary',
  quote: 'text-success',
  sign: 'opacity-70',
  remark: 'opacity-70',
};
const id = useId();
const lines = computed(() => model.value.split('\n').map((line) => paint(line)));

const area = useTemplateRef<InstanceType<typeof TwTextarea>>('area');
const field = () => area.value!.$el as HTMLTextAreaElement;
const scrolled = shallowRef({ x: 0, y: 0 });
const follow = () => (scrolled.value = { x: field().scrollLeft, y: field().scrollTop });

const hints = shallowRef<CodeHints & { row: number; column: number }>();
const active = shallowRef(-1);
const close = () => (hints.value = undefined);
function open(all: boolean): void {
  const { value, selectionStart, selectionEnd } = field();
  const before = value.slice(0, selectionStart).split('\n');
  const line = before.at(-1)!;
  const found = selectionStart === selectionEnd ? suggest?.(line, all) : undefined;
  hints.value = found && { ...found, row: before.length, column: line.length - found.typed.length };
  active.value = -1;
}
function take({ text }: CodeHint): void {
  const element = field();
  const to = element.selectionStart;
  element.focus();
  element.setSelectionRange(to - hints.value!.typed.length, to);
  close();
  // as if typed, so that the browser's own undo knows it; not every browser does
  if (!document.execCommand?.('insertText', false, text)) {
    element.setRangeText(text, element.selectionStart, to, 'end');
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

const optionId = (i: number) => `${id}-${i}`;
async function move(by: number): Promise<void> {
  const count = hints.value!.options.length;
  active.value = active.value < 0 && by < 0 ? count - 1 : (active.value + by + count) % count;
  await nextTick();
  document.getElementById(optionId(active.value))?.scrollIntoView?.({ block: 'nearest' });
}
function key(event: KeyboardEvent): void {
  if (event.isComposing) {
    return;
  }
  if (event.key === ' ' && event.ctrlKey) {
    open(true);
  } else if (!hints.value) {
    return;
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    void move(event.key === 'ArrowDown' ? 1 : -1);
  } else if ((event.key === 'Tab' && !event.shiftKey) || (event.key === 'Enter' && active.value >= 0)) {
    take(hints.value.options[Math.max(0, active.value)]!);
  } else if (event.key === 'Escape') {
    close();
  } else {
    if (event.key.length > 1 && event.key !== 'Backspace') {
      close();
    }
    return;
  }
  event.preventDefault();
}

defineExpose({
  field,
  /** Marks a line, from 1. */
  goTo(line: number): void {
    const all = model.value.split('\n');
    const start = all.slice(0, line - 1).reduce((sum, l) => sum + l.length + 1, 0);
    field().focus();
    field().setSelectionRange(start, start + (all[line - 1]?.length ?? 0));
  },
});
</script>

<template>
  <div class="relative font-mono text-sm">
    <!-- the same box as the field, so that both texts lie on each other; what is still offered something is no mistake yet -->
    <div class="textarea absolute inset-0 h-full w-full overflow-hidden font-mono text-sm forced-colors:hidden" aria-hidden="true">
      <div class="whitespace-pre" :style="{ transform: `translate(${-scrolled.x}px, ${-scrolled.y}px)` }">
        <div
          v-for="(pieces, i) in lines"
          :key="i"
          class="h-lh"
          :class="{ 'underline decoration-error decoration-wavy': wrong.includes(i + 1) && hints?.row !== i + 1 }"
        >
          <span v-for="(piece, j) in pieces" :key="j" :class="piece.tone && TONES[piece.tone]">{{ piece.text }}</span>
        </div>
      </div>
    </div>
    <TwTextarea
      v-bind="$attrs"
      ref="area"
      v-model="model"
      :rows="rows"
      class="relative block bg-transparent font-mono text-sm text-transparent caret-base-content selection:bg-primary/30 selection:text-transparent forced-colors:text-[CanvasText]"
      wrap="off"
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      autocorrect="off"
      :aria-autocomplete="suggest ? 'list' : undefined"
      :aria-controls="hints ? id : undefined"
      :aria-activedescendant="hints && active >= 0 ? optionId(active) : undefined"
      @scroll="follow"
      @input="open(false)"
      @keydown="key"
      @pointerdown="close"
      @blur="close"
    />
    <ul
      v-if="hints"
      :id="id"
      role="listbox"
      :aria-label="hintsLabel"
      class="absolute z-20 max-h-56 w-80 max-w-full overflow-y-auto rounded-box border border-base-content/30 bg-base-200 p-1 shadow-lg"
      :style="{
        left: `max(0px, min(calc(0.75rem + ${hints.column}ch - ${scrolled.x}px), 100% - 20rem))`,
        top: `calc(0.75rem + ${hints.row}lh - ${scrolled.y}px)`,
      }"
      data-testid="code-hints"
    >
      <li
        v-for="(hint, i) in hints.options"
        :id="optionId(i)"
        :key="hint.text"
        role="option"
        :aria-selected="i === active"
        class="flex cursor-pointer items-baseline gap-3 rounded-lg px-2 py-1 pointer-coarse:py-2.5"
        :class="i === active ? 'bg-primary text-primary-content' : 'hover:bg-base-300'"
        @pointerdown.prevent
        @click="take(hint)"
      >
        <span class="shrink-0 whitespace-pre">{{ hint.text.trimEnd() }}</span>
        <span v-if="hint.label" class="truncate font-sans text-xs opacity-80">{{ hint.label }}</span>
      </li>
    </ul>
  </div>
</template>
