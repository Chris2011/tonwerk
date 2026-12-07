import type { Plugin } from '@/plugin-api';
import { alphaTabPlugin } from './builtin/alphatab';
import { examplePlugin } from '../../plugins/example/src';
import { alphaTexPlugin } from './builtin/format-alphatex';
import { guitarProPlugin } from './builtin/format-guitarpro';
import { chordProFormatPlugin } from '../../plugins/format-chordpro/src';
import { textTabFormatPlugin } from '../../plugins/format-texttab/src';
import { chordSheetsPlugin } from '../../plugins/chord-sheets/src';
import { chordLibraryPlugin } from '../../plugins/chord-library/src';
import { keysPlugin } from '../../plugins/keys/src';
import { setlistsPlugin } from '../../plugins/setlists/src';
import { playAlongPlugin } from './builtin/play-along';
import { playKeysPlugin } from './builtin/play-keys';
import { playGuitarPlugin } from './builtin/play-guitar';
import { midiFormatPlugin } from './builtin/format-midi';
import { musicXmlPlugin } from './builtin/format-musicxml';
import { avatarGuidePlugin } from './builtin/avatar-guide';
import { faqPlugin } from './builtin/faq';
import { glossaryPlugin } from './builtin/glossary';
import { languagesPlugin } from './builtin/languages';
import { learnGuitarPlugin } from './builtin/learn-guitar';
import { learnPathPlugin } from './builtin/learn-path';
import { learnPianoPlugin } from './builtin/learn-piano';
import { libraryPlugin } from './builtin/library';
import { tabPlayerPlugin } from './builtin/tab-player';
import { fretboardPlugin } from '../../plugins/fretboard/src';
import { plannedPlugins } from './builtin/planned';
import { soundsPlugin } from './builtin/sounds';
import { progressPlugin } from './builtin/progress';
import { metronomePlugin } from './builtin/metronome-ui';
import { onboardingPlugin } from './builtin/onboarding';
import { tunerPlugin } from './builtin/tuner';
import { remoteApiPlugin } from './builtin/remote-api';
import { aiAssistantPlugin } from './builtin/ai-assistant';

/**
 * Core plugins shipped with Tonwerk, in activation order. Every home tile comes from one of them.
 * `languages` comes first, so the UI language is set before the others show anything.
 * Some come from plugin packages of their own (`plugins/<id>/`, ADR-006): chord sheets, setlists, their formats, the
 * chord library, keys and the fretboard ship with the app until the plugin catalog offers them (MASTERPLAN 7.12);
 * the example plugin only outside production builds (dev server, and the development build of the E2E tests).
 * shortcut: packages bundled here, not installed – drop them from this list once their releases are in the catalog.
 */
export const builtinPlugins: Plugin[] = [
  languagesPlugin,
  onboardingPlugin,
  tunerPlugin,
  metronomePlugin,
  soundsPlugin,
  alphaTabPlugin,
  guitarProPlugin,
  musicXmlPlugin,
  alphaTexPlugin,
  midiFormatPlugin,
  chordProFormatPlugin,
  textTabFormatPlugin,
  libraryPlugin,
  tabPlayerPlugin,
  chordSheetsPlugin,
  setlistsPlugin,
  chordLibraryPlugin,
  keysPlugin,
  fretboardPlugin,
  learnPathPlugin,
  learnPianoPlugin,
  learnGuitarPlugin,
  progressPlugin,
  playAlongPlugin,
  playKeysPlugin,
  playGuitarPlugin,
  aiAssistantPlugin,
  ...plannedPlugins,
  glossaryPlugin,
  faqPlugin,
  avatarGuidePlugin,
  ...(import.meta.env.MODE === 'production' ? [] : [examplePlugin]),
  // the remote API needs the dev server (its bridge): development only
  ...(import.meta.env.DEV ? [remoteApiPlugin] : []),
];
