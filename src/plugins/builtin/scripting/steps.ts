import { AppError, type PluginContext } from '@/plugin-api';
import type { Step } from './sandbox';

const MOST_STEPS = 5000;

/** `{ $step: n }` anywhere in it becomes what step n returned. */
function filled(value: unknown, results: readonly unknown[]): unknown {
  if (Array.isArray(value)) {
    return value.map((v) => filled(v, results));
  }
  if (value && typeof value === 'object') {
    const step = (value as { $step?: unknown }).$step;
    return typeof step === 'number'
      ? results[step]
      : Object.fromEntries(Object.entries(value).map(([key, v]) => [key, filled(v, results)]));
  }
  return value;
}

/**
 * Takes the steps of a script, one after the other. Only commands that change the song: what one undo takes back, and
 * nothing a script from elsewhere could do harm with (delete songs, load plugins, call itself).
 */
export async function takeSteps(ctx: Pick<PluginContext, 'commands' | 'i18n'>, steps: readonly Step[]): Promise<void> {
  if (steps.length > MOST_STEPS) {
    throw new AppError('scripting.tooMuch', `More than ${MOST_STEPS} steps`);
  }
  const allowed = new Set(ctx.commands.list().flatMap((c) => (c.undoable && c.remote ? [c.id] : [])));
  const results: unknown[] = [];
  for (const { command, params, line } of steps) {
    const result = allowed.has(command)
      ? await ctx.commands.execute(command, filled(params, results))
      : {
          ok: false as const,
          error: new AppError('scripting.notAllowed', `A script cannot run "${command}"`, { command: String(command) }),
        };
    if (!result.ok) {
      const { code, params: about } = result.error;
      const why = ctx.i18n.t(`errors.${code}`, about ?? {});
      throw new AppError(line ? 'scripting.failed' : 'scripting.broken', `Line ${line}: ${result.error.message}`, { why, line });
    }
    results.push(result.value);
  }
}
