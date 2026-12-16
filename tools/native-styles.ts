import { Predicate } from 'effect';

/**
 * Emits the native style of a shared StyleX style file. StyleX is the web
 * truth. The emitter keeps what React Native can draw, maps web conditions to
 * native states, and fails on anything native cannot lay out. A file may
 * export `<name>Native`, an override in the same StyleX shape that replaces
 * a property of a namespace for native only; `null` removes the property.
 * See docs/contributing/architecture/styling.md.
 */

/** What each theme variable is on native, as TypeScript code. */
export type NativeValues = {
  /** The variable name without `--`, such as `accent`, to its native code. */
  readonly variables: ReadonlyMap<string, string>;
  /** The native code of `--spacing`, for `calc(var(--spacing) * N)`. */
  readonly spacing: string;
};

export type Namespaces = Record<string, Record<string, unknown>>;

/** A style file after evaluation: each `stylex.create` export and each native override. */
export type StyleModule = {
  readonly styles: ReadonlyArray<{ readonly name: string; readonly namespaces: Namespaces }>;
  readonly overrides: Readonly<Record<string, Namespaces>>;
};

type State = 'rest' | 'pressed' | 'disabled' | 'first' | 'last' | 'placeholder';

/** How native treats a condition: a native state, a branch that applies, or a branch that never does. */
type Condition = State | 'apply' | 'drop';

/** Native is a touch screen: it has no hover, no keyboard focus ring and no breakpoint. */
const conditions: ReadonlyArray<readonly [RegExp, Condition]> = [
  // `:enabled:` keeps a hover or press off a disabled control on web; native has no hover,
  // and a disabled Pressable takes no press, so the state maps as the bare one does.
  [/^(?::enabled)?:(?:hover|focus|focus-visible|focus-within)$/u, 'drop'],
  [/^(?::enabled)?:active$/u, 'pressed'],
  [/^(?::disabled|\[aria-disabled=(?:"true"|true)\])$/u, 'disabled'],
  [/^:first-child$/u, 'first'],
  [/^:last-child$/u, 'last'],
  [/^::placeholder$/u, 'placeholder'],
  [/^@media \((?:hover: hover|pointer: fine)\)$/u, 'drop'],
  [/^@media \((?:hover: none|pointer: coarse)\)$/u, 'apply'],
  [/^@media \((?:min|max)-width:[^)]+\)$/u, 'drop'],
];

/** Web-only enhancements: native draws no shadow, transition, outline or cursor. */
const webOnly = /^(?:transition\w*|outline\w*|cursor|userSelect|boxShadow)$/u;

const logical: Readonly<Record<string, string>> = {
  paddingInline: 'paddingHorizontal',
  paddingBlock: 'paddingVertical',
  marginInline: 'marginHorizontal',
  marginBlock: 'marginVertical',
};

const textProperties = new Set([
  'color',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontWeight',
  'letterSpacing',
  'lineHeight',
  'textAlign',
  'textDecorationLine',
  'textTransform',
]);
const sides = '(?:Top|Right|Bottom|Left|Start|End)';
const viewProperty = new RegExp(
  [
    '^(?:align(?:Items|Self|Content)|justifyContent|flex(?:Grow|Shrink|Basis|Direction|Wrap)?',
    '(?:row|column)?[gG]ap|(?:min|max)?(?:[wW]idth|[hH]eight)|aspectRatio|overflow|opacity|zIndex',
    `position|top|right|bottom|left|backgroundColor|borderStyle`,
    `(?:padding|margin)(?:${sides}|Horizontal|Vertical)?`,
    `border${sides}?(?:Width|Color)`,
    'border(?:TopLeft|TopRight|BottomLeft|BottomRight)?Radius)$',
  ].join('|'),
  'u',
);

/** The value a property has when no style sets it, as native code. */
const initialValues: Readonly<Record<string, string>> = { opacity: '1' };

const number = String.raw`-?(?:\d+\.?\d*|\.\d+)`;

/** A style that native cannot draw, named by file, namespace and property. */
export class StyleError extends Error {
  override name = 'StyleError';
}

/** One value of a property, with the native state it applies in and how many applying branches lead to it. */
type Branch = { readonly state: State; readonly depth: number; readonly value: unknown };

function branches(where: string, value: unknown, state: State = 'rest', depth = 0): Branch[] {
  if (!Predicate.isObject(value) || Array.isArray(value)) {
    return [{ state, depth, value }];
  }
  return Object.entries(value).flatMap(([key, inner]) => {
    if (key === 'default') {
      return branches(where, inner, state, depth);
    }
    const condition = conditions.find(([pattern]) => pattern.test(key))?.[1];
    if (condition === undefined) {
      throw new StyleError(`${where}: native has no equivalent of \`${key}\`.`);
    }
    if (condition === 'drop') {
      return [];
    }
    if (condition === 'apply') {
      return branches(where, inner, state, depth + 1);
    }
    if (state !== 'rest' && state !== condition) {
      throw new StyleError(`${where}: native cannot combine \`${state}\` and \`${key}\`.`);
    }
    return branches(where, inner, condition, depth);
  });
}

