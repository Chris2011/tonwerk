# Sounds and effects of others

Hosts [Web Audio Modules 2](https://www.webaudiomodules.com) (WAM) – what VST plugins are to a program on the computer –
as instruments and effects of the studio.

- **Simple:** in the mixer **More effects**, at the keys of an instrument track **Sounds of others**. Add one from the
  list, put it into the song, turn its knobs in its own window.
- **Pro:** any module **by its address** (the `index.js` it is loaded from; https, or `localhost` for your own); its knobs
  in the mixer; a line of automation for each.

**Code of others.** A module runs inside the page and can do everything Tonwerk can, your songs and settings included;
it is not in a sandbox. So Tonwerk asks before it loads one, no program or AI assistant may add one, and a song
from someone else never loads a module you have not added yourself. A module is loaded from its address whenever a song
uses it: its maker can change it, and without the internet it may be missing – an effect then lets the sound through, an
instrument stays silent, and an export stops with an error.

**What goes over the network:** nothing until you add one; then its address is asked for the module's files (it sees your
IP address, as with any download).

**Limits:** modules that only make or change notes, and those for video, are not taken. Automation moves a knob in steps
of a twentieth of a second. Modules whose settings are not plain JSON lose them. Only for those that work in an offline
audio context does an export hold what you heard.

The modules in the list come from the collection of the Web Audio Modules project and belong to their makers; Tonwerk
holds only their addresses (`src/known.ts`).
