import { provideService } from '@/plugin-host/serviceRegistry';
import { createProject, createTrack } from '@/project/schema';
import type { Disposable } from '@/shared/events';
import { acceptedExtensions, formatFor, formats, readSong, registerFormat, writeSong, type SongFile, type SongFormat } from './formats';

/** File formats for plugins: `ctx.services.get('formats')`. A plugin's formats go away when it is switched off. */
export interface FormatsService {
  register(format: SongFormat): Disposable;
  /** Every registered format (reactive). */
  list(): readonly SongFormat[];
  formatFor(name: string, type?: string, data?: ArrayBuffer): SongFormat | undefined;
  /** For a file picker's `accept`: ".gp,.gp5,.mid …". */
  accept(): string;
  /** Opens a song file; throws `format.unknown`, `format.broken` or an `AppError` of the format. */
  read(file: SongFile | File): Promise<Project>;
  /** Writes a song with the format of this id; throws `format.unknown` or `format.notWritten`. */
  write(project: Project, formatId: string): Promise<{ data: Blob; extension: string }>;
  /** Building blocks for readers, so a format plugin needs no app code: an empty song and a new track. */
  newProject: typeof createProject;
  newTrack: typeof createTrack;
}

type Project = Awaited<ReturnType<typeof readSong>>;
export type { SongFile, SongFormat, TextProblem } from './formats';

declare module '@/plugin-api' {
  interface ServiceMap {
    formats: FormatsService;
  }
}

const toSongFile = async (file: SongFile | File): Promise<SongFile> =>
  file instanceof File ? { name: file.name, type: file.type, data: await file.arrayBuffer() } : file;

/** Offers the format registry as a service. */
export function startFormats(): FormatsService {
  const service: FormatsService = {
    register: registerFormat,
    list: () => formats,
    formatFor,
    accept: acceptedExtensions,
    read: async (file) => readSong(await toSongFile(file)),
    write: writeSong,
    newProject: createProject,
    newTrack: createTrack,
  };
  provideService('formats', service, {
    // A plugin's formats are withdrawn with the plugin.
    forPlugin: (_plugin, track) => ({ ...service, register: (format) => track(registerFormat(format)) }),
  });
  return service;
}
