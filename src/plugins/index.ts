import type { Plugin } from '@/plugin-api';
import { alphaTabPlugin } from './builtin/alphatab';
import { examplePlugin } from '../../plugins/example/src';
import { tonScriptPlugin } from './builtin/format-tonscript';
import { alphaTexPlugin } from './builtin/format-alphatex';
import { guitarProPlugin } from './builtin/format-guitarpro';
import { chordProFormatPlugin } from '../../plugins/format-chordpro/src';
import { karaokeFormatPlugin } from '../../plugins/format-karaoke/src';
import { abcFormatPlugin } from '../../plugins/format-abc/src';
import { tuxGuitarFormatPlugin } from '../../plugins/format-tuxguitar/src';
import { powerTabFormatPlugin } from '../../plugins/format-powertab/src';
import { lilyPondFormatPlugin } from '../../plugins/format-lilypond/src';
import { meiFormatPlugin } from '../../plugins/format-mei/src';
import { lmmsFormatPlugin } from '../../plugins/format-lmms/src';
import { capellaFormatPlugin } from '../../plugins/format-capella/src';
import { soundCraftFormatPlugin } from '../../plugins/format-soundcraft/src';
import { textTabFormatPlugin } from '../../plugins/format-texttab/src';
import { chordSheetsPlugin } from '../../plugins/chord-sheets/src';
import { chordLibraryPlugin } from '../../plugins/chord-library/src';
import { keysPlugin } from '../../plugins/keys/src';
import { chordTrainerPlugin } from '../../plugins/chord-trainer/src';
import { setlistsPlugin } from '../../plugins/setlists/src';
import { playAlongPlugin } from './builtin/play-along';
import { playKeysPlugin } from './builtin/play-keys';
import { playGuitarPlugin } from './builtin/play-guitar';
import { playDrumsPlugin } from './builtin/play-drums';
import { playVocalsPlugin } from './builtin/play-vocals';
import { playOtherPlugin } from './builtin/play-other';
import { midiFormatPlugin } from './builtin/format-midi';
import { musicXmlPlugin } from './builtin/format-musicxml';
import { museScorePlugin } from './builtin/format-musescore';
import { avatarGuidePlugin } from './builtin/avatar-guide';
import { faqPlugin } from './builtin/faq';
import { glossaryPlugin } from './builtin/glossary';
import { languagesPlugin } from './builtin/languages';
import { learnGuitarPlugin } from './builtin/learn-guitar';
import { learnPathPlugin } from './builtin/learn-path';
import { learnPianoPlugin } from './builtin/learn-piano';
import { learnDrumsPlugin } from './builtin/learn-drums';
import { learnVoicePlugin } from './builtin/learn-voice';
import { libraryPlugin } from './builtin/library';
import { openScorePlugin } from './builtin/source-openscore';
import { mutopiaPlugin } from '../../plugins/source-mutopia/src';
import { songbookPlugin } from '../../plugins/source-songbook/src';
import { wamHostPlugin } from '../../plugins/wam-host/src';
import { tabPlayerPlugin } from './builtin/tab-player';
import { fretboardPlugin } from '../../plugins/fretboard/src';
import { studioPlugin } from './builtin/studio';
import { exportAudioPlugin } from './builtin/export-audio';
import { soundEditorPlugin } from './builtin/sound-editor';
import { ffmpegFormatPlugin } from './builtin/format-ffmpeg';
import { audacityFormatPlugin } from './builtin/format-audacity';
import { instrumentsBasicPlugin } from './builtin/instruments-basic';
import { soundFontsPlugin } from './builtin/soundfonts';
import { midiEffectsPlugin } from './builtin/midi-effects';
import { notationEditorPlugin } from './builtin/notation-editor';
import { pianoRollPlugin } from './builtin/piano-roll';
import { beatMakerPlugin } from './builtin/beat-maker';
import { liveCodingPlugin } from './builtin/live-coding';
import { scriptingPlugin } from './builtin/scripting';
import { loopsPlugin } from './builtin/loops';
import { sessionPlayersPlugin } from './builtin/session-players';
import { songwritingPlugin } from './builtin/songwriting';
import { transcribePlugin } from './builtin/transcribe';
import { stemSplitPlugin } from './builtin/stem-split';
import { clipLauncherPlugin } from './builtin/clip-launcher';
import { templatesPlugin } from './builtin/templates';
import { mixerPlugin } from './builtin/mixer';
import { fxBasicPlugin } from './builtin/fx-basic';
import { masteringPlugin } from './builtin/mastering';
import { routingPlugin } from './builtin/routing';
import { snapshotsPlugin } from './builtin/snapshots';
import { audioToolsPlugin } from './builtin/audio-tools';
import { takesPlugin } from './builtin/takes';
import { pitchTrainerPlugin } from './builtin/pitch-trainer';
import { soundsPlugin } from './builtin/sounds';
import { progressPlugin } from './builtin/progress';
import { metronomePlugin } from './builtin/metronome-ui';
import { onboardingPlugin } from './builtin/onboarding';
import { tunerPlugin } from './builtin/tuner';
import { remoteApiPlugin } from './builtin/remote-api';
import { aiAssistantPlugin } from '../../plugins/ai-assistant/src';

