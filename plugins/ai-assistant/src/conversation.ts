import { shallowRef, type ShallowRef } from 'vue';
import { AppError, type CommandInfo, type HelpDoc, type Result } from '@/plugin-api';
import { chat, splitThinking, type ChatMessage, type ToolCall } from './chat';
import { newId, type Action, type ChatHistory, type ChatTurn, type Source } from './history';
import type { AiConfig } from './providers';
import {
  CHORDS,
  createTools,
  FIND,
  isChange,
  PATTERN_RULES,
  PATTERNS,
  SIMPLER,
  SONG,
  TUNE,
  tidyPatterns,
  tidySong,
  toolName,
} from './tools';

/** How many earlier messages the model sees – more cost time and memory, fewer make it forget. */
const CONTEXT_TURNS = 12;
/** Rounds of tool use for one question; then the model has to answer in words. */
const MAX_TOOL_ROUNDS = 6;
/** Low: small models keep to the form of a command better. */
const TEMPERATURE = 0.3;
/** Told to the model that sends the same music again. */
const UNCHANGED =
  'Not run: this is exactly what you wrote before, nothing is changed. Rewrite the lines the user asked about, and send all of it again. For the tempo alone use project_setTempo.';
/** A tool result longer than this is cut – a whole project would fill the model's memory. */
const MAX_RESULT = 4000;
/** Help texts given to the model with a question – its sources. */
const SOURCES = 4;

/** What the assistant may do in Tonwerk: its commands (as tools), run as one undo step, and undo that step. */
export interface Actions {
  /** The commands the model may use. */
  list(): CommandInfo[];
  /** Runs the commands in order, all in one undo step; one result each. */
  run(calls: { command: string; arguments: Record<string, unknown> }[]): Promise<Result<unknown>[]>;
  /** A fingerprint of the open project, to tell whether an undo would still undo the assistant's step. */
  fingerprint(): string;
  undo(): Promise<void>;
  /** There is a step to undo: a new song has none. */
  canUndo(): boolean;
  /** What is wrong with a command's arguments, as far as that can be told before it runs. */
  check(call: { command: string; arguments: Record<string, unknown> }): Promise<AppError | undefined>;
  /** Plays music a command would write, to hear it before, or the song (`undefined`) until it has `ended`; stops with `silence`. */
  listen(music: Record<string, unknown> | undefined, ended: () => void): Promise<Result<unknown>>;
  silence(): Promise<void>;
  /** Tonwerk's help (FAQ, glossary, guides, commands) that may answer a question, best first. */
  help(question: string, limit: number): HelpDoc[];
}

