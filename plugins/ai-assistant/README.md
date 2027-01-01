# AI assistant

![The AI assistant before it is set up: a wizard connects your own local model](../../docs/screenshots/ai-assistant.png)

Chat about music with an AI model of your own that runs on your computer (Ollama, LM Studio …) – a wizard sets it
up. It answers from Tonwerk's help, and it can act in Tonwerk too: it asks before it changes anything. Everything
stays on this computer.

## Music from a sentence

Write “Make me a rock beat” or “A bass line in A minor, 100 BPM”. The assistant shows what it would write, as in
[Music from text](../../src/plugins/builtin/live-coding/README.md). **Listen** plays it over and over, together with your song if one is
open. **Run** puts it into the song, each part on a track of its own, and **Undo** takes all of it back.

How good it is depends on the model. Use one that can call tools, such as `qwen3:8b`; a model of that size writes plain music and
likes to repeat itself, larger ones have more ideas. Without a graphics card an answer takes a minute
or more, and several with **Think longer** switched on.
