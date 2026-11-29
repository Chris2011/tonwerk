import type { Router } from 'vue-router';
import type { CommandRegistry } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import { toast } from '@/toast/toasts';
import { isDarkTheme, type ThemeChoice, type UiMode, type useSettings } from './settingsStore';

const MODES: UiMode[] = ['simple', 'pro'];
const THEME_CHOICES: ThemeChoice[] = ['system', 'light', 'dark'];

/**
 * Settings commands: open the page, mode and theme. The UI calls these instead of changing the
 * store directly, so the palette, shortcuts and (later) REST/MCP can do the same.
 */
export function registerSettingsCommands(commands: CommandRegistry, router: Router, settings: ReturnType<typeof useSettings>): void {
  const setMode = (mode: UiMode) => {
    if (!MODES.includes(mode)) {
      throw new AppError('app.invalidMode', 'Unknown mode', { mode: String(mode) });
    }
    settings.mode = mode;
  };

  commands.register({
    id: 'app.settings',
    title: 'commands.settings',
    category: 'app',
    keybinding: 'Mod+,',
    run: () => router.push('/settings'),
  });
  commands.register({
    id: 'app.setMode',
    title: 'commands.setMode',
    palette: false,
    description: 'Switches between simple and pro mode.',
    params: { type: 'object', properties: { mode: { type: 'string', enum: MODES } }, required: ['mode'] },
    run: (p: { mode: UiMode }) => setMode(p?.mode),
  });
  commands.register({
    id: 'app.toggleMode',
    title: 'commands.toggleMode',
    category: 'app',
    run: () => {
      setMode(settings.mode === 'simple' ? 'pro' : 'simple');
      toast({ kind: 'info', text: settings.mode === 'pro' ? 'mode.nowPro' : 'mode.nowSimple' });
    },
  });
  commands.register({
    id: 'app.setTheme',
    title: 'commands.setTheme',
    palette: false,
    description: 'Sets the appearance: follow the system, light or dark.',
    params: { type: 'object', properties: { theme: { type: 'string', enum: THEME_CHOICES } }, required: ['theme'] },
    run: (p: { theme: ThemeChoice }) => {
      if (!THEME_CHOICES.includes(p?.theme)) {
        throw new AppError('app.invalidTheme', 'Unknown theme', { theme: String(p?.theme) });
      }
      settings.theme = p.theme;
    },
  });
  commands.register({
    id: 'app.toggleTheme',
    title: 'commands.toggleTheme',
    category: 'app',
    run: () => {
      settings.theme = isDarkTheme() ? 'light' : 'dark';
    },
  });
}
