<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwBadge, TwButton } from '@/shared/ui';
import type { Conversation } from '../conversation';
import type { Action, ChatTurn } from '../history';
import { CHORDS, PATTERNS, SIMPLER, SONG, TUNE } from '../tools';

/**
 * The commands an answer asked to run: each with its title and arguments, music as its text. While the answer waits,
 * "Listen" for music, "Run" and "Decline"; afterwards how each went, and "Undo" while the project is as the assistant's step left it.
 */
const { turn, conversation } = defineProps<{ turn: ChatTurn; conversation: Conversation }>();
const { t } = useI18n();

const waiting = computed(() => turn.status === 'waiting');
const TONES = { proposed: 'primary', done: 'success', failed: 'error', declined: 'neutral' } as const;
const STATES = { proposed: '', done: 'done', failed: 'failed', declined: 'declined' } as const;
/** The argument that is music as text: patterns, or the parts of a song with their chords, the words for a tune. */
const MUSIC: Record<string, string> = { [PATTERNS]: 'text', [SONG]: 'parts', [TUNE]: 'words' };
function musicOf({ command, arguments: given }: Action): string | undefined {
  const text = given[MUSIC[command] ?? ''];
  return typeof text === 'string' ? text : undefined;
}
/** What becomes of the music that is there. */
const hintOf = ({ command, state, arguments: { again } }: Action) =>
  state !== 'proposed' ? '' : command === SONG ? t('ai-assistant.actions.newSong') : again ? t('ai-assistant.actions.again') : '';
/** Patterns can be heard before; what else is written into the song once it is there, as long as it can be undone. */
const canListen = (action: Action) =>
  action.command === PATTERNS
    ? action.state === 'proposed'
    : [SONG, TUNE, CHORDS, SIMPLER].includes(action.command) && action.state === 'done' && conversation.canUndo(turn);
const args = (action: Action) =>
  Object.entries(action.arguments)
    .filter(([key]) => key !== 'again' && (key !== MUSIC[action.command] || !musicOf(action)))
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join(', ');
const LISTEN = { true: 'ai-assistant.actions.silence', false: 'ai-assistant.actions.listen' } as const;
// away from the chat nothing would stop it
onBeforeUnmount(() => void conversation.silence());
</script>

<template>
  <div class="mt-2 space-y-2 rounded-box bg-base-200 p-2 text-sm" data-testid="ai-actions">
    <p v-if="waiting" class="font-medium">{{ t('ai-assistant.actions.proposed') }}</p>
    <ul class="space-y-1">
      <li v-for="action in turn.actions" :key="action.id" class="flex flex-wrap items-center gap-2" data-testid="ai-action">
        <span class="font-medium">{{ t(conversation.commandTitle(action.command)) }}</span>
        <code v-if="args(action)" class="text-xs opacity-80">{{ args(action) }}</code>
        <TwBadge v-if="STATES[action.state]" :tone="TONES[action.state]">{{ t(`ai-assistant.actions.${STATES[action.state]}`) }}</TwBadge>
        <span v-if="action.error" class="w-full text-xs text-error">{{ t(`errors.${action.error.code}`, action.error.params) }}</span>
        <pre
          v-if="musicOf(action)"
          class="w-full overflow-x-auto rounded-box bg-base-100 p-2 text-xs"
        ><code>{{ musicOf(action) }}</code></pre>
        <p v-if="hintOf(action)" class="w-full text-xs opacity-70">{{ hintOf(action) }}</p>
        <TwButton
          v-if="canListen(action)"
          size="sm"
          variant="outline"
          :aria-pressed="conversation.heard.value === action.id"
          data-testid="ai-listen"
          @click="conversation.listen(action)"
          >{{ t(LISTEN[`${conversation.heard.value === action.id}`]) }}</TwButton
        >
      </li>
    </ul>
    <div v-if="waiting" class="flex gap-2">
      <TwButton size="sm" variant="primary" :disabled="conversation.busy.value" data-testid="ai-run" @click="conversation.confirm(turn)">
        {{ t('ai-assistant.actions.run') }}
      </TwButton>
      <TwButton size="sm" data-testid="ai-decline" @click="conversation.decline()">{{ t('ai-assistant.actions.decline') }}</TwButton>
    </div>
    <div v-else-if="conversation.canUndo(turn)" class="flex gap-2">
      <TwButton size="sm" to="/studio/song" data-testid="ai-studio">{{ t('ai-assistant.actions.studio') }}</TwButton>
      <TwButton size="sm" data-testid="ai-undo" @click="conversation.undo(turn)">{{ t('ai-assistant.actions.undo') }}</TwButton>
    </div>
    <p v-else-if="turn.undone" class="text-xs opacity-70">{{ t('ai-assistant.actions.undone') }}</p>
  </div>
</template>
