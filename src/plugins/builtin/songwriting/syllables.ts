/** A syllable to sing. */
export interface Syllable {
  text: string;
  /** Its word goes on with the next one. */
  more: boolean;
  /** Spoken with weight: it wants a strong beat. */
  strong: boolean;
}

// what tells English from German and the like
const ENGLISH = /\b(the|and|you|my|of|is|to|with|your|i'm|it's|are|for|that|we|she|he|love)\b/gi;
const OTHERS = /\b(der|die|das|und|ich|du|ist|nicht|ein|eine|mit|wir|auf|sie|es|zu|le|la|les|et|je|el|los|y|que)\b/gi;
export const isEnglish = (text: string) => (text.match(ENGLISH)?.length ?? 0) > (text.match(OTHERS)?.length ?? 0);

/** Words of one syllable nobody leans on. */
const LIGHT = new Set(
  (
    "a an the and or but of to in on at by for from with as is are was be been it its it's i'm my your his her our their i you he she we they me " +
    'him us them that this will can so if than then no not do did has had have ' +
    'der die das den dem des ein und oder im am auf aus bei mit von vom zu zum zur für ist sind war bin bist hat es er sie wir ihr ich du mich ' +
    'dich sich mir dir uns wie als wenn dass daß doch nur noch man mein dein sein'
  ).split(' '),
);
/** Beginnings of longer words nobody leans on: "be-gin", "Ge-fühl" – but "ge-ben", whose end is lighter still. */
const LIGHT_BEGINNING = { english: /^(a|be|re|to)$/, others: /^(be|ge|er|ver|zer|ent|emp)$/ };
const LIGHTEST = /^[^aeiouyäöü]*e[lmnr]?[dnst]?[^\p{L}]*$/u;

const VOWEL = 'aeiouyäöüáàâéèêëíìîïóòôúùûœæ';
/** What sounds as one: some vowels together, or one. */
const SOUND = new RegExp(`(?<=[cst])io(?=n)|ue$|eau|ai|au|äu|ay|ea|ee|ei|eu|ew|ey|ie|oa|oi|oo|ou|ow|oy|ui|aa|[${VOWEL}]`, 'g');
/** Consonants that stay together at the beginning of a syllable, else the last one. */
const TOGETHER = /(?:sch|[cspt]h|ck|[bcdfgkpt]r|[bcfgkpst]l|qu|.)$/;

/** "Sonnenschein" → Son, nen, schein. A hyphen somebody put there counts more than any rule. */
function split(word: string, english: boolean): string[] {
  if (/[^-]-[^-]/.test(word)) {
    return word.split('-').filter(Boolean);
  }
  const lower = word.toLowerCase();
  const sounds = [...lower.matchAll(SOUND)].filter(({ 0: sound, index }, _, all) => {
    const [before, after] = [lower.slice(0, index), lower.slice(index + 1).replace(/[^\p{L}]/gu, '')];
    // "quiet", "you": a consonant
    if ((sound === 'u' && before.endsWith('q')) || (sound === 'y' && !before && after)) {
      return false;
    }
    // "love", "times", "loved", "lonely": not heard – but in "little", "wishes" and "wanted"
    const quiet =
      (!after && !/[^aeiou]l$/.test(before)) ||
      (after === 's' && !/([sxzcg]|[cs]h)$/.test(before)) ||
      (after === 'd' && !/[td]$/.test(before)) ||
      /^(ly|ment|less|ful|ness|body|thing|where|times?|one)$/.test(after);
    return !(english && all.length > 1 && index > all[0]!.index && sound === 'e' && quiet && /[^aeiou]$/.test(before));
  });
  const cuts = sounds.slice(1).map((next, i) => {
    const between = lower.slice(sounds[i]!.index + sounds[i]![0].length, next.index);
    return next.index - (TOGETHER.exec(between)?.[0].length ?? 0);
  });
  return [0, ...cuts].map((cut, i) => word.slice(cut, cuts[i] ?? word.length)).filter(Boolean);
}

/**
 * A line of words as syllables.
 * shortcut: rules for German and English, no dictionary; where they are wrong a hyphen in the word helps (`E-le-fant`).
 */
export function syllables(line: string, english: boolean): Syllable[] {
  return (line.match(/\S*[\p{L}\p{N}]\S*/gu) ?? []).flatMap((word) => {
    const parts = split(word, english);
    const light =
      LIGHT_BEGINNING[english ? 'english' : 'others'].test(parts[0]!.toLowerCase()) && !(parts.length === 2 && LIGHTEST.test(parts[1]!));
    const alone = !LIGHT.has(word.toLowerCase().replace(/[^\p{L}']/gu, ''));
    return parts.map((text, i) => ({
      text,
      more: i < parts.length - 1,
      strong: parts.length > 1 ? i === (light ? 1 : 0) : alone,
    }));
  });
}

/** Words of a song that belong together, apart by an empty line; `[Chorus]` or `Chorus:` above them is their name. */
export interface Stanza {
  name?: string;
  lines: string[];
}
export function stanzas(text: string): Stanza[] {
  const found: Stanza[] = [];
  let open: Stanza | undefined;
  for (const line of text.split('\n')) {
    const name = /^\s*(?:\[([^\]]+)\]|([^:]{1,30}):)\s*$/.exec(line);
    if (name) {
      found.push((open = { name: (name[1] ?? name[2])!.trim(), lines: [] }));
    } else if (!line.trim()) {
      // an empty line right below a name does not end it
      open = open?.lines.length ? undefined : open;
    } else if (/[\p{L}\p{N}]/u.test(line)) {
      if (!open) {
        found.push((open = { lines: [] }));
      }
      open.lines.push(line.trim());
    }
  }
  return found;
}
