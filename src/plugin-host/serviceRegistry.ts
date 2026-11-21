import { AppError } from '@/shared/errors';
import { toDisposable, type Disposable } from '@/shared/events';

/**
 * Open map of the services plugins can use, keyed by id. The plugin API does not list them: whoever offers
 * a service – a core feature or a plugin – adds its own entry by declaration merging, next to its code:
 *
 *   declare module '@/plugin-api' {
 *     interface ServiceMap { theory: Theory }
 *   }
 *
 * New services therefore never change the plugin API.
 */
// oxlint-disable-next-line typescript/no-empty-interface, typescript/no-empty-object-type
export interface ServiceMap {}

export type ServiceId = keyof ServiceMap & string;

const services = new Map<string, unknown>();

/** Offers a service under `id`; disposing withdraws it. One provider per id. */
export function provideService<K extends ServiceId>(id: K, service: ServiceMap[K]): Disposable {
  if (services.has(id)) {
    throw new AppError('service.duplicate', `Service "${id}" is already provided`, { id });
  }
  services.set(id, service);
  return toDisposable(() => services.delete(id));
}

/** The service under `id`; throws `service.missing` when nobody provides it (declare a `dependsOn`). */
export function getService<K extends ServiceId>(id: K): ServiceMap[K] {
  if (!services.has(id)) {
    throw new AppError('service.missing', `Service "${id}" is not available`, { id });
  }
  return services.get(id) as ServiceMap[K];
}
