/** LilyPond source with a place in it: what is needed to step over text, strings, Scheme and blocks. */
export class Source {
  at = 0;
  constructor(readonly text: string) {}

  /** Past spaces and comments (`%` to the end of the line, `%{ … %}`). */
  space(): void {
    this.match(/(?:\s+|%\{[\s\S]*?(?:%\}|$)|%[^\n]*)*/y);
  }
  /** What this (sticky) pattern matches here, stepped over. */
  match(pattern: RegExp): RegExpExecArray | undefined {
    pattern.lastIndex = this.at;
    const found = pattern.exec(this.text);
    if (!found) {
      return undefined;
    }
    this.at = pattern.lastIndex;
    return found;
  }
  /** The same after spaces. */
  next(pattern: RegExp): RegExpExecArray | undefined {
    const before = this.at;
    this.space();
    const found = this.match(pattern);
    if (!found) {
      this.at = before;
    }
    return found;
  }
  peek(length = 1): string {
    return this.text.slice(this.at, this.at + length);
  }
  get end(): boolean {
    return this.at >= this.text.length;
  }

  string(): string | undefined {
    const m = this.match(/"((?:[^"\\]|\\[\s\S])*)"/y);
    return m?.[1]!.replace(/\\(.)/g, '$1');
  }
  /** Past a Scheme expression after `#` or `$`: a list, a string, a word; `'` and friends before it. */
  scheme(): string {
    const from = this.at;
    this.match(/[#$]+['`,@]*\s*/y);
    if (this.peek() === '(') {
      this.parens();
    } else if (this.string() === undefined) {
      this.match(/#?[^\s(){}"]+/y);
    }
    return this.text.slice(from, this.at);
  }
  private parens(): void {
    let depth = 0;
    while (!this.end) {
      if (this.string() !== undefined || this.match(/;[^\n]*/y)) {
        continue;
      }
      // LilyPond inside Scheme: #{ … #}
      if (this.match(/#\{/y)) {
        this.until('#}');
        continue;
      }
      const c = this.text[this.at++];
      depth += c === '(' ? 1 : c === ')' ? -1 : 0;
      if (depth === 0) {
        return;
      }
    }
  }
  /** Past everything up to this closing mark, blocks inside included. */
  until(close: '}' | '>>' | '#}'): void {
    while (!this.end) {
      this.space();
      if (this.peek(close.length) === close) {
        this.at += close.length;
        return;
      }
      // the < of a swell and the > of an accent belong to no block: `\<<c e>`, `c->>>`
      if (this.match(/\\[^A-Za-z\s]|[-^_]>/y)) {
        continue;
      }
      if (!this.block() && this.string() === undefined) {
        if (/[#$]/.test(this.peek()) && this.peek(2) !== '#}') {
          this.scheme();
        } else {
          this.at++;
        }
      }
    }
  }
  /** Past a block `{ … }` or `<< … >>`, when one starts here; its text. */
  block(): string | undefined {
    const from = this.at;
    if (this.peek(2) === '<<') {
      this.at += 2;
      this.until('>>');
    } else if (this.peek() === '{') {
      this.at++;
      this.until('}');
    } else {
      return undefined;
    }
    return this.text.slice(from, this.at);
  }
  /** Past one value of a setting or an argument: a string, Scheme, a number, a word, `\markup …`; its text. */
  value(): string {
    this.space();
    const from = this.at;
    if (/[#$]/.test(this.peek())) {
      this.scheme();
    } else if (this.block() === undefined && this.string() === undefined) {
      const command = this.match(/\\([a-zA-Z]+(?:[-_][a-zA-Z]+)*)/y)?.[1];
      if (command === 'markup' || command === 'stringTuning' || command === 'with') {
        // commands and their arguments up to the text itself
        while (this.next(/\\[a-zA-Z-]+/y) || (this.next(/(?=#)/y) && this.scheme())) {
          // the next one
        }
        if (!this.next(/<[^>]*>/y)) {
          this.value();
        }
      } else if (command === undefined) {
        this.match(/[^\s{}<>"\\]+/y);
      }
    }
    return this.text.slice(from, this.at);
  }
}
