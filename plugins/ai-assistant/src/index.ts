import { API_VERSION, persisted, type Plugin, type PluginContext, type Result } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { createConversation, type Actions } from './conversation';
import { createHistory } from './history';
import { DEFAULT_CONFIG, cancelDownload, downloads, normalizeConfig } from './providers';
import { PATTERNS, SONG } from './tools';

const NEW = 'project.new';

/** What to undo when the plugin is switched off. */
const stops: (() => void)[] = [];

/** FNV-1a: a short fingerprint of a text (the project), so the chat need not keep a copy of it. */
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return `${text.length}:${(hash >>> 0).toString(36)}`;
}

/**
 * What the assistant may do: Tonwerk's commands. The commands of one answer run inside `ai-assistant.apply`, an
 * undoable command – nested undo steps merge, so they are one step ("Changes by the AI assistant").
 */
function actionsOf(ctx: PluginContext): Actions {
  type Call = { command: string; arguments: Record<string, unknown> };
  ctx.commands.register<Call[], Result<unknown>[]>({
    id: 'ai-assistant.apply',
    title: 'ai-assistant.undoLabel',
    palette: false,
    remote: false,
    undoable: true,
    run: async (calls) => {
      const results: Result<unknown>[] = [];
      for (const call of calls) {
        // a command without parameters gets none – models send {} for "no arguments"
        results.push(await ctx.commands.execute(call.command, Object.keys(call.arguments).length ? call.arguments : undefined));
      }
      return results;
    },
  });
  return {
    list: () => ctx.commands.list(),
    async run(calls) {
      const rest = [...calls];
      const begun: Result<unknown>[] = [];
      // a new song cannot be undone: it is begun before the step
      while (rest[0]?.command === NEW && !begun.some((r) => !r.ok)) {
        begun.push(await ctx.commands.execute(NEW, rest.shift()!.arguments));
      }
      const song = rest.find((c) => c.command === SONG)?.arguments;
      const fits = song && (await ctx.commands.execute<{ begin: boolean }>('session-players.checkSong', song));
      const own = fits?.ok && fits.value.begin ? await ctx.commands.execute(NEW, {}) : undefined;
      const failed = [...begun, own].find((r) => r && !r.ok);
      if (failed) {
        return [...begun, ...rest.map(() => failed)];
      }
      const done = await ctx.commands.execute<Result<unknown>[]>('ai-assistant.apply', rest);
      return [...begun, ...(done.ok ? done.value : rest.map((): Result<unknown> => done))];
    },
    fingerprint: () => fingerprint(JSON.stringify(ctx.project.get())),
    undo: async () => void (await ctx.commands.execute('edit.undo')),
    canUndo: () => ctx.commands.list().some((c) => c.id === 'edit.undo' && c.enabled),
    async check({ command, arguments: args }) {
      const check = { [PATTERNS]: 'live-coding.check', [SONG]: 'session-players.checkSong' }[command];
      const result = check && (await ctx.commands.execute(check, args));
      return !result || result.ok ? undefined : result.error;
    },
    async listen(music, ended) {
      if (music) {
        const withSong = !music.again && ctx.project.get().tracks.length > 0;
        return ctx.commands.execute('live-coding.play', { text: music.text, withSong });
      }
      const { song } = ctx.services.get('audio');
      song.seek(0);
      const result = await ctx.commands.execute('song.play', {});
      const watching = song.changed.on(() => {
        if (!song.playing) {
          watching.dispose();
          ended();
        }
      });
      return result;
    },
    silence: async () => {
      await ctx.commands.execute('live-coding.stop');
      await ctx.commands.execute('song.stop');
    },
    help: (question, limit) => ctx.help.search(question, limit),
  };
}

/**
 * The AI assistant (MASTERPLAN 7.10): a local model of your own – Ollama, LM Studio, a LiteLLM proxy or any
 * OpenAI-compatible server – set up with a wizard (provider, connection test, model with one-click install through
 * Ollama) – and a chat with it: answers stream in (thoughts of thinking models folded), earlier chats are kept and
 * searchable. The model may use Tonwerk's commands as tools; changes wait for the user's yes and are one undo step.
 * Everything stays on this computer.
 */
export const aiAssistantPlugin: Plugin = {
  manifest: {
    id: 'ai-assistant',
    name: 'ai-assistant.name',
    description: 'ai-assistant.description',
    icon,
    version: '1.5.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.help.registerGuide({
      id: 'ai-assistant.setUp',
      title: 'ai-assistant.guides.setUp.title',
      steps: [
        {
          route: '/ai-assistant',
          target: '[data-tour="ai-set-up"]',
          title: 'ai-assistant.guides.setUp.start.title',
          text: 'ai-assistant.guides.setUp.start.text',
        },
        { title: 'ai-assistant.guides.setUp.wizard.title', text: 'ai-assistant.guides.setUp.wizard.text' },
      ],
    });
    for (const id of ['local', 'slow', 'actions']) {
      ctx.help.registerFaq({
        id: `ai-assistant.${id}`,
        question: `ai-assistant.faq.${id}.question`,
        answer: `ai-assistant.faq.${id}.answer`,
      });
    }
    for (const term of ['aiModel', 'quantization', 'gguf']) {
      ctx.glossary.registerTerm({ id: term, title: `ai-assistant.terms.${term}.title`, text: `ai-assistant.terms.${term}.text` });
    }
    const config = persisted(ctx.storage, 'config', DEFAULT_CONFIG, normalizeConfig);
    const history = createHistory(ctx.storage);
    const conversation = createConversation(config, history, () => ctx.i18n.locale(), actionsOf(ctx));
    stops.push(conversation.stop, () => void conversation.silence(), history.dispose);
    ctx.ui.registerRoute({
      path: '/ai-assistant',
      component: () => import('./AssistantView.vue'),
      props: { config, history, conversation },
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '✨',
      color: '#3e63dd',
      order: 80,
      title: 'ai-assistant.tile.title',
      description: 'ai-assistant.tile.text',
      to: '/ai-assistant',
    });
    ctx.commands.register({
      id: 'ai-assistant.open',
      title: 'ai-assistant.open',
      category: 'app',
      run: () => ctx.ui.navigate('/ai-assistant'),
    });
    // for others too (Taktilo): ask in the chat; the answer streams in there, with its sources and any changes to confirm
    ctx.commands.register<{ question: string }, void>({
      id: 'ai-assistant.ask',
      title: 'ai-assistant.ask',
      palette: false,
      remote: false,
      description: 'Asks the AI assistant a question in its chat.',
      params: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'] },
      when: () => config.value.configured && !conversation.busy.value,
      run: async (p) => {
        await ctx.ui.navigate('/ai-assistant');
        void conversation.send(p.question);
      },
    });
  },
  deactivate() {
    // switched off while working: stop the answer, the saving and the downloads
    stops.splice(0).forEach((stop) => stop());
    Object.keys(downloads).forEach(cancelDownload);
  },
};

/** A package's plugin is its default export. */
export default aiAssistantPlugin;
