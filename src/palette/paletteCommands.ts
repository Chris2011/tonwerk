import type { Ref } from 'vue';
import type { CommandRegistry } from '@/commands/registry';

/** Opens and closes the command palette. */
export function registerPaletteCommands(commands: CommandRegistry, paletteOpen: Ref<boolean>): void {
  commands.register({
    id: 'app.palette',
    title: 'commands.palette',
    category: 'app',
    keybinding: ['Mod+Shift+P', 'Mod+K'],
    palette: false,
    run: () => {
      paletteOpen.value = !paletteOpen.value;
    },
  });
}
