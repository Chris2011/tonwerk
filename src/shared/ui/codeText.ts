/** What a piece of typed text is, for its colour: the name a line begins with, a value, quoted words, brackets, a remark. */
export type CodeTone = 'name' | 'value' | 'quote' | 'sign' | 'remark';
export interface CodePiece {
  text: string;
  tone?: CodeTone;
}

/** What may be typed next. `typed` is the part of it that is there already, right before the caret. */
export interface CodeHints {
  typed: string;
  options: CodeHint[];
}
export interface CodeHint {
  /** Put in place of `typed`. */
  text: string;
  /** What it means. */
  label?: string;
}

/** Cuts a line into pieces: at each place the first rule that fits. The rules are sticky (`/…/y`). */
export function piecesOf(line: string, rules: readonly (readonly [RegExp, CodeTone | undefined])[]): CodePiece[] {
  const pieces: CodePiece[] = [];
  let at = 0;
  while (at < line.length) {
    let text = line[at]!;
    let tone: CodeTone | undefined;
    for (const [rule, is] of rules) {
      rule.lastIndex = at;
      const found = rule.exec(line)?.[0];
      if (found) {
        [text, tone] = [found, is];
        break;
      }
    }
    const last = pieces.at(-1);
    if (last && last.tone === tone) {
      last.text += text;
    } else {
      pieces.push({ text, ...(tone && { tone }) });
    }
    at += text.length;
  }
  return pieces;
}

/** Those that begin with what is typed; none once one is there in full, so that nothing covers finished text. */
export function hintsFor(typed: string, options: readonly CodeHint[]): CodeHints | undefined {
  const start = typed.toLowerCase();
  const fits = options.filter((o) => o.text.toLowerCase().startsWith(start));
  return fits.length && !fits.some((o) => o.text.trim().toLowerCase() === start) ? { typed, options: fits } : undefined;
}
