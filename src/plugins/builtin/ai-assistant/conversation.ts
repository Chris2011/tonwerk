import { shallowRef, type ShallowRef } from 'vue';
import { AppError } from '@/plugin-api';
import { chat, splitThinking, type ChatMessage } from './chat';
import { newId, type ChatHistory, type ChatTurn } from './history';
import type { AiConfig } from './providers';

/** How many earlier messages the model sees – more cost time and memory, fewer make it forget. */
const CONTEXT_TURNS = 12;

/** What the model is told about itself; the language is the app's, so it answers in it. Not shown in the UI. */
function systemPrompt(language: string): string {
  return [
    'You are the music assistant inside Tonwerk, an app to learn and play instruments (guitar, piano, bass, drums,',
    'singing): tuner, metronome, lessons, a song library and a tab player.',
    'Help with music theory, practising, chords, scales, rhythm and songs. Explain simply, step by step, and keep',
    'answers short unless asked for more. Name notes with letters (C, D♯, B♭) and chords as usual (Am, G7, Cmaj7).',
    `Answer in ${language}.`,
  ].join(' ');
}
/** "de" → "German": the language's English name, which every model understands. */
const languageName = (locale: string) => new Intl.DisplayNames(['en'], { type: 'language' }).of(locale) ?? 'English';

/**
 * A conversation with the configured model: sends a question with the recent messages, streams the answer into the
 * current chat of the history (thoughts apart), and stops on request. One answer at a time.
 */
export function createConversation(config: ShallowRef<AiConfig>, history: ChatHistory, locale: () => string) {
  const busy = shallowRef(false);
  let abort: AbortController | undefined;

  function push(turn: Omit<ChatTurn, 'id' | 'createdAt'>): ChatTurn {
    const session = history.current();
    session.turns.push({ id: newId(), createdAt: Date.now(), ...turn });
    history.touch(session, config.value.model);
    // the reactive copy in the history, so changes to it are seen and saved
    return session.turns.at(-1)!;
  }
  function finish(turn: ChatTurn, status: NonNullable<ChatTurn['status']>, error?: AppError): void {
    turn.status = status;
    turn.endedAt = Date.now();
    if (error) {
      turn.error = { code: error.code, params: error.params };
    }
    history.touch(history.current(), config.value.model);
  }
  /** The recent messages as the model sees them; unfinished and failed answers are left out. */
  const context = (): ChatMessage[] =>
    history
      .current()
      .turns.filter((turn) => turn.role === 'user' || turn.status === 'done' || (turn.status === 'stopped' && turn.text))
      .slice(-CONTEXT_TURNS)
      .map((turn) => ({ role: turn.role, content: turn.text }));

  async function send(question: string): Promise<void> {
    const text = question.trim();
    if (busy.value || !text || !config.value.configured) {
      return;
    }
    busy.value = true;
    abort = new AbortController();
    push({ role: 'user', text });
    const messages: ChatMessage[] = [{ role: 'system', content: systemPrompt(languageName(locale())) }, ...context()];
    const answer = push({ role: 'assistant', text: '', status: 'streaming', model: config.value.model });
    let raw = '';
    let thoughts = '';
    try {
      await chat(
        { ...config.value },
        messages,
        (delta) => {
          raw += delta.text ?? '';
          thoughts += delta.thinking ?? '';
          const parts = splitThinking(raw);
          answer.text = parts.text;
          answer.thinking = (thoughts + parts.thinking).trim() || undefined;
        },
        abort.signal,
      );
      finish(answer, 'done');
    } catch (error) {
      if (abort.signal.aborted) {
        finish(answer, 'stopped');
      } else {
        finish(
          answer,
          'error',
          error instanceof AppError ? error : new AppError('ai-assistant.failed', String(error), { detail: String(error) }),
        );
      }
    } finally {
      busy.value = false;
      abort = undefined;
    }
  }

  return {
    busy,
    send,
    /** Stops the answer being written; what came so far stays. */
    stop: () => abort?.abort(),
    /** Starts a new chat (not while an answer is written). */
    newChat(): void {
      if (!busy.value) {
        history.newSession(config.value.model);
      }
    },
  };
}
export type Conversation = ReturnType<typeof createConversation>;
