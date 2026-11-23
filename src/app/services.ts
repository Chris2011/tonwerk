import type { App, Ref } from 'vue';
import type { Router } from 'vue-router';
import type { History } from '@/commands/history';
import type { CommandRegistry } from '@/commands/registry';
import type { PluginContext } from '@/plugin-host/context';
import type { PluginHost } from '@/plugin-host/host';
import type { Project } from '@/project/types';
import type { Result } from '@/shared/errors';
import type { TonwerkDb } from '@/shared/storage/db';
import type { TourRunner } from '@/tours/tours';

/**
 * The running app's services. Kept apart from `startApp` so features can use them without importing
 * the bootstrap (which imports the features).
 */
export interface Services {
  app: App;
  router: Router;
  commands: CommandRegistry;
  history: History<Project>;
  plugins: PluginHost<PluginContext>;
  db: TonwerkDb;
  /** Command palette visibility. */
  paletteOpen: Ref<boolean>;
  /** Help dialog visibility. */
  helpOpen: Ref<boolean>;
  /** The running coach-mark tour. */
  tours: TourRunner;
  /** Runs a command from the UI and shows a toast when it fails. */
  run<R = unknown>(id: string, params?: unknown): Promise<Result<R>>;
}

let services: Services | undefined;

export function setServices(value: Services): void {
  services = value;
}

export function useServices(): Services {
  if (!services) {
    throw new Error('Tonwerk services are not started yet');
  }
  return services;
}
