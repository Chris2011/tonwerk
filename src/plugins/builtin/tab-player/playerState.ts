/** What the open player is doing, for programs and the AI assistant (`tab-player.state`). */
export type PlayerState =
  | { open: false }
  | {
      open: true;
      song: { id: string; title: string; artist?: string };
      /** alphaTab has loaded the song and its sounds. */
      ready: boolean;
      playing: boolean;
      /** Where the cursor is: bar (from 1, as printed) and seconds from the start. */
      position: { bar: number; seconds: number };
      /** Playback speed, 1 = as written. */
      speed: number;
      /** The looped bars (from 1), when a loop is on. */
      loop?: [number, number];
      countIn: boolean;
      metronome: boolean;
      tracks: { index: number; name: string; hidden: boolean; muted: boolean; solo: boolean; volume: number }[];
    };

/**
 * The state lives in the player's page (alphaTab and the practice tools are there); while it is open it hands a
 * reader here, so the command can ask it without the page knowing about commands.
 */
export function createPlayerState() {
  let reader: (() => PlayerState) | undefined;
  return {
    /** Called by the open player; the returned function detaches it again. */
    attach(read: () => PlayerState): () => void {
      reader = read;
      return () => {
        if (reader === read) {
          reader = undefined;
        }
      };
    },
    read: (): PlayerState => reader?.() ?? { open: false },
  };
}
export type PlayerStateSource = ReturnType<typeof createPlayerState>;
