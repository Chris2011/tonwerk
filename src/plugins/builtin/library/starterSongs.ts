import amazingGrace from './starters/amazing-grace.atex?raw';
import auldLangSyne from './starters/auld-lang-syne.cho?raw';
import firstRiff from './starters/first-riff.atex?raw';
import odeToJoy from './starters/ode-to-joy.atex?raw';

/** A song that comes with the app, for people without a file of their own: public domain or ours, set by us. */
export interface StarterSong {
  /** Its texts: `library.starters.<id>.title` and `.text`. */
  id: string;
  icon: string;
  fileName: string;
  /** The file's text; `{title}` stands for the title in the user's language. */
  source: string;
}

export const STARTERS: readonly StarterSong[] = [
  { id: 'odeToJoy', icon: '🎹', fileName: 'tonwerk-ode-to-joy.atex', source: odeToJoy },
  { id: 'amazingGrace', icon: '🎸', fileName: 'tonwerk-amazing-grace.atex', source: amazingGrace },
  { id: 'firstRiff', icon: '🥁', fileName: 'tonwerk-first-riff.atex', source: firstRiff },
  { id: 'auldLangSyne', icon: '🎤', fileName: 'tonwerk-auld-lang-syne.cho', source: auldLangSyne },
];

export const starterFile = ({ fileName, source }: StarterSong, title: string) =>
  new File([source.replace('{title}', title)], fileName, { type: 'text/plain' });

/** The starters still to offer: those not in the library yet – none once there is a song of one's own. */
export function startersFor(songs: readonly { fileName: string }[], canRead: (fileName: string) => boolean): StarterSong[] {
  const added = new Set(songs.map((song) => song.fileName));
  const own = songs.some((song) => !STARTERS.some((starter) => starter.fileName === song.fileName));
  return own ? [] : STARTERS.filter(({ fileName }) => !added.has(fileName) && canRead(fileName));
}
