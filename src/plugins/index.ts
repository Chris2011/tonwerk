import type { Plugin } from '@/plugin-api';
import { alphaTabPlugin } from './alphatab';
import { examplePlugin } from './example';
import { alphaTexPlugin } from './format-alphatex';
import { guitarProPlugin } from './format-guitarpro';
import { midiFormatPlugin } from './format-midi';
import { musicXmlPlugin } from './format-musicxml';
import { glossaryPlugin } from './glossary';
import { languagesPlugin } from './languages';
import { learnGuitarPlugin } from './learn-guitar';
import { learnPathPlugin } from './learn-path';
import { learnPianoPlugin } from './learn-piano';
import { libraryPlugin } from './library';
import { tabPlayerPlugin } from './tab-player';
import { fretboardPlugin } from './fretboard';
import { plannedPlugins } from './planned';
import { soundsPlugin } from './sounds';
import { progressPlugin } from './progress';
import { metronomePlugin } from './metronome-ui';
import { onboardingPlugin } from './onboarding';
import { tunerPlugin } from './tuner';

/**
 * Core plugins shipped with Tonwerk, in activation order. Every home tile comes from one of them.
 * `languages` comes first, so the UI language is set before the others show anything.
 * The example plugin only ships outside production builds (dev server, and the development build of the E2E tests).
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
  libraryPlugin,
  tabPlayerPlugin,
  fretboardPlugin,
  learnPathPlugin,
  learnPianoPlugin,
  learnGuitarPlugin,
  progressPlugin,
  ...plannedPlugins,
  glossaryPlugin,
  ...(import.meta.env.MODE === 'production' ? [] : [examplePlugin]),
];
