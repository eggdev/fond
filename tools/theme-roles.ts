/**
 * The roles of theme.css as data, for `theme-roles.json`: each role by
 * Tailwind namespace, the value of each (a `var()` resolved through `:root`),
 * the deprecated variables, the private variables and the native values. A
 * theme variable with a `@deprecated use <role>` comment, on its line or the
 * line above, is deprecated. A `:root` variable under an `@private <owner>`
 * comment, up to the next blank line, belongs to that component and is no
 * role. tools/design-tokens.ts writes the file; the class and style lint read
 * it, so neither keeps its own list. See
 * docs/contributing/architecture/styling.md#theme-roles.
 */

/** The Tailwind theme namespaces, longest first, so `font-weight` wins over `font`. */
const namespaces = [
  'inset-shadow',
  'drop-shadow',
  'text-shadow',
  'font-weight',
  'breakpoint',
  'container',
  'perspective',
  'tracking',
  'leading',
  'spacing',
  'animate',
  'aspect',
  'radius',
  'shadow',
  'color',
  'blur',
  'ease',
  'font',
  'text',
];

/** The text of a block: from `<prelude> {` to its closing brace at the start of a line. */
const blockOf = (source: string, prelude: string) => {
  const start = source.indexOf(`${prelude} {`);
  return start === -1 ? '' : (source.slice(start).split('\n}')[0] ?? '');
};

/** The value of each variable of the first `:root` block. */
const rootOf = (source: string) =>
  new Map(
    [...blockOf(source, ':root').matchAll(/--([\w-]+):\s*([^;]+);/gu)].map(
      ([, name = '', raw = '']) => [name, raw.trim()],
    ),
  );

/**
 * The comment that heads the run of declarations each variable of `block`
 * sits in: the last comment above it, until a blank line ends the run. A
 * comment that follows a declaration starts a new run.
 */
export function commentsOf(block: string) {
  const found = new Map<string, string>();
  let comment: string[] = [];
  let open = false;
  let declared = false;
  for (const line of block.split('\n')) {
    const text = line.trim();
    if (open || text.startsWith('/*')) {
      comment = !open && declared ? [text] : [...comment, text];
      open = !text.includes('*/');
      declared = false;
    } else if (text === '') {
      comment = [];
      declared = false;
    } else {
      const name = /^--([\w-]+):/u.exec(text)?.[1];
      if (name) {
        const words = comment.join(' ').replaceAll(/\/\*|\*\/|(?:^|\s)\*(?=\s)/gu, ' ');
        found.set(name, words.replaceAll(/\s+/gu, ' ').trim());
        declared = true;
      }
    }
  }
  return found;
}

/** The comment that heads each role of `@theme inline`: its job and its Use line. */
export const roleDocs = (source: string) => commentsOf(blockOf(source, '@theme inline'));

/** The variables of the first `:root` block that an `@private <owner>` comment heads, with the owner. */
function privateOf(source: string) {
  const owners: Record<string, string> = {};
  for (const [name, comment] of commentsOf(blockOf(source, ':root'))) {
    const owner = /@private\s+([^:]+)/u.exec(comment)?.[1]?.trim();
    if (owner) {
      owners[name] = owner;
    }
  }
  return owners;
}

/** The variables marked `@deprecated`, with the roles each names to use instead. */
function deprecatedOf(source: string) {
  const deprecated: Record<string, string[]> = {};
  const lines = source.split('\n');
  for (const [index, line] of lines.entries()) {
    const name = /^\s*--([\w-]+):/u.exec(line)?.[1];
    const above = lines[index - 1]?.trim().startsWith('/*') ? lines[index - 1] : '';
    const marked = name ? /@deprecated(?:\s+use\s+([\w\s,`-]+))?/u.exec(`${above} ${line}`) : null;
    if (name && marked) {
      deprecated[name] = (marked[1] ?? '')
        .split(/[\s,`]+/u)
        .filter((role) => role && role !== 'or' && role !== 'and');
    }
  }
  return deprecated;
}

/**
 * The roles of `source`, from the declarations of its `@theme` blocks, with the
 * native palette and metrics that tools/design-tokens.ts computes.
 */
export function themeRoles(
  source: string,
  declarations: ReadonlyArray<readonly [string, string]>,
  native: { readonly palette: Record<string, string>; readonly metrics: Record<string, unknown> },
) {
  const root = rootOf(source);
  const resolve = (raw: string, depth = 0): string => {
    const read = /^var\(--([\w-]+)\)$/u.exec(raw)?.[1];
    const next = read === undefined ? undefined : root.get(read);
    return next === undefined || depth > 8 ? raw : resolve(next, depth + 1);
  };
  const families: Record<string, string[]> = {};
  const values: Record<string, string> = {};
  for (const [name, raw] of declarations) {
    const namespace = namespaces.find((item) => name.startsWith(`${item}-`));
    if (!namespace || name.includes('--')) {
      continue;
    }
    families[namespace] = [...(families[namespace] ?? []), name.slice(namespace.length + 1)];
    values[name] = resolve(raw);
  }
  families['speed'] = [...root.keys()]
    .filter((name) => name.startsWith('speed-'))
    .map((name) => name.slice('speed-'.length));
  return {
    families: Object.fromEntries(
      Object.entries(families).map(([family, names]) => [family, [...new Set(names)].toSorted()]),
    ),
    values,
    deprecated: deprecatedOf(source),
    private: privateOf(source),
    variables: [...new Set([...source.matchAll(/--([\w-]+):/gu)].map(([, name = '']) => name))],
    native,
  };
}
