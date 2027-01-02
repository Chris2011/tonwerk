# Credits and legal notice

## Credits

- [Vue](https://vuejs.org) (MIT), [Vue Router](https://router.vuejs.org) (MIT), [Pinia](https://pinia.vuejs.org) (MIT), [vue-i18n](https://vue-i18n.intlify.dev) (MIT), [VueUse](https://vueuse.org) (MIT), [Vite](https://vitejs.dev) (MIT)
- [Tailwind CSS](https://tailwindcss.com) (MIT) and [daisyUI](https://daisyui.com) (MIT) – styling and UI components
- [Dexie](https://dexie.org) (Apache-2.0) – storage in the browser (IndexedDB)
- [alphaTab](https://alphatab.net) by CoderLine ([MPL-2.0](https://www.mozilla.org/MPL/2.0/), used unmodified) and its Vite plugin – tab and notation rendering, song file import and playback (tab player), with the SONiVOX SoundFont (Sonic Network Inc., Apache-2.0) and the Bravura font (Steinberg, SIL OFL 1.1)
- [Workbox](https://developer.chrome.com/docs/workbox) and [vite-plugin-pwa](https://vite-pwa-org.netlify.app) (MIT) – the installed app: offline use and updates
- [wasm-media-encoders](https://github.com/arseneyr/wasm-media-encoders) (MIT) with [LAME](https://lame.sourceforge.io) (LGPL) and [libvorbis/libogg](https://xiph.org/vorbis/) (BSD), unmodified and as WebAssembly files of their own – MP3 and OGG export
- [FFmpeg](https://ffmpeg.org) (LGPL 2.1 or later, without its GPL parts), built with [libav.js](https://github.com/Yahweasel/libav.js) by `scripts/build-audio-decoder.sh`, as files of its own – audio files the browser cannot read (plugin `format-ffmpeg`, its `THIRD-PARTY-NOTICES.md`)
- [Basic Pitch](https://github.com/spotify/basic-pitch-ts) by Spotify (Apache-2.0), the model that hears notes in recordings, unchanged, on [TensorFlow.js](https://github.com/tensorflow/tfjs) (Apache-2.0) – notes from a recording (plugin `transcribe`, its `THIRD-PARTY-NOTICES.md`)
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) by Microsoft (MIT) – computes the model that splits songs (plugin `stem-split`). The model itself, [Spleeter](https://github.com/deezer/spleeter) by Deezer, is no part of Tonwerk: the user loads it, [converted to ONNX](https://huggingface.co/Best-Practice/spleeter-4stems-onnx) (Apache-2.0); what is known of its licence is in the plugin's `THIRD-PARTY-NOTICES.md`
- [three.js](https://threejs.org) (MIT) – draws Taktilo, Tonwerk's guide, in 3D; Taktilo is an original design made for Tonwerk
- [Swagger UI](https://swagger.io/tools/swagger-ui/) (Apache-2.0) – the remote API's documentation at `/api/docs`, in the dev server and the package `tonwerk-bridge`
- [Fredoka](https://fonts.google.com/specimen/Fredoka) from [Fontsource](https://fontsource.org) (SIL Open Font License 1.1) – headings and the letters "Tw" of the logo
- Treble clef of the logo from [Bravura](https://github.com/steinbergmedia/bravura) by Steinberg (SIL Open Font License 1.1), read with [opentype.js](https://github.com/opentypejs/opentype.js) (MIT) by `scripts/build-logo.mjs`
- Instrument sounds (plugin `sounds`: piano, guitar, ukulele, bass, banjo – the lessons, the screen keyboard and the tuner's reference strings) from the FluidR3_GM SoundFont by Frank Wen, rendered per note by [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) – [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); fetched by `scripts/fetch-sound-samples.mjs`
- Free songs (plugin `source-openscore`): the lists and the scores of [OpenScore Lieder](https://github.com/OpenScore/Lieder) and [OpenScore String Quartets](https://github.com/OpenScore/StringQuartets) – [CC0](https://creativecommons.org/publicdomain/zero/1.0/); the lists are made by `scripts/fetch-openscore-list.mjs`, a score is loaded from GitHub when asked for
- Free instruments (plugin `soundfonts`): the list and the recordings of [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios and of [SFZ Instruments](https://github.com/sfzinstruments) (Osiris Piano by Versilian Studios and Karoryfer Samples; Bear Sax and Gogodze Phu Vol I by Karoryfer Samples; body percussion and erhu by D. Smolken; guitar banjo by itsclipping) – CC0 – and the steel drum by Jeff Learman ([Unlicense](https://unlicense.org)); the list is made by `scripts/fetch-instruments-list.mjs`, an instrument is loaded from GitHub when asked for
- Free classical pieces (plugin `source-mutopia`): the list and the scores of the [Mutopia Project](https://www.mutopiaproject.org/), from [its GitHub repository](https://github.com/MutopiaProject/MutopiaProject) – CC0, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) or [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) per piece, shown with the person who typeset it; the list is made by `scripts/fetch-mutopia-list.mjs`
- Free well-known songs (plugin `source-songbook`): the list and the songs of [The Public Domain Song Anthology](https://doi.org/10.18130/V3/C4RD06) by David Berger and Chuck Israels (Aperio, 2020) – CC0; only songs that are traditional or whose named writers all died by the end of 1955, checked with [Wikidata](https://www.wikidata.org) (CC0)
- Instruments and effects of others (plugin `wam-host`): the host part of the [Web Audio Modules SDK](https://github.com/webaudiomodules/sdk) (MIT); the modules of its list are loaded, when you agree, from the [collection of the Web Audio Modules project](https://www.webaudiomodules.com) and belong to their makers (Wimmics, Sequencer Party and those they name)
- Songs to start with (library): “Ode to Joy” (Beethoven), “Amazing Grace” and “Auld Lang Syne” (traditional, words by Robert Burns), all public domain, set by the Tonwerk authors; “First Riff” is their own
- Architecture ideas from [SoundCraft](https://github.com/storytold/soundcraft) (MIT OR Apache-2.0): everything is a command with an id and JSON parameters, undo for everything, errors are values

## Online services

Tonwerk works without an account and keeps your data in your browser. Only these features go to the internet, and
only when you use them:

- **AI assistant › Find models** searches [Hugging Face](https://huggingface.co) (public model list, no login) and
  sends the search words there; downloads go from Hugging Face to your own Ollama. The chat itself stays on your
  computer.

- **More sounds › Free instruments** loads the instrument you fetch from [GitHub](https://github.com); looking and
  searching send nothing.
- **Sounds and effects of others** loads a module you added from its address, whenever a song uses it. Its code is not
  ours and can do everything the page can, sending data included; Tonwerk asks you before.

## Legal notice

Tonwerk is an independent project, built from scratch. It is **inspired by the workflows of many music
programs**:

- open source: SoundCraft, Ardour, LMMS, MuseScore Studio, TuxGuitar, LilyPond, Strudel, TidalCycles,
  Sonic Pi, UltraStar Deluxe;
- proprietary: Songsterr, Ultimate Guitar, Tabs for iPad, GuitarTuna, Yousician, Duolingo, Guitar Hero,
  SingStar, BandLab, Cakewalk, Guitar Pro.

- Tonwerk is **not affiliated with, endorsed by, sponsored by or otherwise connected to** any of these
  products or their makers. Their names are trademarks of their respective owners and are used here only
  to describe the source of inspiration.
- The project contains **no source code, binaries, icons, assets, songs, lyrics or documentation** of these
  products. Ideas from GPL/AGPL projects (Ardour, LMMS, MuseScore, LilyPond, Strudel, TidalCycles,
  UltraStar Deluxe) are implemented from scratch, so no copyleft code is included.
- File formats are read with Tonwerk's own parsers or with open-source libraries under compatible
  licences; content is never scraped from song websites. Users import only files they own.
- Similarities in the general user interface (tile layout, note highway, tab view) reflect common
  conventions of music software, not copied material.

If you are a rights holder and see a problem, please open an issue and it will be addressed promptly.
