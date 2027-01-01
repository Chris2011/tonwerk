import { expect, test, type Page } from '@playwright/test';

// The AI assistant's wizard against a pretend Ollama (the requests to localhost:11434 are answered here).

const OLLAMA = 'http://localhost:11434';

/** Ollama with these models; a pull installs the model it names. */
async function fakeOllama(page: Page, models: string[]): Promise<void> {
  await page.route(`${OLLAMA}/v1/models`, (route) => route.fulfill({ json: { data: models.map((id) => ({ id })) } }));
  await page.route(`${OLLAMA}/api/tags`, (route) =>
    route.fulfill({ json: { models: models.map((name) => ({ name, details: { quantization_level: 'Q4_K_M' } })) } }),
  );
  await page.route(`${OLLAMA}/api/pull`, async (route) => {
    const { model } = route.request().postDataJSON() as { model: string };
    models.push(model);
    const lines = [{ status: 'pulling manifest' }, { status: 'pulling x', digest: 'x', total: 10, completed: 10 }, { status: 'success' }];
    await route.fulfill({ contentType: 'application/x-ndjson', body: lines.map((line) => JSON.stringify(line)).join('\n') });
  });
}

test('the wizard sets up Ollama: connection test, a recommended model installed with one click, saved at the end', async ({ page }) => {
  await fakeOllama(page, ['qwen3:8b', 'mistral:7b']);
  await page.goto('/ai-assistant');
  await page.getByTestId('ai-set-up').click();
  await expect(page.getByTestId('ai-wizard')).toBeVisible();
  await expect(page.getByTestId('ai-provider-ollama').getByRole('radio')).toBeChecked();

  await page.getByTestId('ai-next').click();
  await expect(page.getByTestId('ai-base-url')).toHaveValue(`${OLLAMA}/v1`);
  await page.getByTestId('ai-test').click();
  await expect(page.getByTestId('ai-connected')).toContainText('2');

  // the installed preset is chosen by itself; another model is listed on its own
  await page.getByTestId('ai-next').click();
  await expect(page.getByTestId('ai-preset-qwen3:8b').getByRole('radio')).toBeChecked();
  await expect(page.getByRole('button', { name: /mistral:7b/ })).toBeVisible();
  await page.getByTestId('ai-install-qwen2.5:3b').click();
  await expect(page.getByTestId('ai-preset-qwen2.5:3b').getByRole('radio')).toBeChecked();
  await expect(page.getByTestId('ai-model')).toHaveValue('qwen2.5:3b');

  await page.getByTestId('ai-next').click();
  await expect(page.getByTestId('ai-wizard-done')).toContainText('qwen2.5:3b');
  await page.getByTestId('ai-start').click();
  await expect(page.getByTestId('ai-chat')).toContainText('qwen2.5:3b');
  await page.reload();
  await expect(page.getByTestId('ai-chat')).toContainText('qwen2.5:3b');
});

test('the wizard says when the AI server cannot be reached, and keeps the old settings when closed', async ({ page }) => {
  await page.route(`${OLLAMA}/**`, (route) => route.abort());
  await page.goto('/ai-assistant');
  await page.getByTestId('ai-set-up').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-test').click();
  await expect(page.getByTestId('ai-error')).toContainText('OLLAMA_ORIGINS');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ai-wizard')).toBeHidden();
  await expect(page.getByTestId('ai-set-up')).toBeVisible();
});

