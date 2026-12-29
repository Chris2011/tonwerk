import { AppError, zip, type Disposable, type InstrumentType, type PluginContext } from '@/plugin-api';
import { shallowRef } from 'vue';
import { createFontInstrument } from './fontInstrument';
import { GM_NAMES } from './gmNames';
import { PresetSound } from './presetSound';
import { readSfz } from './readSfz';
import { readSoundFont, type Preset, type SoundFont } from './readSoundFont';

/** A SoundFont there is to choose from. */
export interface FontFile {
  id: string;
  name: string;
  /** Bytes, to know one that is added twice. */
  size: number;
  /** Which of the free instruments it is. */
  free?: string;
}
/** A sound taken from a font: an instrument of the studio from then on. */
export interface TakenSound extends Pick<Preset, 'name' | 'bank' | 'program'> {
  font: string;
}

/** The font the tab player plays with; it comes with the app (SONiVOX, Apache-2.0). */
export const BUILT_IN = 'tonwerk';
const DRUM_BANK = 128;
/** General MIDI: violin to tremolo strings and the string ensembles are bowed; plucked, they have a program of their own. */
const BOWED = [40, 41, 42, 43, 44, 48, 49];
const PIZZICATO = 45;
export const isDrums = (preset: Pick<Preset, 'bank'>): boolean => preset.bank === DRUM_BANK;
export const instrumentIdOf = (s: Pick<TakenSound, 'font' | 'bank' | 'program'>): string => `soundfonts.${s.font}.${s.bank}.${s.program}`;

/** What goes with an `.sfz` in its folder: texts and sounds, not pictures and manuals. */
const OF_SFZ = /\.(sfz|sfzh|txt|inc|wav|flac|ogg|mp3|aiff?)$/i;

/** Reads a SoundFont, or a ZIP with SFZ instruments. */
async function readFont(file: Blob): Promise<SoundFont> {
  return (await file.slice(0, 2).text()) === 'PK' ? readSfz(file) : readSoundFont(file);
}

