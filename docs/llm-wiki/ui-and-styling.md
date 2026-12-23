---
title: UI and styling
sources: [https://daisyui.com/components/, src/app/styles.css, src/shared/ui/index.ts, .storybook/preview.ts]
updated: 2026-11-20
---

# UI and styling

Tailwind CSS 4 with **daisyUI 5** (CSS only, no JavaScript) and a small own library in `src/shared/ui/`. Chosen because daisyUI has existed since 2020, is maintained, is light and fits Tailwind; anything music-specific (knobs, faders, meters, fretboard, keyboard) we build ourselves anyway.

## The `Tw*` library

| Component | Use for |
| --- | --- |
| `TwButton` | the base button: `variant` default, primary, ghost, outline, bare (element only, no `btn` look); `size` xs, sm, md, lg; `square`; `to` renders a router link, `href` a plain link |
| `TwIconButton` | icon-only buttons; `label` is required (name + tooltip); `size` xs, sm, md |
| `TwSegmentedControl` | one choice of a few (2–4) options that all stay visible, `v-model`, radio semantics |
| `TwSelect` | dropdown on the native `<select>` for longer or growing lists (languages, tunings …), `v-model`, `label` required |
| `TwRadio` | the base radio button, `v-model`, `name`, `value` |
| `TwChoiceCard` | large radio option with title and hint (mode picker), built on `TwRadio` |
| `TwPianoKeyboard` fingers | optional `fingers` (MIDI → number) shows a finger on a key |
| `TwProgress` | progress bar (native `<progress>`), `value` of `max`, named by `label` |
| `TwCheckCard` | large checkbox option with title and hint (several may be chosen), built on `TwInput` |
| `TwInput` | text fields, `v-model`; `variant="bare"` for a dialog search line |
| `TwDialog` | modals on native `<dialog>`, `v-model:open` |
| `TwMenu` / `TwMenuItem` | menus and lists of actions; `TwMenuItem` with `to` is a router link, otherwise a button (`@select`) |
| `TwDock` | phone bottom navigation from a list of items |
| `TwCard` | bordered surface for content; `as` is `div`, `li`, `section` or `article` |
| `TwCardButton` | clickable card with a fixed layout from props: `title`, `icon`, `description`, `meta`, `accent`, `muted`; `to`/`href` make it a link; no slot |
| `TwChordDiagram` | chord box as in songbooks: `frets` and `fingers` per string, `strings` (names), `label`; `animated` sets the fingers down one by one |
| `TwLinkCard` | card that opens a page and has buttons of its own: `title`, `iconSrc`, `description`, `meta`, `to`; slots `cover` and `actions`; the title link stretches over the card, the actions sit above it; equally tall cards (one line of title, three of description) |
| `TwAlert` | message boxes with `tone`; used by the toasts |
| `TwBadge` | small status labels with `tone` |
| `TwInfoTip` | inline word with an explanation on tap/hover (the glossary uses it) |
| `TwShortcut` | shows a keyboard shortcut as a key, e.g. "Ctrl+K" (base for `kbd`) |
| `TwTextarea` | text field for several lines (native `<textarea>`, `rows`), e.g. a chat message; give it an accessible name |
| `TwToggle` | on/off switch with a visible label (`v-model` boolean, role `switch`); a TwInput checkbox |
| `TwRange` | slider for a number (`v-model` number, `min`, `max`, `step`, `label`); a TwInput of type range |
| `TwPianoKeyboard` | on-screen piano: every key a button (touch, mouse, Space/Enter), `@note-on`/`@note-off`, `pressed` and `marked` keys, note names (`labels`, in the app's language through the injected `NOTE_TEXT`); geometry in `src/shared/ui/pianoKeys.ts` |
| `TwPageHeader` | the `h1` and subtitle of a page |

- Import from `@/shared/ui` (`src/shared/ui/index.ts`). The library imports nothing from the app.
- **Outside `src/shared/ui/` there are no raw `<button>`, `<input>`, `<kbd>`, `<select>` and no daisyUI component classes (`btn`, `card`, `menu`, `alert`, `dock` …).** `test/unit/uiLibrary.test.ts` fails if one appears. Missing a building block? Add a `Tw*` component instead of writing the classes.
- Before writing a class string the third time, add a `Tw*` component. Music controls will join the library too.
- Library components build on each other, too: each kind of control has one base component, and the others use it instead of repeating its markup and classes. Base components: `TwButton` (`btn`), `TwInput` (`input` and every raw `<input>`; `TwRadio` passes `type="radio"`), `TwRadio` (`radio`), `TwSelect` (`select`), `TwShortcut` (`kbd`), `TwToggle` (`toggle`), `TwRange` (`range`). `src/shared/ui/TwIconButton.vue` and `src/shared/ui/TwSegmentedControl.vue` use `TwButton`, `src/shared/ui/TwRadio.vue`, `src/shared/ui/TwToggle.vue` and `src/shared/ui/TwRange.vue` use `TwInput`, `src/shared/ui/TwChoiceCard.vue` uses `TwRadio`; missing options go into the base component (e.g. `square`, size `xs`). `test/unit/uiLibrary.test.ts` allows each of these classes and raw `<input>`/`<select>`/`<kbd>` only in its base component. Clickables that only look different (menu row, text-link trigger of `TwInfoTip`, card button) use `<TwButton variant="bare">`, so button-or-link logic lives in one place; raw `<button>` is allowed only in `TwButton` and `TwDialog` (native submit button of its backdrop form). Anything that navigates is a link (`to`), not a button with a click handler: home tiles with a route render as `<a>`.
- Library controls with a fixed layout take their content as props, not as a slot (`TwCardButton`): the component then guarantees valid markup and labels for screen readers. Domain texts ("Coming soon · Phase 1") are put together by the app component and passed in as a generic prop (`meta`), so the library knows nothing about Tonwerk. Add a slot only when a real caller needs free content.
- `TwButton` with `to`/`href` is a link: bind `disabled` only as `true` or leave it out – `false` lands on the `<a>` as the text `"false"`, which browsers and tests read as disabled. A thing that cannot be opened is a button without `to`.
- Floating things (tooltips, popovers) go to `body` with `<Teleport>` and a fixed position from the anchor's bounds (`useElementBounding`): a card's `overflow: hidden` would cut them off (`TwInfoTip`).
- A colour that carries a meaning (right green, wrong red) must not be greyed out: keep answered buttons enabled with `aria-disabled` and ignore further taps, instead of `disabled`.
- daisyUI turns a `<figure>` inside a card into a centred flex box (children shrink to their content): use a `<div>` for charts in a `TwCard`.
- daisyUI gives every `<p>` inside a card (`card-body`) `flex-grow: 1`. In a flex column inside `TwCard`, mark paragraphs that must keep their height `grow-0`.
- One job per component: a surface (`TwCard`) and a control (`TwCardButton`) are separate components. No `as="button"` on a surface: a polymorphic `as` must stay limited to elements that are valid for the inner markup, and a `<button>` may only contain phrasing content (`<span>`, not `<div>`).
- Classes that depend on a prop come from a map per prop – `TYPES`, `VARIANTS`, `SIZES`, `TONES`, `DIRECTIONS` – with full class names, looked up as `VARIANTS[variant]` (`src/shared/ui/TwInput.vue`, `src/shared/ui/TwButton.vue`). No ternaries or if/else to pick classes, and never built as `btn-${variant}`: Tailwind only finds full class names. A prop with a few looks is a string union, not a boolean (`TwMenu` has `direction`, not `horizontal`), so it can index a map. Other values that follow the prop (an ARIA role per tone) get a map too (`src/shared/ui/TwAlert.vue`). When a state needs logic (the tuner's needle colour), compute one key, then look the classes up (`src/plugins/builtin/tuner/TunerNeedle.vue`). Plain on/off flags may use the object syntax `{ 'btn-block': block }`.
- Every library component has a Storybook story next to it (`src/shared/ui/TwButton.stories.ts`), with one story per variant or state; `npm run storybook` shows them in both themes (toolbar "Theme"). A new component or variant gets its story in the same change (test `test/unit/uiLibrary.test.ts`). Stories of generic components (`TwSelect`, `TwRadio` …) use plain `Meta`, because `Meta<typeof X>` cannot take a generic component.

## Colours and themes

- Two themes, `tonwerk-light` and `tonwerk-dark`, defined in `src/app/styles.css`. The active one is `data-theme` on `<html>`, set by `applyTheme` in `src/settings/settingsStore.ts`.
- Use theme names only: `bg-base-100/200/300`, `text-base-content`, `btn-primary`, `text-error`, `badge-success` … Never hex values or Tailwind palette colours in components. Muted text is `opacity-70`.
- Exception: a tile's accent colour comes from plugin data (`style` binding in `src/home/HomeTileCard.vue`).
- `dark:` follows the Tonwerk theme, not only the OS.
- Drawings of real things (the tuner's headstocks) use the material colours from `src/app/styles.css` (`--color-wood*`, `--color-metal*`, `--color-bone`, `--color-ivory`/`--color-ebony` for piano keys, as `fill-wood-dark` or `stop-color: var(--color-wood)`), the same in both themes. Still no hex colours in components.

## Layout

- Mobile first. Design at 375 px, then add `sm:` / `md:` / `lg:`. No horizontal scroll (there is a test for it).
- Navigation: header menu from `sm`, bottom dock below (`src/shell/MobileDock.vue`). Keep the header within 375 px in both modes.
- Touch targets at least 44 px: the `Tw*` controls see to it on touch screens (`pointer-coarse:`). A bare button needs its own
  size. No room in a narrow row: hide the rarer ones with `pointer-coarse:hidden` behind a "⋯" (`ArrangeHead.vue`). Leave space for the dock (`pb-24` on `main`).
- Fonts: `font-display` (Fredoka) for headings, system UI for everything else.
- Cursor: everything clickable shows the hand, disabled controls "not allowed". A base rule in `src/app/styles.css` covers buttons, links, radios, labels with inputs and ARIA roles, because Tailwind 4 resets buttons to the default cursor. New clickable elements use those elements or roles instead of setting `cursor-*` by hand.
- Logo: a treble clef (Bravura, on the G line) and "Tw" (Fredoka, baseline on the bottom line E) on a five-line staff; the lower end of the T carries a note head on the E line. Everything comes from `scripts/build-logo.mjs`, which writes one file, `src/shell/logo.svg`: the favicon (`index.html`) and the header logo, which `src/shell/AppLogo.vue` inlines (`?raw` + `v-html`) so its colours `var(--color-primary, …)` / `var(--color-primary-content, …)` follow the theme; outside the page (favicon, README) the fallback amber tile shows. Change the script and run it again (`node scripts/build-logo.mjs`); never edit the generated files or hand-draw letter shapes.
- Texts stay instrument-neutral ("Learn an instrument", not "Learn guitar"): Tonwerk is for every instrument; guitar-only wording belongs to Riffwerk plugins.

- Nothing may jump: when something appears (a message, a detail line, a result), the content above and around it keeps its place. Reserve the room – keep the element and make it `invisible` while empty, give it a `min-h-*`, or show messages in one fixed slot below everything (`src/plugins/builtin/tuner/TunerView.vue`: details line, status slot). Changes the user asks for (opening a panel, switching a view) may move things.
