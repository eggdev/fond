/** Options shared by the web and native `AiCssCodeBlock`. */
export type AiCssCodeBlockOptions = {
  readonly key?: string;
  readonly lang: string;
  readonly code: string;
  /** Replaces the device clipboard, for example in a gallery or a test. */
  readonly writeText?: (value: string) => Promise<unknown>;
  readonly className?: string;
};

/** The lines of a code block, each with its one-based number. An empty line keeps its height. */
export const codeLines = (code: string) =>
  code
    .split('\n')
    .map((line, index) => ({ number: String(index + 1), text: line === '' ? ' ' : line }));