/** What the model is told about itself; the language is the app's, so it answers in it. Not shown in the UI. */
function systemPrompt(language: string): string {
  return [
    'You are the music assistant inside Tonwerk, an app to learn and play instruments (guitar, piano, bass, drums,',
    'singing): tuner, metronome, lessons, a song library and a tab player.',
    'Help with music theory, practising, chords, scales, rhythm and songs. Explain simply, step by step, and keep',
    'answers short unless asked for more. Name notes with letters (C, D♯, B♭) and chords as usual (Am, G7, Cmaj7).',
    "Tonwerk's commands are your tools: use one only when the user asks you to change or look up something in Tonwerk.",
    'The user confirms every change before it runs. Afterwards say in one sentence what you did.',
    'Asked for music (a beat, a bass line, chords, a tune), do not describe it: write it at once with live-coding_add, the',
    'user can hear it before they agree. Put all parts asked for into one call. All lines sound at the same time; the bars of a part stand in one line with | between them. For example:',
    '\ntempo: 120\ndrums: (kick hihat) hihat (snare hihat) hihat (kick hihat) (kick hihat) (snare hihat) hihat\nbass: c c g c | a a e a | f f c f | g g d g\npiano: "C" | "Am" | "F" | "G"\n',
    'To change music you wrote ("no hi-hat"), send all of it again with the change and again: true.',
    'Asked for a whole song, write it with session-players_song, each part with chords of its own in the key and style asked for;',
    'verse and chorus come back. To change it, send all of it again with the change. For example parts:',
    '\nIntro (4, keys, soft): Em | D\nVerse (8): G | Bm | C | D\nChorus (8): C | G | D | Em\nVerse\nChorus\nBridge (8, plain): Am | Em | F | D\nChorus\nOutro (4, soft): C | G\n',
    'Given words to sing, or asked for a song with words, write its tune with songwriting_tune: give it only the words, a line each, an empty line',
    'between verse and chorus, each with its name above it such as [Verse]; it finds the notes itself. Words of your own rhyme and have 5 to 9 syllables a line.',
    'A new song with words is two calls in one answer: session-players_song, then songwriting_tune. Asked for another tune for the same words, call songwriting_tune without words.',
    'Asked for chords that fit the tune of the user, call songwriting_chords, with other: true for others than there are.',
    'Asked to make the song simpler or easier to play, call songwriting_simplify; what shall stay goes into keep.',
    'Only faster or slower: project_setTempo. Does no tool fit, look for one with find_tools.',
    "With a question come excerpts from Tonwerk's own help: for questions about Tonwerk, answer from them and say",
    'nothing about features they do not mention; if they do not answer it, say so.',
    `Answer in ${language}.`,
  ].join(' ');
}
/** The help texts for a question, as the model reads them. */
const helpMessage = (docs: readonly HelpDoc[]): ChatMessage => ({
  role: 'system',
  content: ["Tonwerk's help on this question:", ...docs.map((d, i) => `[${i + 1}] ${d.title}: ${d.text}`)].join('\n'),
});
/** "de" → "German": the language's English name, which every model understands. */
const languageName = (locale: string) => new Intl.DisplayNames(['en'], { type: 'language' }).of(locale) ?? 'English';
/** A file in a result (a song, a picture) is no text for the model: only its name, type and size go in. */
function withoutFile(value: unknown): unknown {
  const file = value as { name?: string; type?: string; base64?: string } | null;
  return typeof file?.base64 === 'string' ? { name: file.name, type: file.type, bytes: Math.floor((file.base64.length * 3) / 4) } : value;
}
const failure = (error: AppError) => `Failed – ${error.code}: ${error.message}`;
const toError = (error: unknown) =>
  error instanceof AppError ? error : new AppError('ai-assistant.failed', String(error), { detail: String(error) });

/**
 * A conversation with the configured model: sends a question with the recent messages and streams the answer into the
 * current chat (thoughts apart). The model may use Tonwerk's commands as tools: commands that only read run at once,
 * the others wait for the user's yes ("waiting") and then run as one undo step; their results go back to the model,
 * which answers on. One answer at a time.
 */
