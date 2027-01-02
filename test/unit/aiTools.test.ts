import { afterEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';
import { AppError, type CommandInfo } from '@/plugin-api';
import { readProgram } from '@/plugins/builtin/live-coding/program';
import { createConversation, type Actions } from '../../plugins/ai-assistant/src/conversation';
import { createHistory } from '../../plugins/ai-assistant/src/history';
import { DEFAULT_CONFIG } from '../../plugins/ai-assistant/src/providers';
import {
  CHORDS,
  createTools,
  FIND,
  findCommands,
  isChange,
  PATTERNS,
  SONG,
  TUNE,
  tidyPatterns,
  tidySong,
} from '../../plugins/ai-assistant/src/tools';

const command = (id: string, description = '', more: Partial<CommandInfo> = {}): CommandInfo => ({
  id,
  title: id,
  description,
  remote: true,
  readOnly: false,
  undoable: false,
  enabled: true,
  ...more,
});
const COMMANDS = [
  command(PATTERNS, 'Writes patterns into the open song'),
  command(SONG, 'Writes a whole song'),
  command(TUNE, 'Writes a tune for words'),
  command(CHORDS, 'Finds chords for the notes'),
  command('metronome-ui.setTempo', 'Sets the tempo of the metronome'),
  command('library.openSong', 'Opens a song of the library'),
  command('project.exportFile', 'Gives the open song as a file'),
  command('secret.thing', 'Metronome tempo', { remote: false }),
  ...Array.from({ length: 30 }, (_, i) => command(`other.thing${i}`, 'Something else')),
];

afterEach(() => vi.unstubAllGlobals());

describe('the tools of the AI assistant', () => {
  it('finds commands by what they do', () => {
    const find = (query: string) => findCommands(query, COMMANDS)[0]?.id;
    expect(find('metronome tempo')).toBe('metronome-ui.setTempo');
    expect(find('open song')).toBe('library.openSong');
    expect(find('export a file')).toBe('project.exportFile');
    expect(find('coffee')).toBeUndefined();
  });

  it('offers few tools, and those it has looked up', () => {
    const tools = createTools(() => COMMANDS);
    const names = () => tools.offer().specs.map((s) => s.name);
    expect(names()).toEqual(['live-coding_add', 'session-players_song', 'songwriting_tune', 'songwriting_chords', FIND]);
    expect(tools.find('metronome tempo')).toContain('metronome-ui_setTempo: Sets the tempo');
    expect(tools.find('metronome tempo')).not.toContain('secret');
    expect(names()).toContain('metronome-ui_setTempo');
    for (let i = 0; i < 30; i++) {
      tools.find(`thing${i}`);
    }
    expect(names().length).toBeLessThan(18);
    tools.forget();
    expect(names()).toEqual(['live-coding_add', 'session-players_song', 'songwriting_tune', 'songwriting_chords', FIND]);
  });
});

describe('music from the AI assistant', () => {
  type Call = { name: string; arguments: object };
  /** A model that answers with these tool calls, one answer after the other, then in words. */
  async function setUp(answers: Call[][]) {
    const ran: string[] = [];
    const heard: string[] = [];
    const actions: Actions = {
      list: () => COMMANDS,
      run: async (calls) => calls.map((c) => (ran.push(c.command), { ok: true as const, value: undefined })),
      fingerprint: () => String(ran.length),
      undo: async () => {},
      check: async ({ arguments: { text } }) =>
        text === 'bad' ? new AppError('live-coding.unreadable', 'Line 1: what?', { line: 1 }) : undefined,
      canUndo: () => true,
      listen: async (music) => (heard.push(String(music?.text)), { ok: true, value: undefined }),
      silence: async () => void heard.push('silence'),
      help: () => [],
    };
    const sent: { messages: { role: string; content: string }[] }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        sent.push(JSON.parse(init.body as string));
        const calls = answers.shift();
        return new Response(
          JSON.stringify({
            message: calls ? { content: '', tool_calls: calls.map((c) => ({ function: c })) } : { content: 'Done.' },
          }),
        );
      }),
    );
    const history = createHistory({
      get: async <T>(_: string, d: T) => d,
      set: async () => {},
      delete: async () => {},
      keys: async () => [],
    });
    await history.loaded;
    const config = shallowRef({ ...DEFAULT_CONFIG, model: 'm', configured: true });
    const conversation = createConversation(config, history, () => 'en', actions);
    return { conversation, turns: () => history.current().turns, sent, ran, heard };
  }
  const write = (text: string) => ({ name: 'live-coding_add', arguments: { text } });

  it('reads music the way small models write it, and leaves good music alone', () => {
    const odd =
      'tempo: 120\\n\n(drums: kick r snare r | kick(3,8) r)\n(drums: hihat*8)\n- `bass: a2 a2 e2 f#2 | (c e)`\n"guitar: "Am" [a b]"\n synth: c .fast 2';
    const tidy = tidyPatterns({ text: odd });
    expect(tidy.split('\n')).toEqual([
      'tempo: 120',
      'drums: kick r snare r | kick(3,8) r',
      'drums: hihat*8',
      'bass: a a e f# | (c e)',
      'guitar: "Am" [a b]',
      'synth: c .fast 2',
    ]);
    expect(readProgram(tidy).problems).toEqual([]);
    const good = 'drums: kick hihat snare hihat // four\npiano: (c e g) "G7" <a b> .every 4 reverse';
    expect(tidyPatterns({ text: good })).toBe(good);
    expect(tidyPatterns({ text: 'percussion: kick', tempo: 95 })).toBe('tempo: 95\ndrums: kick');
  });

  it('reads a song the way small models send it', () => {
    const song = { style: 'rock', tempo: 96, parts: 'Verse (8): G | D\nChorus: C' };
    expect(tidySong({ style: 'rock', tempo: '96', title: '', key: null, parts: 'Verse (8): G | D\\nChorus: C' })).toEqual(song);
    expect(tidySong({ ...song, parts: ['Verse (8): G | D', 'Chorus: C'] })).toEqual(song);
  });

  it('writes a song on a yes, which then can be heard', async () => {
    const { conversation, turns, ran, heard } = await setUp([[{ name: 'session-players_song', arguments: { parts: 'Verse: C' } }]]);
    await conversation.send('A song');
    const turn = turns()[1]!;
    expect(ran).toEqual([]);
    await conversation.confirm(turn);
    expect(ran).toEqual([SONG]);
    // what it wrote is in the song now: that is played, not the arguments
    await conversation.listen(turn.actions![0]!);
    expect(heard).toEqual(['undefined']);
    await conversation.send('Louder');
    expect(heard).toEqual(['undefined', 'silence']);
  });

  it('gives words for a tune on as lines, after the song they are for', async () => {
    const answer = [
      { name: 'session-players_song', arguments: { parts: 'Verse: C' } },
      { name: 'songwriting_tune', arguments: { words: ['[Verse]', 'Rain is falling'], mood: null } },
    ];
    const { conversation, turns, ran, heard } = await setUp([answer]);
    await conversation.send('A song about rain');
    const turn = turns()[1]!;
    expect(turn.actions![1]!.arguments).toEqual({ words: '[Verse]\nRain is falling' });
    await conversation.confirm(turn);
    expect(ran).toEqual([SONG, TUNE]);
    await conversation.listen(turn.actions![1]!);
    expect(heard).toEqual(['undefined']);
  });

  it('leaves out the id of a track the model made up, not one it has looked up', async () => {
    const chords = { name: 'songwriting_chords', arguments: { trackId: 'piano', each: 1 } };
    const { conversation, turns } = await setUp([[chords], [], [chords]]);
    await conversation.send('Chords for my tune');
    expect(turns()[1]!.actions![0]!.arguments).toEqual({ each: 1 });
    await conversation.confirm(turns()[1]!);
    turns()[1]!.actions![0]!.result = '{"tracks":[{"id":"piano"}]}';
    await conversation.send('Others');
    expect(turns().at(-1)!.actions![0]!.arguments).toEqual({ trackId: 'piano', each: 1 });
  });

  it('takes patterns with the same parts for a change, others for more', async () => {
    const beat = 'tempo: 120\ndrums: kick\nbass: c';
    expect(isChange(beat, 'Drums: snare\nBass: d')).toBe(true);
    expect(isChange(beat, 'drums: kick')).toBe(true);
    expect(isChange(beat, 'drums: kick\nbass: c\npiano: e')).toBe(true);
    expect(isChange(beat, 'flute: c')).toBe(false);
    expect(isChange(beat, 'flute: c\nbass: c')).toBe(false);
    const { conversation, turns } = await setUp([[write(beat)]]);
    await conversation.send('A beat');
    expect(turns()[1]!.actions![0]!.arguments).toEqual({ text: beat });
    await conversation.confirm(turns()[1]!);
    vi.stubGlobal(
      'fetch',
      async () => new Response(JSON.stringify({ message: { content: '', tool_calls: [{ function: write('drums: snare') }] } })),
    );
    await conversation.send('Another one');
    expect(turns().at(-1)!.actions![0]!.arguments).toEqual({ text: 'drums: snare', again: true });
  });

  it('tells a model that sends the same song again, once', async () => {
    const song = (tempo: number) => ({ name: 'session-players_song', arguments: { parts: 'Verse: C | G', tempo } });
    const { conversation, turns, sent } = await setUp([[song(100)]]);
    await conversation.send('A song');
    await conversation.confirm(turns()[1]!);
    vi.mocked(fetch).mockClear();
    const answers = [song(140), song(140)];
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
      sent.push(JSON.parse(init.body as string));
      return new Response(JSON.stringify({ message: { content: '', tool_calls: [{ function: answers.shift() }] } }));
    });
    await conversation.send('Other chords');
    expect(sent.at(-1)!.messages.at(-1)!.content).toContain('nothing is changed');
    expect(turns().at(-1)).toMatchObject({ status: 'waiting', actions: [{ state: 'proposed' }] });
  });

  it('sends unreadable music back to the model before the person is asked', async () => {
    const { conversation, turns, sent, ran } = await setUp([[write('bad')], [write('drums: kick')]]);
    await conversation.send('A beat');
    expect(turns().map((t) => t.status)).toEqual([undefined, 'done', 'waiting']);
    expect(turns()[1]!.actions![0]).toMatchObject({ state: 'failed', error: { code: 'live-coding.unreadable' } });
    expect(sent[1]!.messages.at(-1)).toMatchObject({
      role: 'tool',
      content: expect.stringMatching(/^Failed – live-coding.unreadable: Line 1: what\?. Each line is/),
    });
    expect(ran).toEqual([]);
    // the example in the model's instructions is music Tonwerk can read
    const example = sent[0]!.messages[0]!.content.split('\n').filter((l) => /^(tempo|drums|bass|piano):/.test(l));
    expect(example.length).toBeGreaterThan(3);
    expect(readProgram(example.join('\n')).problems).toEqual([]);
  });

  it('asks once: with one part unreadable none is proposed, and line ends written as signs are read', async () => {
    const { conversation, turns } = await setUp([
      [{ name: 'metronome-ui_setTempo', arguments: { bpm: 90 } }, write('bad')],
      [write('tempo: 90\\ndrums: kick')],
    ]);
    await conversation.send('A beat');
    expect(turns()[1]!.actions!.map((a) => a.state)).toEqual(['failed', 'failed']);
    expect(turns()[2]).toMatchObject({ status: 'waiting', actions: [{ arguments: { text: 'tempo: 90\ndrums: kick' } }] });
  });

  it('plays it before the yes, and stops for the answer', async () => {
    const { conversation, turns, ran, heard } = await setUp([[write('drums: kick')]]);
    await conversation.send('A beat');
    const [action] = turns()[1]!.actions!;
    await conversation.listen(action!);
    expect(conversation.heard.value).toBe(action!.id);
    await conversation.confirm(turns()[1]!);
    expect(heard).toEqual(['drums: kick', 'silence']);
    expect(conversation.heard.value).toBeUndefined();
    expect(ran).toEqual([PATTERNS]);
    expect(turns().at(-1)!.text).toBe('Done.');
  });

  it('says so when the model answers nothing', async () => {
    const { conversation, turns } = await setUp([[]]);
    await conversation.send('A beat');
    expect(turns()[1]).toMatchObject({ status: 'error', error: { code: 'ai-assistant.empty' } });
  });

  it('looks a tool up and uses it', async () => {
    const { conversation, turns } = await setUp([
      [{ name: FIND, arguments: { query: 'metronome tempo' } }],
      [{ name: 'metronome-ui_setTempo', arguments: { bpm: 90 } }],
    ]);
    await conversation.send('Metronome to 90');
    expect(turns()[1]!.actions![0]).toMatchObject({ command: FIND, state: 'done' });
    expect(turns()[2]).toMatchObject({ status: 'waiting', actions: [{ command: 'metronome-ui.setTempo' }] });
  });
});