/**
 * Core plugins shipped with Tonwerk, in activation order. Every home tile comes from one of them.
 * `languages` comes first, so the UI language is set before the others show anything.
 *
 * The plugin packages (`plugins/<id>/`, ADR-006) – chord sheets, setlists, their formats, the chord library, keys,
 * the fretboard, the chord trainer and the AI assistant – are installed from the plugin portal in the app people use (the production build). Every other
 * build bundles them as if installed: the dev server, the E2E tests and the screenshots use them. The example plugin
 * only in development (the dev server and the E2E tests' build).
 */
const BUNDLE_PACKAGES = import.meta.env.MODE !== 'production';

export const builtinPlugins: Plugin[] = [
  languagesPlugin,
  onboardingPlugin,
  tunerPlugin,
  metronomePlugin,
  soundsPlugin,
  alphaTabPlugin,
  guitarProPlugin,
  musicXmlPlugin,
  museScorePlugin,
  tonScriptPlugin,
  alphaTexPlugin,
  midiFormatPlugin,
  ...(BUNDLE_PACKAGES
    ? [
        chordProFormatPlugin,
        textTabFormatPlugin,
        karaokeFormatPlugin,
        abcFormatPlugin,
        tuxGuitarFormatPlugin,
        powerTabFormatPlugin,
        lilyPondFormatPlugin,
        meiFormatPlugin,
        lmmsFormatPlugin,
        soundCraftFormatPlugin,
        capellaFormatPlugin,
      ]
    : []),
  libraryPlugin,
  openScorePlugin,
  ...(BUNDLE_PACKAGES ? [mutopiaPlugin, songbookPlugin] : []),
  tabPlayerPlugin,
  ...(BUNDLE_PACKAGES ? [chordSheetsPlugin, setlistsPlugin, chordLibraryPlugin, keysPlugin, chordTrainerPlugin, fretboardPlugin] : []),
  learnPathPlugin,
  learnPianoPlugin,
  learnGuitarPlugin,
  learnDrumsPlugin,
  learnVoicePlugin,
  progressPlugin,
  playAlongPlugin,
  playKeysPlugin,
  playGuitarPlugin,
  playDrumsPlugin,
  playVocalsPlugin,
  pitchTrainerPlugin,
  playOtherPlugin,
  ...(BUNDLE_PACKAGES ? [aiAssistantPlugin] : []),
  studioPlugin,
  exportAudioPlugin,
  soundEditorPlugin,
  ffmpegFormatPlugin,
  audacityFormatPlugin,
  instrumentsBasicPlugin,
  soundFontsPlugin,
  ...(BUNDLE_PACKAGES ? [wamHostPlugin] : []),
  midiEffectsPlugin,
  notationEditorPlugin,
  pianoRollPlugin,
  beatMakerPlugin,
  loopsPlugin,
  liveCodingPlugin,
  scriptingPlugin,
  sessionPlayersPlugin,
  songwritingPlugin,
  transcribePlugin,
  stemSplitPlugin,
  clipLauncherPlugin,
  templatesPlugin,
  mixerPlugin,
  fxBasicPlugin,
  takesPlugin,
  masteringPlugin,
  routingPlugin,
  snapshotsPlugin,
  audioToolsPlugin,
  glossaryPlugin,
  faqPlugin,
  avatarGuidePlugin,
  ...(import.meta.env.MODE === 'development' ? [examplePlugin] : []),
  // the remote API needs a bridge: the dev server, or the package tonwerk-bridge
  ...(import.meta.env.DEV || import.meta.env.MODE === 'bridge' ? [remoteApiPlugin] : []),
];
