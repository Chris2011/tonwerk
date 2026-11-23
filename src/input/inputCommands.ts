import type { CommandRegistry } from '@/commands/registry';
import type { InputService } from './startInput';

/** Measures the speaker → microphone latency (settings page, onboarding). */
export function registerInputCommands(commands: CommandRegistry, input: InputService): void {
  commands.register({ id: 'input.measureLatency', title: 'commands.measureLatency', category: 'app', run: () => input.latency.measure() });
}