test('the chat streams an answer with its thoughts folded, keeps the chat and finds it again in the history', async ({ page }) => {
  await fakeOllama(page, ['qwen3:8b']);
  const asked: { role: string; content: string }[][] = [];
  await page.route(`${OLLAMA}/api/chat`, async (route) => {
    asked.push((route.request().postDataJSON() as { messages: { role: string; content: string }[] }).messages);
    const lines = [
      { message: { content: '', thinking: 'C major has C, D, E, F, G, A, B.' } },
      { message: { content: 'C, F and G' } },
      { message: { content: ' – plus Am, Dm and Em.' }, done: true },
    ];
    await route.fulfill({ contentType: 'application/x-ndjson', body: lines.map((line) => JSON.stringify(line)).join('\n') });
  });
  await page.goto('/ai-assistant');
  await page.getByTestId('ai-set-up').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-start').click();

  await page.getByRole('button', { name: 'Which chords fit in C major?' }).click();
  await expect(page.getByTestId('ai-answer-text')).toHaveText('C, F and G – plus Am, Dm and Em.');
  await expect(page.getByTestId('ai-answer')).toContainText('Thoughts');
  // the model is told who it is and answers in the app's language
  expect(asked[0]![0]).toMatchObject({ role: 'system', content: expect.stringContaining('Answer in English') });
  // the help's texts on the question may come in between, as more system messages
  expect(asked[0]!.at(-1)).toEqual({ role: 'user', content: 'Which chords fit in C major?' });

  // the second question comes with the first and its answer
  await page.getByTestId('ai-input').fill('And in G?');
  await page.getByTestId('ai-input').press('Enter');
  await expect(page.getByTestId('ai-answer')).toHaveCount(2);
  expect(asked[1]!.map((m) => m.role).filter((role) => role !== 'system')).toEqual(['user', 'assistant', 'user']);

  await page.getByTestId('ai-new-chat').click();
  await expect(page.getByTestId('ai-answer')).toHaveCount(0);
  await page.reload();
  await page.getByTestId('ai-history-toggle').click();
  await expect(page.getByTestId('ai-history')).toContainText('Which chords fit in C major?');
  await page.getByTestId('ai-history-open').click();
  await expect(page.getByTestId('ai-answer')).toHaveCount(2);

  await page.getByTestId('ai-history-toggle').click();
  await page.getByTestId('ai-clear-history').click();
  await page.getByTestId('ai-clear-confirm').click();
  await expect(page.getByTestId('ai-history')).toContainText('No chats yet.');
});

test('the assistant proposes a change, runs it on a yes as one undo step, and undoes it from the chat', async ({ page }) => {
  await fakeOllama(page, ['qwen3:8b']);
  const answers = [
    [
      {
        message: {
          content: 'I will rename it.',
          tool_calls: [{ function: { name: 'project_rename', arguments: { title: 'Blues in A' } } }],
        },
      },
    ],
    [{ message: { content: 'The project is called Blues in A now.' } }],
  ];
  const sent: { tools?: { function: { name: string } }[]; messages: { role: string }[] }[] = [];
  await page.route(`${OLLAMA}/api/chat`, async (route) => {
    sent.push(route.request().postDataJSON());
    const lines = answers.shift()!;
    await route.fulfill({ contentType: 'application/x-ndjson', body: lines.map((line) => JSON.stringify(line)).join('\n') });
  });
  await page.goto('/ai-assistant');
  await page.getByTestId('ai-set-up').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-start').click();

  await page.getByTestId('ai-input').fill('Call the project Blues in A');
  await page.getByTestId('ai-input').press('Enter');
  const actions = page.getByTestId('ai-actions');
  await expect(actions).toContainText('The assistant wants to do this:');
  await expect(actions).toContainText('Rename project');
  await expect(actions).toContainText('title: "Blues in A"');
  // the commands are offered as tools, those for programs only
  expect(sent[0]!.tools!.map((tool) => tool.function.name)).toContain('project_rename');
  expect(sent[0]!.tools!.map((tool) => tool.function.name)).not.toContain('library_add');

  await page.getByTestId('ai-run').click();
  await expect(page.getByTestId('ai-answer').last()).toContainText('The project is called Blues in A now.');
  await expect(page.getByTestId('ai-action')).toContainText('done');
  expect(sent[1]!.messages.at(-1)).toMatchObject({ role: 'tool' });

  await page.getByTestId('ai-undo').click();
  await expect(actions).toContainText('Undone.');
  await expect(page.getByTestId('ai-undo')).toHaveCount(0);
});

