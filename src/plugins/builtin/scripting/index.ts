import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { runInSandbox, type Step } from './sandbox';
import { dataOf, SOUNDS } from './song';
import { takeSteps } from './steps';

const LANGUAGE = `JavaScript, up to 5 seconds. It changes the open song through \`tw\`: \`tw.tempo(bpm)\`; \`tw.key(key)\`; \`tw.pattern(text, { bar, bars })\` (the language of \`live-coding.add\`); \`tw.addTrack(name, sound)\` (${Object.keys(SOUNDS).join(', ')} or a General MIDI number 1–128) and \`tw.track(name)\` give a track, \`tw.tracks\` all; \`track.add({ start, length, note, velocity })\` with times in beats from 0 and notes as c, f#, bb, c' (higher), "c," (lower), 60 or drums as kick, snare, hihat; \`track.notes\`; \`track.change((note) => note)\`; \`track.set({ volumeDb, pan, mute })\`; \`tw.song\` = { title, tempo, beatsPerBar, bars }; \`tw.scale(key)\` all notes of a key such as Am, \`tw.chordOf(key, step)\` = { name, notes }, \`tw.chords(key, bars)\` the chords of the song (or usual ones) as { start, length, name, notes }, \`tw.writeChords(list)\`, \`tw.pick(list)\` one by chance; \`tw.run(command, params)\` any command that changes the song; \`tw.print(…)\`; \`tw.play()\` plays it afterwards.`;

/** Small programs that build and change the open song. */
export const scriptingPlugin: Plugin = {
  manifest: {
    id: 'scripting',
    name: 'scripting.name',
    description: 'scripting.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'codewerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    async function run(id: string, params?: unknown): Promise<void> {
      const result = await ctx.commands.execute(id, params);
      if (!result.ok) {
        throw result.error;
      }
    }

    ctx.ui.registerRoute({ path: '/scripting', component: () => import('./ScriptView.vue'), props: { ctx } });
    ctx.ui.registerRoute({ path: '/scripting/ideas', component: () => import('./IdeasView.vue'), props: { ctx } });
    ctx.commands.register({
      id: 'scripting.ideas',
      title: 'scripting.ideas.title',
      category: 'app',
      run: () => ctx.ui.navigate('/scripting/ideas'),
    });
    ctx.commands.register({
      id: 'scripting.open',
      title: 'scripting.open',
      category: 'app',
      run: () => ctx.ui.navigate('/scripting'),
    });
    ctx.commands.register({
      id: 'scripting.apply',
      title: 'scripting.commands.apply',
      palette: false,
      remote: false,
      undoable: true,
      run: ({ steps }: { steps: Step[] }) => takeSteps(ctx, steps),
    });
    ctx.commands.register({
      id: 'scripting.run',
      title: 'scripting.commands.run',
      palette: false,
      description: `Runs a script on the open song, as one undo step; when something in it fails, nothing is changed. Returns what it printed and how many steps it took. ${LANGUAGE}`,
      params: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] },
      run: async (p: { code: string }) => {
        const { steps, output, play } = await runInSandbox(String(p?.code ?? ''), dataOf(ctx.project.get()));
        if (steps.length) {
          await run('scripting.apply', { steps });
        }
        if (play) {
          await run('song.stop');
          await run('song.seek', { seconds: 0 });
          await run('song.play');
        }
        return { output, steps: steps.length };
      },
    });
    ctx.glossary.registerTerm({ id: 'script', title: 'scripting.term.title', text: 'scripting.term.text' });
    ctx.ui.registerHomeTile({
      id: 'ideas',
      icon: '🎲',
      color: '#e54666',
      order: 63,
      title: 'scripting.ideas.title',
      description: 'scripting.ideas.tile',
      to: '/scripting/ideas',
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '📜',
      color: '#8e4ec6',
      order: 65,
      title: 'scripting.open',
      description: 'scripting.tile',
      to: '/scripting',
      modes: ['pro'],
    });
  },
};