function nativeValue(where: string, property: string, raw: unknown, values: NativeValues): string {
  if (typeof raw === 'number') {
    if (property === 'lineHeight') {
      throw new StyleError(`${where}: a unitless line height has no native size; use a token.`);
    }
    return property === 'fontWeight' ? JSON.stringify(String(raw)) : String(raw);
  }
  if (typeof raw !== 'string') {
    throw new StyleError(`${where}: cannot read the value ${JSON.stringify(raw)}.`);
  }
  const variable = /^var\(--([\w-]+)\)$/u.exec(raw)?.[1];
  if (variable !== undefined) {
    const mapped = values.variables.get(variable);
    if (mapped === undefined) {
      throw new StyleError(`${where}: \`--${variable}\` has no native value.`);
    }
    return mapped;
  }
  const step = new RegExp(`^calc\\(var\\(--spacing\\) \\* (${number})\\)$`, 'u').exec(raw)?.[1];
  if (step !== undefined) {
    return `${values.spacing} * ${step}`;
  }
  const length = new RegExp(`^(${number})(px|rem|%)?$`, 'u').exec(raw);
  if (length) {
    const [, amount = '', unit] = length;
    if (unit === 'rem') {
      return String(Number(amount) * 16);
    }
    if (unit === '%') {
      return property === 'opacity' ? String(Number(amount) / 100) : JSON.stringify(raw);
    }
    if (property === 'fontWeight') {
      return JSON.stringify(amount);
    }
    if (unit === undefined && property === 'lineHeight') {
      throw new StyleError(`${where}: a unitless line height has no native size; use a token.`);
    }
    return String(Number(amount));
  }
  if (/^[a-z]+(?:-[a-z]+)*$/u.test(raw)) {
    return JSON.stringify(raw);
  }
  throw new StyleError(`${where}: cannot read \`${raw}\` on native.`);
}

type Parts = Record<Exclude<State, 'placeholder'>, Record<string, string>> & {
  placeholderTextColor?: string;
  text: Record<string, string>;
  flexBox: boolean;
};

/** Fails on a property native cannot draw, or returns its native name. Null drops a web-only property. */
function nativeProperty(at: string, webProperty: string, value: unknown): string | null {
  if (webOnly.test(webProperty)) {
    return null;
  }
  if (webProperty === 'float') {
    throw new StyleError(`${at}: native cannot lay out \`${String(value)}\`.`);
  }
  const property = logical[webProperty] ?? webProperty;
  if (property !== 'display' && !textProperties.has(property) && !viewProperty.test(property)) {
    throw new StyleError(`${at}: native has no \`${webProperty}\`.`);
  }
  return property;
}

/** The value of each native state: the branch behind the most applying conditions wins. */
function chooseBranches(at: string, value: unknown) {
  const chosen = new Map<State, unknown>();
  const depths = new Map<State, number>();
  for (const branch of branches(at, value)) {
    if (branch.depth >= (depths.get(branch.state) ?? -1)) {
      depths.set(branch.state, branch.depth);
      chosen.set(branch.state, branch.value);
    }
  }
  return [...chosen].filter(([, chosenValue]) => chosenValue !== null && chosenValue !== undefined);
}

function setDisplay(at: string, parts: Parts, state: State, value: unknown) {
  if (state !== 'rest' || !['flex', 'inline-flex', 'none'].includes(String(value))) {
    throw new StyleError(`${at}: native lays out only flex boxes, not \`${String(value)}\`.`);
  }
  if (value === 'none') {
    parts.rest['display'] = '"none"';
  } else {
    parts.flexBox = true;
  }
}

function setValue(at: string, parts: Parts, state: State, property: string, code: string) {
  if (state === 'placeholder') {
    if (property !== 'color') {
      throw new StyleError(`${at}: native styles only the color of a placeholder.`);
    }
    parts.placeholderTextColor = code;
  } else if (state === 'rest') {
    (textProperties.has(property) ? parts.text : parts.rest)[property] = code;
  } else if (textProperties.has(property)) {
    throw new StyleError(`${at}: native cannot change text style in the \`${state}\` state.`);
  } else {
    parts[state][property] = code;
  }
}

/** Gives each property that a state sets a resting value, as the web has one. */
function settleStates(where: string, parts: Parts) {
  for (const state of ['pressed', 'disabled', 'first', 'last'] as const) {
    for (const property of Object.keys(parts[state])) {
      if (property in parts.rest) {
        continue;
      }
      const initial = initialValues[property];
      if (initial === undefined) {
        throw new StyleError(
          `${where}.${property}: the \`${state}\` state needs a resting value on native.`,
        );
      }
      parts.rest[property] = initial;
    }
  }
}