/** Fonts on this device, and the sounds of them that were taken as instruments. */
export async function createFonts(ctx: PluginContext) {
  const { storage } = ctx;
  const instruments = ctx.services.get('instruments');
  const files = shallowRef<FontFile[]>(await storage.get<FontFile[]>('fonts', []));
  let taken = await storage.get<TakenSound[]>('taken', []);
  const opened = new Map<string, Promise<SoundFont>>();
  const registered = new Map<string, Disposable>();

  async function dataOf(id: string): Promise<Blob> {
    if (id === BUILT_IN) {
      const response = await fetch(`${import.meta.env.BASE_URL}soundfont/sonivox.sf3`);
      if (!response.ok) {
        throw new AppError('soundfonts.notLoaded', 'The sounds of the app could not be loaded');
      }
      return response.blob();
    }
    const data = await storage.get<Blob | undefined>(`file:${id}`, undefined);
    if (!data) {
      throw new AppError('soundfonts.gone', 'The SoundFont is not on this device');
    }
    return data;
  }

  function open(id: string): Promise<SoundFont> {
    const font = opened.get(id) ?? dataOf(id).then(readFont);
    opened.set(id, font);
    font.catch(() => opened.delete(id));
    return font;
  }

  function typeOf(taking: TakenSound): InstrumentType {
    const sound = new PresetSound(() => open(taking.font), taking);
    const plucked =
      taking.bank === 0 && BOWED.includes(taking.program)
        ? new PresetSound(() => open(taking.font), { bank: 0, program: PIZZICATO })
        : undefined;
    return {
      id: instrumentIdOf(taking),
      name: taking.name,
      drums: isDrums(taking),
      // only for tracks that name it, never picked for an imported file
      programs: [],
      async prepare(audio, pitches) {
        try {
          const wanted = [...pitches];
          await Promise.all([sound, plucked].map((s) => s?.load(audio, wanted)));
        } catch (error) {
          throw error instanceof AppError ? error : new AppError('soundfonts.notLoaded', String(error));
        }
      },
      create: (audio, out) => createFontInstrument(sound, audio, out, plucked),
    };
  }

  function register(sound: TakenSound): void {
    registered.set(instrumentIdOf(sound), instruments.register(typeOf(sound)));
  }
  taken.forEach(register);
  // imported parts nothing else has a sound for – a flute, strings – play on the font of the app
  const programs = new Map<number, InstrumentType>();
  instruments.registerPrograms((program) => {
    const type = programs.get(program) ?? typeOf({ font: BUILT_IN, name: GM_NAMES[program] ?? '', bank: 0, program });
    programs.set(program, type);
    return type;
  });

  /** Keeps a font on this device; `free`: the free instrument it is. Throws `soundfonts.cannotRead`, `.noSamples`, `.alone` or `.full`. */
  async function add(file: File, free?: string): Promise<string> {
    const same = files.value.find((f) => f.size === file.size && f.name === nameOf(file));
    if (same) {
      return same.id;
    }
    if (/\.sfz$/i.test(file.name)) {
      throw new AppError('soundfonts.alone', 'An .sfz file without its samples', { name: file.name });
    }
    let font: SoundFont;
    try {
      font = await readFont(file);
    } catch (error) {
      throw error instanceof AppError ? error : new AppError('soundfonts.cannotRead', String(error), { name: file.name });
    }
    const id = crypto.randomUUID();
    const kept: FontFile = { id, name: nameOf(file), size: file.size, ...(free ? { free } : {}) };
    try {
      await storage.set(`file:${id}`, new Blob([file]));
      await storage.set('fonts', [...files.value, kept]);
    } catch (error) {
      await storage.delete(`file:${id}`).catch(() => {});
      throw new AppError('soundfonts.full', String(error), { name: file.name });
    }
    files.value = [...files.value, kept];
    opened.set(id, Promise.resolve(font));
    return id;
  }

  /** Keeps a folder with `.sfz` files and their samples, as one ZIP. */
  async function addFolder(picked: readonly File[]): Promise<string> {
    const entries = picked
      .filter((f) => OF_SFZ.test(f.name))
      .map((data) => ({ name: data.webkitRelativePath || data.name, data }))
      .sort((a, b) => (a.name < b.name ? -1 : 1));
    const name = entries[0]?.name.split('/')[0] ?? '';
    return add(new File([await zip(entries)], `${name}.zip`));
  }

  return {
    files,
    open,
    typeOf,
    add,
    addFolder,

    /** Takes a sound as an instrument of the studio. Gives back the instrument's id. */
    async take(font: string, at: Pick<Preset, 'bank' | 'program'>): Promise<string> {
      const preset = (await open(font)).presets.find((p) => p.bank === at.bank && p.program === at.program);
      if (!preset) {
        throw new AppError('soundfonts.unknown', 'The SoundFont has no such sound');
      }
      const sound: TakenSound = { font, name: preset.name, bank: preset.bank, program: preset.program };
      const id = instrumentIdOf(sound);
      if (!registered.has(id)) {
        taken = [...taken, sound];
        await storage.set('taken', taken);
        register(sound);
      }
      return id;
    },

    /** Removes a font; tracks that played its sounds play on another instrument then. */
    async remove(id: string): Promise<void> {
      for (const sound of taken.filter((s) => s.font === id)) {
        registered.get(instrumentIdOf(sound))?.dispose();
        registered.delete(instrumentIdOf(sound));
      }
      taken = taken.filter((s) => s.font !== id);
      files.value = files.value.filter((f) => f.id !== id);
      opened.delete(id);
      await storage.set('taken', taken);
      await storage.set('fonts', files.value);
      await storage.delete(`file:${id}`);
    },
  };
}
export type Fonts = Awaited<ReturnType<typeof createFonts>>;

const nameOf = (file: File) => file.name.replace(/\.[^.]+$/, '') || file.name;
