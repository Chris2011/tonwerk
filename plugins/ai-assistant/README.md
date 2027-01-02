# AI assistant

![The AI assistant before it is set up: a wizard connects your own local model](../../docs/screenshots/ai-assistant.png)

Chat about music with an AI model of your own that runs on your computer (Ollama, LM Studio …) – a wizard sets it
up. It answers from Tonwerk's help, and it can act in Tonwerk too: it asks before it changes anything. Everything
stays on this computer.

## Music from a sentence

Write “Make me a rock beat” or “A bass line in A minor, 100 BPM”. The assistant shows what it would write, as in
[Music from text](../../src/plugins/builtin/live-coding/README.md). **Listen** plays it over and over, together with your song if one is
open. **Run** puts it into the song, each part on a track of its own, and **Undo** takes all of it back.

Ask for a change – “faster”, “no hi-hat” – and what it wrote is replaced, apart from notes you changed yourself.

## A whole song

“Write me a whole pop song” or “A sad song in D minor, with piano at the start”. You see the parts with their chords; **Run** has the
[band](../../src/plugins/builtin/session-players/README.md) play them, and **Listen** plays the song. Then change it: “Other chords in the
chorus, and louder”. If the open song has music of your own, it is saved and a new song begins.

## Words, tunes and chords

- “A song with words about the sea”: the model writes the words, Tonwerk the [tune](../../src/plugins/builtin/songwriting/README.md)
  for them. Or give it words of your own: “A tune for these words: …”.
- “Find chords for my tune”, when there is one in the open song.
- “Make my song easier to play”: an easier key, plain chords, [fewer notes](../../src/plugins/builtin/songwriting/README.md).

## How good it is

It depends on the model. Use one that can call tools, such as `qwen3:8b`; a model of that size writes plain music and
likes to repeat itself, larger ones have more ideas. Without a graphics card an answer takes a minute
or more, and several with **Think longer** switched on.
