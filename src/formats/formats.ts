import { shallowReactive } from 'vue';
import { migrateProject } from '@/project/schema';
import { withTabs } from '@/project/tab';
import type { Project } from '@/project/types';
import { contribute } from '@/shared/contributions';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import type { CodeHints, CodePiece } from '@/shared/ui';

/** A song file as it arrives: from the file picker, drag & drop or the share sheet. */
export interface SongFile {
  name: string;
  /** MIME type, often empty for music files. */
  type: string;
  data: ArrayBuffer;
}

/** Something in a song written as text that cannot be read (`error`), or that is probably not meant so. */
export interface TextProblem {
  /** 1 is the first. */
  line: number;
  /** i18n key, with its params. */
  text: string;
  params?: Record<string, unknown>;
  error?: boolean;
}

/** A file format a plugin teaches Tonwerk: reading turns a file into a `Project`, writing the other way. */
export interface SongFormat {
  /** Unique, e.g. `guitar-pro`. */
  id: string;
  /** i18n key (or plain text), e.g. "Guitar Pro". */
  name: string;
  /** Lower case, without the dot: `['gp3', 'gp4', 'gp5', 'gpx', 'gp']`. */
  extensions: string[];
  mimeTypes?: string[];
  /**
   * For an extension other formats share (`.txt`): whether this file is one of ours, by its content. A format that
   * says so goes before the others; one that says no is passed over.
   */
  recognizes?(file: SongFile): boolean;
  read?(file: SongFile): Promise<Project>;
  write?(project: Project): Promise<{ data: Blob; extension: string }>;
  /** For a writer: i18n key of the program it saves for, in plain words ("For Guitar Pro") – what simple mode offers. */
  saveFor?: string;
  /** For a format people write by hand, with a reader and a writer: it can be typed in the notation editor. */
  text?: {
    /** i18n key: how it is written, in a few words. */
    help: string;
    /** It knows strings and frets, so a tab can be written in it. */
    tabs?: boolean;
    check(text: string): Promise<TextProblem[]> | TextProblem[];
    /** What the writer made, without what nobody needs to see. */
    tidy?(text: string): string;
    /** The colours of a line, for typing it. */
    paint?(line: string): CodePiece[];
    /** What may follow the text of a line up to the caret, its labels as i18n keys; `all`: asked for, also where nothing is typed. */
    suggest?(before: string, all: boolean): CodeHints | undefined;
  };
}

export const formats = shallowReactive<SongFormat[]>([]);

export const registerFormat = (format: SongFormat): Disposable => contribute(formats, format);

const extensionOf = (name: string) => /\.([^./\\]+)$/.exec(name.toLowerCase())?.[1] ?? '';

/**
 * The format that reads this file: by its extension – the one that recognizes the content first, when the file's data
 * is given – else by its MIME type.
 */
export function formatFor(name: string, type = '', data?: ArrayBuffer): SongFormat | undefined {
  const readable = formats.filter((f) => f.read);
  const extension = extensionOf(name);
  const byExtension = readable.filter((f) => f.extensions.includes(extension));
  const file = { name, type, data: data ?? new ArrayBuffer(0) };
  return (
    byExtension.find((f) => data && f.recognizes?.(file)) ??
    byExtension.find((f) => !f.recognizes) ??
    readable.find((f) => type !== '' && f.mimeTypes?.includes(type))
  );
}

/** For a file picker: every extension that can be opened (".gp,.gp5,.mid …"). */
export const acceptedExtensions = (): string =>
  [...new Set(formats.filter((f) => f.read).flatMap((f) => f.extensions))].map((e) => `.${e}`).join(',');

/**
 * Opens a song file with the format that knows it. Whatever the format returns is checked like a stored project, so
 * a plugin can never hand broken data to the rest of the app. Errors: `format.unknown`, `format.broken`, or the
 * `AppError` of the format's own, whose text says more.
 */
export async function readSong(file: SongFile): Promise<Project> {
  const format = formatFor(file.name, file.type, file.data);
  if (!format?.read) {
    throw new AppError('format.unknown', `No format reads "${file.name}"`, { name: file.name });
  }
  let raw: unknown;
  try {
    raw = await format.read(file);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    const detail = error instanceof Error ? error.message : String(error);
    throw new AppError('format.broken', `${format.id} could not read "${file.name}": ${detail}`, { name: file.name, detail });
  }
  const checked = migrateProject(raw);
  if (!checked.ok) {
    throw new AppError('format.broken', `${format.id} returned no valid project for "${file.name}"`, {
      name: file.name,
      detail: checked.error.code,
    });
  }
  return checked.value;
}

/** A song written with the format of this id: the file's data and extension. Errors: `format.unknown`, `format.notWritten`. */
export async function writeSong(project: Project, id: string): Promise<{ data: Blob; extension: string }> {
  const format = formats.find((f) => f.id === id && f.write);
  if (!format?.write) {
    throw new AppError('format.unknown', `No format writes "${id}"`, { name: id });
  }
  try {
    return await format.write(withTabs(project));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new AppError('format.notWritten', `${format.id} could not write "${project.title}": ${detail}`, { name: project.title, detail });
  }
}
