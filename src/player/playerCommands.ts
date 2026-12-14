import type { SongTransport } from '@/audio/songTransport';
import type { CommandRegistry } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import type { ProjectPlayer } from './projectPlayer';

/** Playing the open project. Not in the palette: the studio shows its own buttons. */
export function registerPlayerCommands(commands: CommandRegistry, player: ProjectPlayer, song: SongTransport): Disposable[] {
  return [
    commands.register({
      id: 'song.play',
      title: 'commands.songPlay',
      palette: false,
      description: 'Plays the open project from the position, after `countInBars` bars of clicks (default none).',
      params: { type: 'object', properties: { countInBars: { type: 'integer', minimum: 0, maximum: 4 } } },
      run: (p?: { countInBars?: number }) => player.play(Math.min(4, Math.max(0, Math.trunc(p?.countInBars ?? 0)))),
    }),
    commands.register({
      id: 'song.stop',
      title: 'commands.songStop',
      palette: false,
      description: 'Stops the open project; the position stays.',
      run: () => song.stop(),
    }),
    commands.register({
      id: 'listen.set',
      title: 'commands.listenSet',
      palette: false,
      description:
        'How the mix is heard, not saved or exported: `dim` (20 dB quieter), `mono` (left and right as one), `trackId` (that track alone; empty for all).',
      params: {
        type: 'object',
        properties: { dim: { type: 'boolean' }, mono: { type: 'boolean' }, trackId: { type: 'string' } },
      },
      run: (p?: { dim?: boolean; mono?: boolean; trackId?: string }) => {
        const change: { dim?: boolean; mono?: boolean; trackId?: string } = {};
        if (p?.dim !== undefined) {
          change.dim = !!p.dim;
        }
        if (p?.mono !== undefined) {
          change.mono = !!p.mono;
        }
        if (p?.trackId !== undefined) {
          change.trackId = p.trackId || undefined;
        }
        player.listen(change);
      },
    }),
    commands.register({
      id: 'song.seek',
      title: 'commands.songSeek',
      palette: false,
      description: 'Jumps to a place in the open project, in seconds from its start.',
      params: { type: 'object', properties: { seconds: { type: 'number', minimum: 0 } }, required: ['seconds'] },
      run: (p: { seconds: number }) => {
        if (!Number.isFinite(p?.seconds)) {
          throw new AppError('song.invalidPosition', 'The position must be a number of seconds');
        }
        song.seek(p.seconds);
      },
    }),
  ];
}
