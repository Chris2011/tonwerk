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

/** What the open player page offers: its state, and its sheet as a picture. */
export interface PlayerView {
  state(): PlayerState;
  /** The sheet as a PNG, with a file name. */
  capture(): Promise<{ name: string; image: Blob }>;
}

/**
 * The state lives in the player's page (alphaTab and the practice tools are there); while it is open it hands its
 * view here, so the commands can ask it without the page knowing about commands.
 */
export function createPlayerState() {
  let view: PlayerView | undefined;
  return {
    /** Called by the open player; the returned function detaches it again. */
    attach(open: PlayerView): () => void {
      view = open;
      return () => {
        if (view === open) {
          view = undefined;
        }
      };
    },
    read: (): PlayerState => view?.state() ?? { open: false },
    /** The open player's view, if a song is open. */
    view: () => view,
  };
}
export type PlayerStateSource = ReturnType<typeof createPlayerState>;
