# Changelog – AI assistant

The plugin `ai-assistant`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.5.0] – Unreleased

### Added

- **“Make my song easier to play”:** an easier key, plain chords, fewer notes. **Listen** once it is done. It needs Tonwerk 0.43.0.

## [1.4.0] – 2027-01-02

### Added

- **Chords for your tune, a tune for your words:** “Find chords for my tune”, “A tune for these words: …”, or “A song with words about
  the sea”, and the model writes the words. **Listen** once it is in the song. It needs Tonwerk 0.42.0.

## [1.3.0] – 2027-01-01

### Added

- **A whole song from a sentence:** “Write me a whole pop song” gives parts with chords, played by the band. **Listen** once it is in.
  Music of your own is never touched: then a new song begins.
- **Change it by asking:** “faster”, “other chords in the chorus”, “no hi-hat”. What was written before is replaced.
- A model that sends the same music again instead of changing it is told so.

### Fixed

- A new song begun by the assistant no longer offers an **Undo** that does nothing.

## [1.2.0] – 2027-01-01

### Added

- **Music from a sentence:** “Make me a rock beat” gives a beat as text. **Listen** plays it, with your song if one is open, before you
  let it in; then **Open the studio** or **Undo**.
- Music that cannot be read goes back to the model before you are asked.
- **Think longer**, a switch in the chat (Ollama): off, models such as Qwen3 answer several times faster.
- The model looks up the commands it needs, rather than getting all at once.

### Fixed

- A model that repeats itself without an end is stopped, and an empty answer is told (Ollama).
- Models on computers without a graphics card answer again: all of Tonwerk's commands together were more than they can keep in mind.

## [1.1.1] – 2026-12-08

### Changed

- An icon of its own, on the plugins page and in the plugin portal.
- A plugin package of its own (`plugins/ai-assistant/`, ADR-006). Installed from the plugin portal – the app no
  longer ships it; the dev server's proxy for local AI servers without CORS stays in the app.

## [1.1.0] – 2026-12-02 · Tonwerk 0.3.0

### Added

- A guide in the help: “Set up the AI assistant”.
- Answers in the FAQ (privacy, slow answers, changes in Tonwerk).
- Chat with the model: answers stream in with a clock; thoughts of thinking models (Qwen3 …) are folded away; Stop
  ends an answer; the model knows it is Tonwerk's music assistant and answers in the app's language, with the last
  messages as context. Earlier chats are kept on this computer, grouped by day and searchable; open, delete one, or
  delete all after asking.
- The assistant can use Tonwerk's commands (the same as the remote API offers): it shows what it wants to do with
  the arguments, and runs it only after "Run" – all commands of one answer as one undo step, which "Undo" in the
  chat takes back while nothing else changed the project since. Commands that only read (the open project, the
  library) run without asking. The results go back to the model, which then answers.
- Model search on Hugging Face ("Find models" in the chat): GGUF models with size, official makers first, sort and
  quick searches, "small only"; an opened model lists its files per quantization with size and how fast it runs
  without a graphics card. Download through Ollama with progress (it goes on when the search is closed), then "Use".
  Only the search goes to the internet.
- Answers from Tonwerk's own help: each question goes to the model with the best matching help texts (FAQ, glossary,
  guides, commands); for questions about Tonwerk it answers from them, and the answer lists them as its sources (FAQ
  answers and glossary terms open).
- Others can ask it too (`ai-assistant.ask`): Taktilo hands questions over.

### Fixed

- Set-up wizard: "Next" and "Back" wait while the connection is tested – a second "Next" in that moment no longer
  lands on the same step again.

## [1.0.0] – 2026-11-29 · Tonwerk 0.2.0

### Added

- A local AI model of your own: Ollama, LM Studio, a LiteLLM proxy or any OpenAI-compatible server – everything stays
  on this computer.
- Set-up wizard in four steps: the provider; the connection (how to start the server, address, key, connection
  test); the model (recommended models with quantization and size, installed with one click through Ollama with
  progress, speed and time left; other installed models; or a name typed in); done. Saved only at the end, or – once
  set up – applied from any step.
- While developing, the dev server forwards requests to servers without CORS headers (`/__ai_proxy`).