test('acceptance: "make me a rock beat" is heard first, then goes into the song on a yes', async ({ page }) => {
  await fakeOllama(page, ['qwen3:8b']);
  const beat = (text: string) => [
    { message: { content: '', tool_calls: [{ function: { name: 'live-coding_add', arguments: { text, bars: 2 } } }] } },
  ];
  const rock = 'tempo: 120\ndrums: kick r kick kick\ndrums: r snare r snare\ndrums: hihat*8';
  // a mistake at first: the model hears of it, the person is not asked
  const answers = [beat('drums: kick boing'), beat(rock), [{ message: { content: 'A rock beat with 120 BPM.' } }]];
  const sent: { tools: { function: { name: string } }[]; messages: { role: string; content: string }[] }[] = [];
  await page.route(`${OLLAMA}/api/chat`, async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({
      contentType: 'application/x-ndjson',
      body: answers
        .shift()!
        .map((line) => JSON.stringify(line))
        .join('\n'),
    });
  });
  await page.goto('/ai-assistant');
  await page.getByTestId('ai-set-up').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-start').click();

  await page.getByRole('button', { name: 'Make me a rock beat' }).click();
  const proposal = page.getByTestId('ai-answer').last();
  await expect(proposal.locator('pre')).toContainText('drums: hihat*8');
  expect(sent[1]!.messages.at(-1)!.content).toContain('live-coding.unreadable');
  // few enough tools for a small model, and a way to the others
  expect(sent[0]!.tools.length).toBeLessThan(16);
  expect(sent[0]!.tools.map((tool) => tool.function.name)).toContain('find_tools');

  await proposal.getByTestId('ai-listen').click();
  await expect(proposal.getByTestId('ai-listen')).toHaveText('■ Stop');
  await proposal.getByTestId('ai-run').click();
  await expect(page.getByTestId('ai-answer').last()).toContainText('A rock beat with 120 BPM.');
  await expect(page.getByTestId('ai-listen')).toHaveCount(0);
  await page.getByTestId('ai-studio').click();
  await expect(page.getByTestId('studio-track')).toHaveCount(1);
});

test('a whole song from a sentence is played by the band, is changed, and spares music of one’s own', async ({ page }) => {
  await fakeOllama(page, ['qwen3:8b']);
  const call = (name: string, args: object) => ({ message: { content: '', tool_calls: [{ function: { name, arguments: args } }] } });
  const song = (parts: string) => call('session-players_song', { title: 'Rain', style: 'rock', parts });
  const done = { message: { content: 'Done.' } };
  const answers = [
    call('live-coding_add', { text: 'flute: c d e f' }),
    done,
    song('Intro (2, keys): Em | D\\nVerse (4): G | D\\nIntro'),
    done,
    song('Verse (4): Am | F'),
    done,
  ];
  await page.route(`${OLLAMA}/api/chat`, (route) =>
    route.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify(answers.shift()) }),
  );
  await page.goto('/ai-assistant');
  await page.getByTestId('ai-set-up').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-start').click();

  const ask = async (question: string) => {
    await page.getByTestId('ai-input').fill(question);
    await page.getByTestId('ai-input').press('Enter');
    await page.getByTestId('ai-run').click();
    await expect(page.getByTestId('ai-answer').last()).toContainText('Done.');
  };
  // no song of the band: it is not written over
  await ask('A tune');
  const actions = page.getByTestId('ai-actions').last();
  await ask('Write me a whole pop song');
  await expect(actions.locator('pre')).toContainText('Verse (4): G | D');
  await actions.getByTestId('ai-listen').click();
  await expect(actions.getByTestId('ai-listen')).toHaveText('■ Stop');
  await actions.getByTestId('ai-listen').click();

  await ask('Only a verse, please');
  await page.getByTestId('ai-studio').click();
  await expect(page.getByTestId('studio-track')).toHaveCount(3);
  await expect(page.getByTestId('studio-part')).toHaveCount(1);
  await page.getByRole('link', { name: 'Your songs' }).click();
  await expect(page.getByTestId('studio-open')).toHaveCount(2);
});

