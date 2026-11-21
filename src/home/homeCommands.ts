import type { Router } from 'vue-router';
import type { CommandRegistry } from '@/commands/registry';

export function registerHomeCommands(commands: CommandRegistry, router: Router): void {
  commands.register({ id: 'app.home', title: 'commands.home', category: 'app', run: () => router.push('/') });
}
