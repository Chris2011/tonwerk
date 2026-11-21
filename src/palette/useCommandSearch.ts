import { tryOnScopeDispose } from '@vueuse/core';
import { computed, shallowRef, type Ref } from 'vue';
import type { CommandRegistry } from '@/commands/registry';
import { formatKeybinding } from '@/commands/keybindings';
import { tr } from '@/shared/i18n/i18n';
import { fuzzyScore } from './fuzzyScore';

export interface CommandHit {
  id: string;
  title: string;
  category: string;
  keys: string;
}

/** Palette entries matching `query`: enabled, listed commands, best match first. */
export function useCommandSearch(commands: CommandRegistry, query: Ref<string>) {
  // Commands live outside Vue; bump a version so the list recomputes when they change.
  const version = shallowRef(0);
  const sub = commands.onDidChange.on(() => version.value++);
  tryOnScopeDispose(() => sub.dispose());

  const hits = computed<CommandHit[]>(() => {
    void version.value;
    return commands
      .list()
      .filter((c) => c.palette !== false && commands.isEnabled(c.id))
      .map((c) => {
        const title = tr(c.title);
        const category = c.category ? tr(`categories.${c.category}`) : '';
        const firstKey = c.keybinding ? [c.keybinding].flat()[0] : undefined;
        return {
          hit: { id: c.id, title, category, keys: firstKey ? formatKeybinding(firstKey) : '' },
          score: fuzzyScore(`${category} ${title} ${c.id}`, query.value),
        };
      })
      .filter((x): x is { hit: CommandHit; score: number } => x.score !== undefined)
      .sort((a, b) => a.score - b.score || a.hit.title.localeCompare(b.hit.title))
      .map((x) => x.hit);
  });

  /** Re-reads `when` conditions (e.g. undo availability) each time the palette opens. */
  const refresh = () => version.value++;

  return { hits, refresh };
}
