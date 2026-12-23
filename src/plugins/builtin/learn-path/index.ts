import { API_VERSION, type Plugin } from '@/plugin-api';
import ChoiceExercise from './ChoiceExercise.vue';
import ListenExercise from './ListenExercise.vue';
import MeetNotesExercise from './MeetNotesExercise.vue';
import PlayNoteExercise from './PlayNoteExercise.vue';
import RecogniseNoteExercise from './RecogniseNoteExercise.vue';
import RhythmExercise from './RhythmExercise.vue';
import SongExercise from './SongExercise.vue';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { createLearner } from './learner';
import { createLearnPathService, learnPathOptions } from './learnPathService';
import LessonExercise from './LessonExercise.vue';
import { nextUnit, skillPaths, writtenPaths } from './pagePaths';
import PlayChordsExercise from './PlayChordsExercise.vue';
import { withContext } from './withContext';

/**
 * The learning game (MASTERPLAN 7.5b): the framework only. Packages bring paths of units as data and their
 * exercise types through the service `learnPath`; this plugin shows the paths, plays the units and keeps
 * points, the daily streak and the weak items. Built in: the exercise types `choice`, `lesson`,
 * `meet-notes` (shown before they are asked), `recognise-note`, `play-note` (microphone, MIDI, screen keyboard), `listen`, `rhythm` and `song` (wait mode).
 */
export const learnPathPlugin: Plugin = {
  manifest: {
    id: 'learn-path',
    name: 'learn-path.name',
    description: 'learn-path.description',
    icon,
    version: '1.2.0',
    apiVersion: API_VERSION,
    builtin: true,
    // `play-note` listens through the microphone or a MIDI keyboard.
    permissions: ['audio-input', 'midi'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    for (const id of ['how', 'input']) {
      ctx.help.registerFaq({ id: `learn-path.${id}`, question: `learn-path.faq.${id}.question`, answer: `learn-path.faq.${id}.answer` });
    }
    for (const term of [
      'path',
      'skillPath',
      'workout',
      'challenge',
      'waitMode',
      'streak',
      'xp',
      'interval',
      'scale',
      'seventhChord',
      'progression',
      'sightReading',
    ]) {
      ctx.glossary.registerTerm({ id: `learn-${term}`, title: `learn-path.terms.${term}.title`, text: `learn-path.terms.${term}.text` });
    }
    const learner = createLearner(ctx);
    const service = createLearnPathService(learner);
    ctx.services.provide('learnPath', service, learnPathOptions(service));
    const types = ctx.services.get('learnPath');
    types.registerExerciseType({ id: 'choice', component: ChoiceExercise });
    types.registerExerciseType({ id: 'lesson', component: LessonExercise });
    types.registerExerciseType({ id: 'meet-notes', component: withContext(MeetNotesExercise, ctx) });
    types.registerExerciseType({ id: 'play-chords', component: withContext(PlayChordsExercise, ctx) });
    types.registerExerciseType({ id: 'recognise-note', component: withContext(RecogniseNoteExercise, ctx) });
    types.registerExerciseType({ id: 'play-note', component: withContext(PlayNoteExercise, ctx) });
    types.registerExerciseType({ id: 'listen', component: withContext(ListenExercise, ctx) });
    types.registerExerciseType({ id: 'rhythm', component: withContext(RhythmExercise, ctx) });
    types.registerExerciseType({ id: 'song', component: withContext(SongExercise, ctx) });
    ctx.ui.registerRoute({ path: '/learn-path', component: () => import('./LearnPathView.vue'), props: { learner, ctx } });
    ctx.ui.registerRoute({ path: '/learn-path/workout', component: () => import('./WorkoutView.vue'), props: { learner, ctx } });
    ctx.ui.registerRoute({ path: '/learn-path/challenge', component: () => import('./ChallengeView.vue'), props: { learner, ctx } });
    ctx.ui.registerRoute({ path: '/learn-path/:path/:unit', component: () => import('./UnitView.vue'), props: { learner, ctx } });
    ctx.ui.registerRoute({
      path: '/learn-path/skills/:path/:step',
      component: () => import('./SkillStepView.vue'),
      props: { learner, ctx },
    });
    ctx.ui.registerRoute({
      path: '/learn-path/training/:curriculum/:skill',
      component: () => import('./TrainingView.vue'),
      props: { learner, theory: ctx.services.get('theory') },
    });
    ctx.commands.register({ id: 'learn-path.open', title: 'learn-path.open', category: 'app', run: () => ctx.ui.navigate('/learn-path') });
    ctx.ui.registerHomeStart({
      id: 'next',
      order: 20,
      offer: () => {
        const next = nextUnit([...writtenPaths(), ...skillPaths()], learner);
        return (
          next && {
            icon: next.path.icon,
            title: next.unit.title,
            text: next.path.title,
            action: 'learn-path.upNext.go',
            since: next.since,
            open: () => ctx.ui.navigate(next.unit.to),
          }
        );
      },
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎓',
      color: '#0090ff',
      order: 20,
      main: true,
      title: 'learn-path.tile.title',
      description: 'learn-path.tile.text',
      to: '/learn-path',
    });
  },
};
