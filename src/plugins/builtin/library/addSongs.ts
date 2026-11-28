import type { PluginContext } from '@/plugin-api';
import type { SongLibrary } from './songLibrary';

/** Adds song files one by one through the command `library.add`, with a message for each: added, or why not. */
export async function addSongs(ctx: PluginContext, library: SongLibrary, files: Iterable<File>): Promise<void> {
  for (const file of files) {
    const result = await ctx.commands.execute<string>('library.add', { file });
    const added = result.ok ? library.songs.find((s) => s.id === result.value) : undefined;
    ctx.ui.toast(
      result.ok
        ? { kind: 'success', text: 'library.page.added', params: { title: added?.title ?? file.name } }
        : { kind: 'error', text: `errors.${result.error.code}`, params: result.error.params },
    );
  }
}

/** The browser's launch queue: files the installed app was opened with (file handling, Chrome and Edge). */
interface LaunchQueue {
  setConsumer(consumer: (params: { files: readonly { getFile(): Promise<File> }[] }) => void): void;
}

/** Song files opened with the installed app (from the file manager) land in the library, like dropped ones. */
export function receiveLaunchedFiles(ctx: PluginContext, library: SongLibrary): void {
  const queue = (window as { launchQueue?: LaunchQueue }).launchQueue;
  queue?.setConsumer(({ files }) => {
    if (files.length) {
      void Promise.all(files.map((handle) => handle.getFile())).then(async (opened) => {
        await ctx.ui.navigate('/library');
        await addSongs(ctx, library, opened);
      });
    }
  });
}
