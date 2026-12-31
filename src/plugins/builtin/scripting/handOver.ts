let script: string | undefined;

/** Gives a script to the page that shows it; `taken` gets it once. */
export const handOver = (text: string) => void (script = text);
export function taken(): string | undefined {
  const text = script;
  script = undefined;
  return text;
}
