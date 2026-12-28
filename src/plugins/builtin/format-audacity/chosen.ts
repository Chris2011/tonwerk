import type { Files } from './readOldProject';

/** Files of a dialog; those of a folder with their path in it. */
export const fromList = (files: Iterable<File>): Files =>
  new Map([...files].map((file) => [file.webkitRelativePath || file.name, async () => file]));

async function walk(entry: FileSystemEntry, found: Map<string, () => Promise<Blob>>): Promise<void> {
  if (entry.isFile) {
    found.set(entry.fullPath, () => new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject)));
    return;
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  // a folder is told in parts, an empty one ends it
  for (;;) {
    const part = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (!part.length) {
      return;
    }
    for (const child of part) {
      await walk(child, found);
    }
  }
}

/** What was dropped, folders with all that is in them. */
export async function fromDrop(data: DataTransfer | null): Promise<Files> {
  // only there while the event lasts: taken before the first wait
  const entries = [...(data?.items ?? [])].flatMap((item) => item.webkitGetAsEntry?.() ?? []);
  const plain = fromList(data?.files ?? []);
  if (!entries.length) {
    return plain;
  }
  const found = new Map<string, () => Promise<Blob>>();
  for (const entry of entries) {
    await walk(entry, found);
  }
  return found;
}

/** The projects among the files; those a Mac hides beside them are none. */
export const projectsIn = (files: Files): string[] =>
  [...files.keys()].filter((path) => /(^|\/)[^./][^/]*\.aup[34]?$/i.test(path)).sort((a, b) => a.localeCompare(b));
