import type { Answers, Goal, Instrument } from './answers';

/** The one thing to do first; texts under `onboarding.first.<id>`. */
export interface FirstAction {
  id: 'lesson' | 'screenLesson' | 'lessons' | 'songs' | 'record' | 'beats';
  icon: string;
  to: string;
}

/** Where a goal leads, the first one chosen in this order wins; `command` tells whether its plugin is on. */
const GOALS: { goal: Goal; command: string; action: FirstAction }[] = [
  { goal: 'learn', command: 'learn-path.open', action: { id: 'lessons', icon: '🎓', to: '/learn-path' } },
  { goal: 'songs', command: 'library.open', action: { id: 'songs', icon: '🎵', to: '/library' } },
  { goal: 'record', command: 'studio.open', action: { id: 'record', icon: '🎙️', to: '/studio' } },
  { goal: 'beats', command: 'beat-maker.open', action: { id: 'beats', icon: '🥁', to: '/beat-maker' } },
];

/** The very first lesson per instrument: path and unit. Without an instrument: the piano, on the screen. */
const LESSONS: Partial<Record<Instrument, [path: string, unit: string]>> = {
  acoustic: ['learn-guitar.chords', 'holding'],
  electric: ['learn-guitar.chords', 'holding'],
  drums: ['learn-drums.first', 'first-beat'],
  piano: ['learn-piano.treble', 'c-to-g'],
  voice: ['learn-voice.first', 'first-notes'],
};

/**
 * What the answers lead to. Without a goal: a lesson with an instrument, a song without. Someone who has never played
 * lands in the first lesson itself, others choose on the lessons page.
 */
export function firstActionFor(
  answers: Answers,
  has: { command: (id: string) => boolean; path: (id: string) => boolean },
): FirstAction | undefined {
  const fallback: Goal = answers.instruments.length ? 'learn' : 'songs';
  const usable = GOALS.filter(({ command }) => has.command(command));
  const { action } = usable.find(({ goal }) => answers.goals.includes(goal)) ?? usable.find(({ goal }) => goal === fallback) ?? {};
  if (action?.id !== 'lessons' || answers.experience !== 'new') {
    return action;
  }
  const onScreen = !answers.instruments.length;
  const lesson = (onScreen ? (['piano'] as const) : answers.instruments).map((i) => LESSONS[i]).find((l) => l && has.path(l[0]));
  return lesson ? { id: onScreen ? 'screenLesson' : 'lesson', icon: action.icon, to: `/learn-path/${lesson.join('/')}` } : action;
}
