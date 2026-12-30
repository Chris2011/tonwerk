import { startFormats } from '@/formats/startFormats';
import type { ServiceMap } from '@/plugin-api';
import { builtinPlugins } from '@/plugins';
import { theory } from '@/theory/startTheory';

/** Every song format there is, registered by the plugins themselves; `pluginOf` says which one by which. */
export async function songFormats() {
  const formats = startFormats();
  const pluginOf = new Map<string, string>();
  const services: Partial<ServiceMap> = { theory };
  const plugins = builtinPlugins.filter(
    // the two left out read sound, not songs of notes
    ({ manifest: { id } }) => id === 'alphatab' || (id.startsWith('format-') && !['format-ffmpeg', 'format-audacity'].includes(id)),
  );
  for (const plugin of plugins) {
    await plugin.activate({
      i18n: { registerMessages: () => {} },
      glossary: { registerTerm: () => {} },
      help: { registerFaq: () => {} },
      services: {
        get: (id: keyof ServiceMap) =>
          id === 'formats'
            ? {
                ...formats,
                register: (format: Parameters<typeof formats.register>[0]) => {
                  pluginOf.set(format.id, plugin.manifest.id);
                  return formats.register(format);
                },
              }
            : services[id],
        provide: (id: keyof ServiceMap, impl: never) => Object.assign(services, { [id]: impl }),
      },
    } as never);
  }
  return { formats, pluginOf };
}
