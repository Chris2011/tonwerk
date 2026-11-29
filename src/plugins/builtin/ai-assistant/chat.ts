import { AppError } from '@/plugin-api';
import { aiFetch, check, headersOf, ndjsonFetch, ollamaRoot, toAiError } from './http';
import type { AiConfig } from './providers';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** A piece of the answer: what it says, or what a thinking model thinks before (shown folded). */
export interface Delta {
  text?: string;
  thinking?: string;
}

export interface ChatOptions {
  /** Ollama's context window in tokens – its default (2048) forgets a longer conversation. */
  contextSize?: number;
  temperature?: number;
}

/** Calls `onLine` for every line of a streamed answer, without the server-sent event prefix. */
async function readLines(body: ReadableStream<Uint8Array>, onLine: (line: string) => void): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    buffer += done ? '' : decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = done ? '' : (lines.pop() ?? '');
    lines
      .map((line) => line.trim().replace(/^data: ?/, ''))
      .filter(Boolean)
      .forEach(onLine);
    if (done) {
      return;
    }
  }
}

/** Ollama's own chat API: the only one that sets the context window; thinking models send their thoughts apart. */
async function chatOllama(
  config: AiConfig,
  messages: ChatMessage[],
  onDelta: (delta: Delta) => void,
  signal: AbortSignal,
  options: ChatOptions,
) {
  const response = await check(
    await ndjsonFetch(`${ollamaRoot(config)}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        model: config.model,
        stream: true,
        messages,
        options: { num_ctx: options.contextSize ?? 8192, ...(options.temperature == null ? {} : { temperature: options.temperature }) },
      }),
    }),
  );
  await readLines(response.body!, (line) => {
    const data = JSON.parse(line) as { error?: string; message?: { content?: string; thinking?: string } };
    if (data.error) {
      throw new AppError('ai-assistant.failed', data.error, { detail: data.error });
    }
    if (data.message?.content || data.message?.thinking) {
      onDelta({ text: data.message.content || undefined, thinking: data.message.thinking || undefined });
    }
  });
}

/** The OpenAI-compatible chat API (LM Studio, LiteLLM, own servers): server-sent events. */
async function chatOpenAi(
  config: AiConfig,
  messages: ChatMessage[],
  onDelta: (delta: Delta) => void,
  signal: AbortSignal,
  options: ChatOptions,
) {
  const response = await check(
    await aiFetch(`${config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: headersOf(config),
      signal,
      body: JSON.stringify({ model: config.model, stream: true, temperature: options.temperature ?? 0.5, messages }),
    }),
  );
  await readLines(response.body!, (line) => {
    if (line === '[DONE]') {
      return;
    }
    let delta: { content?: string; reasoning_content?: string } | undefined;
    try {
      delta = (JSON.parse(line) as { choices?: { delta?: typeof delta }[] }).choices?.[0]?.delta;
    } catch {
      return; // a comment or keep-alive line
    }
    if (delta?.content || delta?.reasoning_content) {
      onDelta({ text: delta.content || undefined, thinking: delta.reasoning_content || undefined });
    }
  });
}

/** Streams an answer of the configured model; failures come as AppErrors, a stop as an AbortError. */
export async function chat(
  config: AiConfig,
  messages: ChatMessage[],
  onDelta: (delta: Delta) => void,
  signal: AbortSignal,
  options: ChatOptions = {},
) {
  try {
    await (config.provider === 'ollama' ? chatOllama : chatOpenAi)(config, messages, onDelta, signal, options);
  } catch (error) {
    throw signal.aborted ? error : toAiError(error);
  }
}

/**
 * Thinking models that put their thoughts into the text (`<think>…</think>` before the answer): splits them off. While
 * the answer streams, text after an opening tag without a closing one is still thought.
 */
export function splitThinking(raw: string): { thinking: string; text: string } {
  const start = raw.indexOf('<think>');
  const end = raw.indexOf('</think>');
  if (end >= 0) {
    return { thinking: raw.slice(start >= 0 && start < end ? start + 7 : 0, end).trim(), text: raw.slice(end + 8).trimStart() };
  }
  if (start >= 0 && !raw.slice(0, start).trim()) {
    return { thinking: raw.slice(start + 7).trim(), text: '' };
  }
  return { thinking: '', text: raw };
}
