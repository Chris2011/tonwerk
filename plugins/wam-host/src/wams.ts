import initializeWamHost from '@webaudiomodules/sdk/src/initializeWamHost.js';
import type { WamParameterInfo, WebAudioModule } from '@webaudiomodules/api';
import { shallowRef } from 'vue';
import { AppError, type Disposable, type EffectParam, type PluginContext } from '@/plugin-api';
import { valuesOf, wamEffect, wamInstrument } from './hostedWam';

/** A module kept on this device: everything the studio needs to know of it without running it. */
export interface KeptWam {
  /** `wam-host.<its identifier>`: the same on every device, so a song finds it again. */
  id: string;
  url: string;
  name: string;
  vendor: string;
  instrument: boolean;
  params: EffectParam[];
}

/** What a module exports. */
interface WamClass {
  isWebAudioModuleConstructor?: boolean;
  createInstance(groupId: string, ctx: BaseAudioContext): Promise<WebAudioModule>;
}

export interface Outside {
  /** Runs the code at an address – of others, with everything the page may do. */
  load(url: string): Promise<{ default?: unknown }>;
  /** Makes a context ready for modules; the id of their group in it. */
  host(ctx: BaseAudioContext): Promise<string>;
}

const browser: Outside = {
  load: (url) => import(/* @vite-ignore */ url) as Promise<{ default?: unknown }>,
  host: async (ctx) => (await initializeWamHost(ctx))[0],
};

/** The address of a module: https, or this computer. Throws `wam-host.address`. */
export function addressOf(given: string): string {
  let url: URL | undefined;
  try {
    url = new URL(given.trim());
  } catch {
    // told below
  }
  if (!url || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) {
    throw new AppError('wam-host.address', 'Not an https address', { address: given });
  }
  if (url.pathname.endsWith('/')) {
    url.pathname += 'index.js';
  }
  return url.href;
}

/** Beyond this a range is none: modules made with Faust give their switches the whole range of a number. */
const ENDLESS = 1e9;
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** A knob of a module as one of ours; it starts where the module itself starts. */
function knobOf(info: WamParameterInfo, value = info.defaultValue): EffectParam {
  const endless = !(Math.abs(info.minValue ?? 0) < ENDLESS && Math.abs(info.maxValue ?? 1) < ENDLESS);
  const stepped = endless || info.type !== 'float';
  const min = endless ? 0 : round(info.minValue ?? 0);
  const max = endless ? 1 : info.type === 'choice' && info.choices?.length ? info.choices.length - 1 : round(info.maxValue ?? 1);
  return {
    id: info.id,
    // Faust names a knob by its path, the module first: “/BigMuff/Drive”
    name: (info.label || info.id).replace(/^\/[^/]+\/(?=.)/, '').replaceAll('_', ' '),
    min,
    max,
    step: stepped ? 1 : info.discreteStep || round((max - min) / 100),
    default: Math.min(max, Math.max(min, round(value))),
    // a line names its knob after a colon
    automatable: !info.id.includes(':'),
  };
}

/** The modules of this device, as effects and instruments of the studio. Nothing of others runs until one is used. */
export async function createWams(ctx: PluginContext, outside: Outside = browser) {
  const effects = ctx.services.get('effects');
  const instruments = ctx.services.get('instruments');
  const kept = shallowRef(await ctx.storage.get<KeptWam[]>('wams', []));
  const registered = new Map<string, Disposable>();
  const groups = new WeakMap<BaseAudioContext, Promise<string>>();

  async function make(url: string, audio: BaseAudioContext): Promise<WebAudioModule> {
    const wam = (await outside.load(url)).default as WamClass | undefined;
    if (!wam?.isWebAudioModuleConstructor) {
      throw new AppError('wam-host.notWam', 'No Web Audio Module at this address');
    }
    let group = groups.get(audio);
    if (!group) {
      group = outside.host(audio);
      groups.set(audio, group);
      group.catch(() => groups.delete(audio));
    }
    return wam.createInstance(await group, audio);
  }

  function register({ id, url, name, instrument, params }: KeptWam): void {
    const making = (audio: BaseAudioContext, state?: string) => ({ ctx: audio, name, make: () => make(url, audio), state });
    const settings = 'wam-host.settings';
    registered.get(id)?.dispose();
    registered.set(
      id,
      instrument
        ? // only for tracks that name it, never picked for an imported file
          instruments.register({
            id,
            name,
            settings,
            programs: [],
            create: (audio, out, _, state) => wamInstrument(making(audio, state), out),
          })
        : effects.register({
            id,
            name,
            settings,
            params,
            presets: [],
            create: (audio, values, state) => wamEffect(making(audio, state), values),
          }),
    );
  }
  kept.value.forEach(register);

  async function keep(all: KeptWam[]): Promise<void> {
    kept.value = all;
    await ctx.storage.set('wams', all);
  }

  return {
    kept,
    /** Runs a module once to learn what it is, and keeps it for the studio. Gives back its id. */
    async add(address: string): Promise<string> {
      const url = addressOf(address);
      const same = kept.value.find((w) => w.url === url);
      if (same) {
        return same.id;
      }
      let wam: WebAudioModule;
      let found: KeptWam;
      try {
        wam = await make(url, ctx.services.get('audio').engine.context);
        const { descriptor, audioNode } = wam;
        const now = await valuesOf(wam);
        const instrument = !!descriptor.isInstrument;
        if (!descriptor.hasAudioOutput || (!instrument && !descriptor.hasAudioInput)) {
          throw new AppError('wam-host.unfit', 'Neither an instrument nor an effect', { name: descriptor.name });
        }
        found = {
          id: `wam-host.${(descriptor.identifier || url).replace(/[^\w.-]+/g, '-')}`,
          url,
          name: descriptor.name,
          vendor: descriptor.vendor ?? '',
          instrument,
          params: Object.values(await audioNode.getParameterInfo()).map((info) => knobOf(info, now[info.id])),
        };
        audioNode.destroy();
      } catch (error) {
        throw error instanceof AppError ? error : new AppError('wam-host.notLoaded', String(error), { name: url });
      }
      await keep([...kept.value.filter((w) => w.id !== found.id), found]);
      register(found);
      return found.id;
    },
    async remove(id: string): Promise<void> {
      await keep(kept.value.filter((w) => w.id !== id));
      registered.get(id)?.dispose();
      registered.delete(id);
    },
  };
}
export type Wams = Awaited<ReturnType<typeof createWams>>;