test('the model search finds a GGUF model on Hugging Face, downloads it with Ollama and chats with it', async ({ page }) => {
  const models = ['qwen3:8b'];
  await fakeOllama(page, models);
  await page.route('https://huggingface.co/api/models?**', (route) =>
    route.fulfill({
      json: [
        { id: 'someone/Big-70B-GGUF', downloads: 10 },
        { id: 'Qwen/Qwen2.5-0.5B-Instruct-GGUF', author: 'Qwen', downloads: 5, pipeline_tag: 'text-generation' },
      ],
    }),
  );
  await page.route('https://huggingface.co/api/models/Qwen/Qwen2.5-0.5B-Instruct-GGUF?blobs=true', (route) =>
    route.fulfill({
      json: {
        siblings: [
          { rfilename: 'qwen2.5-0.5b-instruct-q4_k_m.gguf', size: 4.9e8 },
          { rfilename: 'qwen2.5-0.5b-instruct-q8_0.gguf', size: 6.8e8 },
        ],
        gguf: { total: 4.9e8, context_length: 32768, architecture: 'qwen2' },
      },
    }),
  );
  await page.goto('/ai-assistant');
  await page.getByTestId('ai-set-up').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-start').click();

  await page.getByTestId('ai-search-open').click();
  // "small only" hides the 70B model
  await expect(page.getByTestId('ai-search-result')).toHaveCount(1);
  await expect(page.getByTestId('ai-search-result')).toContainText('Qwen2.5-0.5B-Instruct-GGUF');
  await expect(page.getByTestId('ai-search-result')).toContainText('✓ official');
  await page.getByTestId('ai-search-result').click();
  await expect(page.getByTestId('ai-search-quant')).toHaveCount(2);
  await expect(page.getByTestId('ai-search-files')).toContainText('Context: 32.8K tokens');

  await page.getByTestId('ai-search-download').first().click();
  await expect(page.getByTestId('ai-search-use')).toBeVisible();
  expect(models).toContain('hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M');
  await page.getByTestId('ai-search-use').click();
  await expect(page.getByTestId('ai-search')).toBeHidden();
  await expect(page.getByTestId('ai-chat')).toContainText('hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M');
});

test('Taktilo hands a question to the assistant, whose answer names its sources from the help', async ({ page }) => {
  await fakeOllama(page, ['qwen3:8b']);
  const asked: { role: string; content: string }[][] = [];
  await page.route(`${OLLAMA}/api/chat`, async (route) => {
    asked.push((route.request().postDataJSON() as { messages: { role: string; content: string }[] }).messages);
    await route.fulfill({
      contentType: 'application/x-ndjson',
      body: JSON.stringify({ message: { content: 'Open the tuner.' }, done: true }),
    });
  });
  await page.goto('/ai-assistant');
  await page.getByTestId('ai-set-up').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-start').click();
  await expect(page.getByTestId('ai-chat')).toBeVisible();

  // within the app: a reload right away could come before the settings are saved
  await page.getByTestId('nav-home').click();
  await page.getByTestId('taktilo-button').click();
  await page.getByTestId('taktilo-question').fill('How do I tune my guitar?');
  await page.getByTestId('taktilo-question').press('Enter');
  await expect(page).toHaveURL(/\/ai-assistant$/);
  await expect(page.getByTestId('ai-answer-text')).toHaveText('Open the tuner.');
  await expect(page.getByTestId('ai-sources')).toContainText('FAQ');
  expect(asked[0]![1]).toMatchObject({ role: 'system', content: expect.stringContaining("Tonwerk's help on this question") });
});
