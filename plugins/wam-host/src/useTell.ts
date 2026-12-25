import type { PluginContext } from '@/plugin-api';

/** Shows an error as a message, in the words of its code. */
export function useTell(ctx: PluginContext) {
  return (error: unknown): void => {
    const { code = 'wam-host.notLoaded', params } = error as { code?: string; params?: Record<string, unknown> };
    ctx.ui.toast({ kind: 'error', text: `errors.${code}`, params });
  };
}