export function createConversation(config: ShallowRef<AiConfig>, history: ChatHistory, locale: () => string, actions: Actions) {
  const busy = shallowRef(false);
  let abort: AbortController | undefined;
  const tools = createTools(actions.list);
  /** The action being listened to, by its id. */
  const heard = shallowRef<string>();

  function push(turn: Omit<ChatTurn, 'id' | 'createdAt'>): ChatTurn {
    const session = history.current();
    session.turns.push({ id: newId(), createdAt: Date.now(), ...turn });
    history.touch(session, config.value.model);
    // the reactive copy in the history, so changes to it are seen and saved
    return session.turns.at(-1)!;
  }
  function finish(turn: ChatTurn, status: NonNullable<ChatTurn['status']>, error?: AppError): void {
    turn.status = status;
    // an answer that waited for a yes keeps the time it took to write, not the time the user took
    turn.endedAt ??= Date.now();
    if (error) {
      turn.error = { code: error.code, params: error.params };
    }
    history.touch(history.current(), config.value.model);
  }

  /** The recent messages as the model sees them: answers with the tools they used and each tool's result. */
  function context(): ChatMessage[] {
    const usable = (turn: ChatTurn) =>
      turn.role === 'user' || turn.status === 'done' || (turn.status === 'stopped' && (turn.text || turn.actions?.length));
    return history
      .current()
      .turns.filter(usable)
      .slice(-CONTEXT_TURNS)
      .flatMap((turn): ChatMessage[] => {
        const settled = (turn.actions ?? []).filter((a) => a.state !== 'proposed');
        return [
          {
            role: turn.role,
            content: turn.text,
            toolCalls: settled.map((a) => ({ id: a.id, name: toolName(a.command), arguments: a.arguments })),
          },
          ...settled.map((a): ChatMessage => ({
            role: 'tool',
            content: a.result ?? '',
            toolCall: { id: a.id, name: toolName(a.command) },
          })),
        ];
      });
  }
  /** The arguments of a command when it last ran in this chat and was not taken back. */
  const lastOf = (command: string) =>
    history
      .current()
      .turns.filter((turn) => !turn.undone)
      .flatMap((turn) => turn.actions ?? [])
      .filter((a) => a.command === command && a.state === 'done')
      .at(-1)?.arguments;
  /** What a model sends as arguments, as the command takes it. */
  function tidy(command: string | undefined, given: Record<string, unknown>): Record<string, unknown> {
    if (command === SONG || command === TUNE) {
      return tidySong(given);
    }
    if (command === CHORDS || command === SIMPLER) {
      // models make up ids of tracks they never looked up; without one the command finds the right track
      const { trackId, ...rest } = given;
      const seen = history.current().turns.some((turn) => turn.actions?.some((a) => a.result?.includes(`"${String(trackId)}"`)));
      return seen ? given : rest;
    }
    if (command !== PATTERNS) {
      return given;
    }
    const text = tidyPatterns(given);
    const last = lastOf(PATTERNS);
    // models forget the word for it
    return { ...given, text, ...(last && given.startTick === undefined && isChange(last.text, text) && { again: true }) };
  }
  /** The music in the song now, sent again: small models say they changed it and did not. Its tempo does not count. */
  function isUnchanged(command: string, given: Record<string, unknown>): boolean {
    const last = command === SONG || command === PATTERNS ? lastOf(command) : undefined;
    const musicOf = ({ text, parts, style, key }: Record<string, unknown>) =>
      JSON.stringify([String(text ?? parts).replace(/^tempo:.*\n/m, ''), style, key]);
    return !!last && musicOf(last) === musicOf(given);
  }
  /** Runs the proposed actions of an answer as one undo step and keeps each outcome. */
  async function runActions(turn: ChatTurn): Promise<void> {
    const pending = (turn.actions ?? []).filter((a) => a.state === 'proposed');
    if (!pending.length) {
      return;
    }
    const before = actions.fingerprint();
    const results = await actions.run(pending.map((a) => ({ command: a.command, arguments: a.arguments })));
    pending.forEach((action, index) => {
      const result = results[index]!;
      if (result.ok) {
        action.state = 'done';
        action.result = (JSON.stringify(withoutFile(result.value ?? { ok: true })) ?? '').slice(0, MAX_RESULT);
      } else {
        action.state = 'failed';
        action.error = { code: result.error.code, params: result.error.params };
        action.result = failure(result.error);
      }
    });
    const after = actions.fingerprint();
    if (after !== before && actions.canUndo()) {
      turn.changed = after;
    }
  }

  /** Streams one answer; asks for tools (up to MAX_TOOL_ROUNDS times), runs those that only read and answers on. */
  async function respond(round: number, docs: readonly HelpDoc[] = []): Promise<void> {
    const { specs, commands } = tools.offer();
    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt(languageName(locale())) },
      ...(docs.length ? [helpMessage(docs)] : []),
      ...context(),
    ];
    const sources = docs.map(({ kind, id, title }): Source => ({ kind, id, title }));
    const answer = push({
      role: 'assistant',
      text: '',
      status: 'streaming',
      model: config.value.model,
      ...(sources.length ? { sources } : {}),
    });
    abort = new AbortController();
    let raw = '';
    let thoughts = '';
    let calls: ToolCall[];
    try {
      calls = await chat(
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
        { tools: round < MAX_TOOL_ROUNDS ? specs : undefined, temperature: TEMPERATURE },
      );
    } catch (error) {
      finish(answer, abort.signal.aborted ? 'stopped' : 'error', abort.signal.aborted ? undefined : toError(error));
      return;
    }
    // after a command has run, silence is fine
    if (!calls.length && !answer.text && round === 0) {
      finish(answer, 'error', new AppError('ai-assistant.empty', 'The model gave no answer'));
      return;
    }
    if (!calls.length) {
      finish(answer, 'done');
      return;
    }
    const proposals: Action[] = [];
    for (const { id, name, arguments: given } of calls) {
      const command = commands.get(name);
      const args = tidy(command?.id, given);
      const same = round === 0 && command && isUnchanged(command.id, args);
      const wrong = command && !same && (await actions.check({ command: command.id, arguments: args }));
      if (name === FIND) {
        proposals.push({ id, command: FIND, arguments: args, state: 'done', result: tools.find(String(args.query ?? '')) });
      } else if (!command) {
        proposals.push({ id, command: name, arguments: args, state: 'failed', result: `Failed – there is no tool "${name}".` });
      } else if (same) {
        proposals.push({ id, command: command.id, arguments: args, state: 'failed', result: UNCHANGED });
      } else if (wrong) {
        // the model mends it before the person is asked
        const error = { code: wrong.code, params: wrong.params };
        const hint = command.id === PATTERNS ? PATTERN_RULES : `${Object.values(wrong.params ?? {}).join(', ')}. Send all of it again.`;
        proposals.push({ id, command: command.id, arguments: args, state: 'failed', error, result: `${failure(wrong)}. ${hint}` });
      } else {
        proposals.push({ id, command: command.id, arguments: args, state: 'proposed' });
      }
    }
    if (proposals.some((a) => a.error || a.result === UNCHANGED)) {
      // ask once, for all of it
      const again = 'Not run, since another call of this answer failed: send all of them again.';
      proposals.filter((a) => a.state === 'proposed').forEach((a) => Object.assign(a, { state: 'failed', result: again }));
    }
    answer.actions = proposals;
    if (answer.actions.every((a) => a.state !== 'proposed' || commands.get(toolName(a.command))?.readOnly)) {
      await runActions(answer);
      finish(answer, 'done');
      await respond(round + 1);
      return;
    }
    finish(answer, 'waiting');
  }

  /** Runs `work` as the one answer being written. */
  async function working(work: () => Promise<void>): Promise<void> {
    busy.value = true;
    try {
      await work();
    } finally {
      busy.value = false;
      abort = undefined;
    }
  }
  async function silence(): Promise<void> {
    if (heard.value) {
      heard.value = undefined;
      await actions.silence();
    }
  }
  /** Answers that still wait for a yes: a new question declines them. */
  function declineWaiting(): void {
    void silence();
    for (const turn of history.current().turns.filter((t) => t.status === 'waiting')) {
      turn.actions
        ?.filter((a) => a.state === 'proposed')
        .forEach((a) => Object.assign(a, { state: 'declined', result: 'Declined by the user.' }));
      finish(turn, 'done');
    }
  }

  return {
    busy,
    async send(question: string): Promise<void> {
      const text = question.trim();
      if (busy.value || !text || !config.value.configured) {
        return;
      }
      declineWaiting();
      push({ role: 'user', text });
      await working(() => respond(0, actions.help(text, SOURCES)));
    },
    /** The user's yes: runs the proposed commands (one undo step), then the model answers on. */
    async confirm(turn: ChatTurn): Promise<void> {
      if (busy.value || turn.status !== 'waiting') {
        return;
      }
      await working(async () => {
        await silence();
        await runActions(turn);
        finish(turn, 'done');
        await respond(1);
      });
    },
    heard,
    /** Plays what an action would write, over and over, or the song once it is written; or stops it. */
    async listen(action: Action): Promise<void> {
      if (heard.value === action.id) {
        await silence();
        return;
      }
      heard.value = action.id;
      const result = await actions.listen(action.state === 'proposed' ? action.arguments : undefined, () => {
        if (heard.value === action.id) {
          heard.value = undefined;
        }
      });
      if (!result.ok && heard.value === action.id) {
        heard.value = undefined;
        action.error = { code: result.error.code, params: result.error.params };
      }
    },
    silence,
    /** The user's no: nothing runs, the model hears so with the next question. */
    decline: declineWaiting,
    /** Undoes the step of an answer – while the project is still as that step left it. */
    canUndo: (turn: ChatTurn) => !!turn.changed && !turn.undone && turn.changed === actions.fingerprint(),
    async undo(turn: ChatTurn): Promise<void> {
      if (turn.changed && !turn.undone && turn.changed === actions.fingerprint()) {
        await actions.undo();
        turn.undone = true;
        history.touch(history.current(), config.value.model);
      }
    },
    /** The title (i18n key) of a command, for the list of what the assistant wants to do. */
    commandTitle: (id: string) =>
      (id === FIND ? 'ai-assistant.actions.find' : undefined) ?? actions.list().find((c) => c.id === id)?.title ?? id,
    /** Stops the answer being written; what came so far stays. */
    stop: () => abort?.abort(),
    /** Starts a new chat (not while an answer is written). */
    newChat(): void {
      if (!busy.value) {
        declineWaiting();
        tools.forget();
        history.newSession(config.value.model);
      }
    },
  };
}
export type Conversation = ReturnType<typeof createConversation>;
