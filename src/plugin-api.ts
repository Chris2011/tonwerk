/**
 * The public plugin API of Tonwerk – the only module plugins import from the app
 * (besides the UI library `@/shared/ui`). Anything not exported here is internal and may change.
 *
 * This is a barrel on purpose: it is a public boundary. It only re-exports, it holds no code.
 * Breaking changes to what it exports raise `API_VERSION`.
 */
import type { Plugin as HostPlugin } from '@/plugin-host/host';
import type { PluginContext } from '@/plugin-host/context';

export { API_VERSION } from '@/plugin-host/context';
export type { CommandInfo, Guide, PluginContext, PluginRoute } from '@/plugin-host/context';
export type { PluginManifest, PluginPermission } from '@/plugin-host/host';
export type { PackageId } from '@/plugin-host/packages';
export type { CommandSpec, JsonSchema } from '@/commands/registry';
export type { Disposable } from '@/shared/events';
export { AppError } from '@/shared/errors';
export { unzip, zip } from '@/shared/zip';
export { persisted } from '@/shared/persisted';
export { PRINT_WIDTH, printPage } from '@/shared/printPage';
export { oggChecksum } from '@/shared/oggChecksum';
export { toBase64 } from '@/shared/base64';
export type { AudioReader, Sound } from '@/audio/audioFiles';
export { FRAMES_PER_PEAK } from '@/audio/store/peaks';
export { levelGain } from '@/shared/loudness';
export type { Result } from '@/shared/errors';
export type { GlossaryEntry } from '@/glossary/glossary';
export type { FaqEntry } from '@/help/faq';
export type { HelpDoc } from '@/help/helpSearch';
export type { Tour, TourStep } from '@/tours/tours';
export type { CornerItem } from '@/shell/cornerItems';
export type { HeaderItem } from '@/shell/headerItems';
export type { HomeStart, HomeStartOffer } from '@/home/homeStarts';
export type { HomeTile } from '@/home/homeTiles';
export type { SettingsSection } from '@/settings/settingsSections';
export type { Toast, ToastKind } from '@/toast/toasts';
export type { UiMode } from '@/settings/settingsStore';
export type { PluginStorage } from '@/plugin-host/pluginStorage';
export type { Articulation, ClipTab, InstrumentRef, Lyric, Note, Project, Track, TrackKind } from '@/project/types';
export type { Instrument, InstrumentType, NoteToPlay } from '@/instruments/startInstruments';
export type { AutomatedParam, Effect, EffectParam, EffectPreset, EffectType } from '@/effects/startEffects';
export type { NoteContext, NoteEffectParam, NoteEffectType } from '@/noteEffects/noteEffects';
export { phrased } from '@/player/phrasing';
export { showNote } from '@/theory/showNote';
export { DRUM_NAMES, pitchClass, typedDrum, typedNote } from '@/theory/typedNotes';
export { placeOnStrings, type Fret } from '@/theory/placeOnStrings';
export { chordTones as chordTonesOf } from '@/theory/voicings';
export { paramsOf } from '@/effects/effects';
export { GM_DRUMS, MASTER, PPQ } from '@/project/types';
export { gmFamily } from '@/project/gm';
export { chordAt, chordsToText, repeatChords, textToChords } from '@/project/chords';
export { useSongKey } from '@/project/useSongKey';
export { tabBeatTicks } from '@/project/tabBeat';
export { wholeBar } from '@/project/wholeBar';
export { handOf, isPiano, joinHands, twoHands } from '@/project/hands';
export { asHits, beatsOfBar, snap, type TimedNote } from '@/project/writtenNotes';
export { DYNAMICS, dynamicOf, levelsOf, writtenLevels } from '@/project/dynamics';
export { asTabTrack, playedTab, tabOf } from '@/project/tab';
export { partsOf, songParts, type Part } from '@/project/parts';
export { cutClip, layClips, type ClipToLay } from '@/project/layClips';
export { chordLine, drumLine, STEP_TICKS, type PhraseNote, type Voice } from '@/theory/phrase';
export { songEnd } from '@/project/songEnd';
export { syllablesOf } from '@/project/lyrics';
export { timelineOf, type Timeline } from '@/project/timeline';
export { isFolder } from '@/project/routing';
export { COMP_FADE_MS } from '@/project/comp';
export { GRIDS, nextTick, snapTick, type Grid } from '@/project/grid';
export { measureLoudness, type Loudness } from '@/analysis/loudness';
export { createOnsetDetector, type Onset } from '@/analysis/onset';
export { createFft } from '@/analysis/fft';
export { createPitchDetector, type Pitch } from '@/analysis/pitch';
export { pitchShift, resample, stretch } from '@/audio/stretch';
export { AUTOMATION_RANGE, controlTarget, insertTarget, valueAt } from '@/project/automation';
export type { AutomationTarget, SmartControl } from '@/project/types';
export type { SongFormat, TextProblem } from '@/formats/startFormats';
export type { ProvideOptions, ServiceId, ServiceMap } from '@/plugin-host/serviceRegistry';

/** A Tonwerk plugin: a manifest plus `activate(ctx)` and an optional `deactivate()`. */
export type Plugin = HostPlugin<PluginContext>;