/** The native code of one part of a namespace: a style object, or the placeholder color. */
export type NativePart = Readonly<Record<string, string>> | string;

/**
 * The native style of one StyleX namespace, as code: `view` and `text` at
 * rest, then each state that sets a value, then `placeholderTextColor`.
 */
export function nativeStyle(
  where: string,
  style: Record<string, unknown>,
  values: NativeValues,
): Readonly<Record<string, NativePart>> {
  const parts: Parts = {
    rest: {},
    pressed: {},
    disabled: {},
    first: {},
    last: {},
    text: {},
    flexBox: false,
  };
  for (const [webProperty, value] of Object.entries(style)) {
    const at = `${where}.${webProperty}`;
    const property = nativeProperty(at, webProperty, value);
    if (property === null) {
      continue;
    }
    for (const [state, chosen] of chooseBranches(at, value)) {
      // Each branch that native takes is checked, so a fixed position behind a condition fails too.
      if (property === 'position' && /fixed|sticky/u.test(String(chosen))) {
        throw new StyleError(`${at}: native cannot lay out \`${String(chosen)}\`.`);
      }
      if (property === 'display') {
        setDisplay(at, parts, state, chosen);
      } else if (!(property === 'flexShrink' && state === 'rest' && Number(chosen) === 0)) {
        // React Native's flexShrink is 0 by default, where the web's is 1, so 0 is dropped.
        setValue(at, parts, state, property, nativeValue(at, property, chosen, values));
      }
    }
  }
  // A web flex box lays out in a row; a native one lays out in a column unless told.
  if (parts.flexBox && !('flexDirection' in parts.rest)) {
    parts.rest['flexDirection'] = '"row"';
  }
  settleStates(where, parts);
  const states = (['pressed', 'disabled', 'first', 'last'] as const).filter(
    (state) => Object.keys(parts[state]).length > 0,
  );
  return {
    view: parts.rest,
    text: parts.text,
    ...Object.fromEntries(states.map((state) => [state, parts[state]])),
    ...(parts.placeholderTextColor === undefined
      ? {}
      : { placeholderTextColor: parts.placeholderTextColor }),
  };
}

const objectCode = (entries: Record<string, string>) =>
  `{ ${Object.entries(entries)
    .map(([key, code]) => `${key}: ${code}`)
    .join(', ')} }`;

function applyOverride(file: string, name: string, namespaces: Namespaces, override: Namespaces) {
  const merged: Namespaces = Object.fromEntries(
    Object.entries(namespaces).map(([key, style]) => [key, { ...style }]),
  );
  for (const [namespace, properties] of Object.entries(override)) {
    const style = merged[namespace];
    if (style === undefined) {
      throw new StyleError(
        `${file}: ${name}Native overrides \`${namespace}\`, which \`${name}\` lacks.`,
      );
    }
    merged[namespace] = Object.fromEntries(
      Object.entries({ ...style, ...properties }).filter(([, value]) => value !== null),
    );
  }
  return merged;
}

/** The native style module of the StyleX style file `file`, as TypeScript code. */
export function emitNativeStyles(file: string, module: StyleModule, values: NativeValues): string {
  const names = new Set(module.styles.map(({ name }) => name));
  for (const override of Object.keys(module.overrides)) {
    if (!names.has(override)) {
      throw new StyleError(`${file}: ${override}Native overrides no \`stylex.create\` export.`);
    }
  }
  const exports = module.styles.map(({ name, namespaces }) => {
    const merged = applyOverride(file, name, namespaces, module.overrides[name] ?? {});
    const body = Object.entries(merged).map(([namespace, style]) => {
      const parts = nativeStyle(`${file}: ${name}.${namespace}`, style, values);
      const fields = Object.entries(parts).map(
        ([part, code]) => `${part}: ${typeof code === 'string' ? code : objectCode(code)}`,
      );
      return `${namespace}: { ${fields.join(', ')} }`;
    });
    return { name, code: `({ ${body.join(', ')} }) as const` };
  });
  const code = exports.map(({ code: body }) => body).join('\n');
  return [
    `// Generated by tools/design-tokens.ts from ${file}. Run \`bun run tokens\` after changing it.`,
    ...(code.includes('nativeMetrics.')
      ? ["import * as NativeTokens from '@repo/design-system/ui/native-tokens';"]
      : []),
    "import type { NativePalette } from '@repo/design-system/ui/native-tokens';",
    '',
    ...exports.map(
      ({ name, code: body }) =>
        // Each export names the palette `_t` when its own body reads no color, so no parameter goes unused.
        `/** The native style of \`${name}\`: \`view\` and \`text\` at rest, then each state. */\nexport const ${name} = (${/\bt\./u.test(body) ? 't' : '_t'}: NativePalette) => ${body};`,
    ),
    '',
  ].join('\n');
}
