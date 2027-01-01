import { useEventListener } from '@vueuse/core';
import { API_VERSION, type Disposable, type Plugin, type Result } from '@/plugin-api';
import { defineAsyncComponent, watch } from 'vue';
import { createActivity } from './activity';
import { createApprovals, programOf } from './approvals';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { EVENTS, LIST, type BridgeRequest, type BridgeResponse } from './protocol';

/** For the program, which passes it on to the person at it. */
const NOT_APPROVED = {
  refused: (program: string) =>
    `The person at Tonwerk did not allow "${program}" to use it. They can change that on the page "Remote control" (/remote-api).`,
  unanswered: (program: string) =>
    `Tonwerk asked whether "${program}" may use it, and nobody answered. Allow it in the Tonwerk tab, then try again.`,
};

/** Listeners of the active plugin, removed when it is switched off. */
const stops: (() => void)[] = [];

/**
 * Remote control (MASTERPLAN 7.10): the tab side of the bridge. The dev server takes REST requests under `/api` and
 * hands them to the tab that said hello last – this plugin says hello on start, on focus and when the tab becomes
 * visible, runs each request as a command and sends the result back. Programs and agents thus change Tonwerk only
 * through its commands, with undo, and only once the person has allowed them (`approvals.ts`); listing the commands is
 * free, so that clients can connect. The panel (`/remote-api`) shows whether this tab receives them, every request it
 * ran, and the links to Swagger UI and the OpenAPI description. Development only: it needs the dev server's
 * WebSocket (`import.meta.hot`).
 */
export const remoteApiPlugin: Plugin = {
  manifest: {
    id: 'remote-api',
    name: 'remote-api.name',
    description: 'remote-api.description',
    icon,
    version: '1.3.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    for (const term of ['api', 'openApi', 'mcp']) {
      ctx.glossary.registerTerm({ id: term, title: `remote-api.terms.${term}.title`, text: `remote-api.terms.${term}.text` });
    }
    const activity = createActivity();
    const approvals = createApprovals(ctx.storage);
    const hot = import.meta.hot;
    const hello = () => hot?.send(EVENTS.hello, {});
    ctx.ui.registerRoute({
      path: '/remote-api',
      component: () => import('./RemoteView.vue'),
      props: { activity, approvals, hello, connected: !!hot },
    });
    ctx.commands.register({ id: 'remote-api.open', title: 'remote-api.open', category: 'app', run: () => ctx.ui.navigate('/remote-api') });
    if (!hot) {
      return;
    }

    const onRequest = async ({ id, command, params, caller }: BridgeRequest) => {
      const started = performance.now();
      const program = programOf(caller ?? '');
      const spec = ctx.commands.list().find((c) => c.id === command);
      let response: BridgeResponse;
      if (command === LIST) {
        response = { id, ok: true, value: ctx.commands.list() };
      } else if (spec?.remote === false) {
        response = { id, ok: false, error: { code: 'remote.notOffered', message: `"${command}" is not offered over the remote API.` } };
      } else {
        // an unknown command needs no question: it only gets its error
        const verdict = spec ? await approvals.check(program, spec.title, () => hot.send(EVENTS.asking, { id })) : 'allowed';
        response =
          verdict === 'allowed'
            ? answer(id, await ctx.commands.execute(command, params))
            : { id, ok: false, error: { code: 'remote.notApproved', message: NOT_APPROVED[verdict](program) } };
      }
      hot.send(EVENTS.response, response);
      // the MCP server reads the list for every tool call: only its tool calls are worth a line
      if (command === LIST && caller?.startsWith('mcp ')) {
        return;
      }
      activity.record({
        at: Date.now(),
        caller: caller ?? 'unknown',
        command: command === LIST ? 'GET /api/commands' : command,
        ok: response.ok,
        code: response.ok ? undefined : response.error.code,
        ms: Math.round(performance.now() - started),
      });
    };
    const onActive = ({ active }: { active: boolean }) => (activity.receiving.value = active);
    // there only while there is something to ask
    let dialog: Disposable | undefined;
    const showDialog = (asking: boolean) => {
      dialog?.dispose();
      dialog = asking
        ? ctx.ui.registerCornerItem({
            id: 'ask',
            component: defineAsyncComponent(() => import('./ApprovalDialog.vue')),
            props: { approvals },
          })
        : undefined;
    };
    hot.on(EVENTS.request, onRequest);
    hot.on(EVENTS.active, onActive);
    stops.push(
      approvals.close,
      watch(() => approvals.questions.length > 0, showDialog),
      () => hot.off(EVENTS.request, onRequest),
      () => hot.off(EVENTS.active, onActive),
      useEventListener(window, 'focus', hello),
      useEventListener(document, 'visibilitychange', () => document.visibilityState === 'visible' && hello()),
    );
    hello();
  },
  deactivate() {
    stops.splice(0).forEach((stop) => stop());
  },
};

/** A command's result as an answer; values that are no JSON (functions, cycles) become an error, not a crash. */
function answer(id: string, result: Result<unknown>): BridgeResponse {
  if (!result.ok) {
    return { id, ok: false, error: { code: result.error.code, message: result.error.message, params: result.error.params } };
  }
  try {
    return { id, ok: true, value: JSON.parse(JSON.stringify(result.value ?? null)) };
  } catch {
    return { id, ok: false, error: { code: 'remote.notJson', message: 'The command returned something that is not JSON.' } };
  }
}
