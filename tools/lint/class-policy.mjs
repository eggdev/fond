/**
 * The token lint. Each rule enforces one line of
 * docs/principles/design-tokens.md or docs/principles/compositor-only-motion.md
 * in code that Stylelint does not see: the classes in TSX and Effect UI
 * builders, and the style objects of product code.
 *
 * - `known-tokens` checks each color, type, radius, shadow and size class against
 *   the roles of theme.css, which tools/design-tokens.ts writes to
 *   `theme-roles.json`. An unknown class renders nothing.
 * - `raw-style-values` checks the literal values of `.style({…})`, `style:`
 *   and `StyleSheet.create` in `apps/` and `features/`.
 *
 * A `:root` variable that theme.css marks `@private <owner>` belongs to that
 * component: `known-tokens` refuses it outside packages/design-system, and
 * `raw-style-values` refuses it in product code.
 *
 * tools/style-tokens.ts reads StyleX files with `styleValueProblem` below.
 * Old findings wait in `.clutch/design-baseline.json`; the reader is a copy
 * of the one in component-policy.mjs, because a plugin imports no other file
 * of this repository. See docs/contributing/setup/lint-rules.md#tailwind-classes.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** The JSX attributes and object keys that hold classes. */
const classAttributes = new Set(['className', 'class']);

/** The helpers whose string arguments are classes. */
const classHelpers = new Set(['cn', 'clsx', 'cx', 'cva', 'tv', 'twMerge', 'twJoin']);

/** AST fields that point back up the tree or hold positions. */
const skippedKeys = new Set(['parent', 'loc', 'range', 'start', 'end']);

/** The generated roles of theme.css, from the repository root. */
export const rolesFile = 'packages/design-system/ui/theme-roles.json';

/** Splits a class into its variants and its utility, at each `:` outside brackets. */
export function splitClass(token) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const char of token) {
    if (char === '[' || char === '(') {
      depth += 1;
    } else if (char === ']' || char === ')') {
      depth -= 1;
    }
    if (char === ':' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  const utility = current.replaceAll(/^!|!$/gu, '').replace(/^-/u, '');
  return { variants: parts, utility };
}

/**
 * The rule that a class breaks, or null. A duration or a delay reads a speed
 * token through the variable shorthand, such as `duration-(--speed-quick)`.
 */
export function classProblem(token) {
  const { variants, utility } = splitClass(token);
  if (variants.includes('dark')) {
    return 'no-dark-variant';
  }
  if (utility.includes('[')) {
    return 'no-arbitrary-values';
  }
  if (
    /^(?:duration|delay)-/u.test(utility) &&
    !/^(?:duration|delay)-\(--speed-[\w-]+\)$/u.test(utility)
  ) {
    return 'speed-tokens-only';
  }
  if (utility === 'transition-all') {
    return 'no-transition-all';
  }
  return null;
}

/** The sizes Tailwind writes without a theme: spacing steps, fractions and keywords. */
const sizeKeyword =
  /^(?:\d+(?:\.\d+)?|\d+\/\d+|auto|px|full|screen|[sld]?v[wh]|min|max|fit|none|lh)$/u;

/**
 * The utilities whose value names a theme role: the namespaces it may name
 * and the values Tailwind gives it without a theme (widths, styles, sides).
 * Tailwind's own grammar, so no project role appears here.
 */
const tokenUtilities = [
  [
    /^bg-(.*)$/u,
    ['color'],
    /^(?:none|fixed|local|scroll|cover|contain|auto|center|top|bottom|left|right|(?:left|right)-(?:top|bottom)|repeat(?:-.+)?|no-repeat|(?:clip|origin|blend|size|position|linear|radial|conic|gradient)(?:-.+)?)$/u,
  ],
  [
    /^text-(?!shadow-)(.*)$/u,
    ['text', 'color'],
    /^(?:left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip)$/u,
  ],
  [
    /^border(?:-[xytrblse])?(?:-(.*))?$/u,
    ['color'],
    /^(?:\d+|solid|dashed|dotted|double|hidden|none|collapse|separate|spacing(?:-.+)?)$/u,
  ],
  [/^divide-(.*)$/u, ['color'], /^(?:[xy](?:-\d+|-reverse)?|solid|dashed|dotted|double|none)$/u],
  [/^outline-(.*)$/u, ['color'], /^(?:\d+|none|hidden|solid|dashed|dotted|double|offset-.+)$/u],
  [/^(?:inset-)?ring(?:-offset)?-(.*)$/u, ['color'], /^(?:\d+|inset)$/u],
  [/^(?:fill|stroke|caret|accent|placeholder)-(.*)$/u, ['color'], /^(?:none|auto|\d+)$/u],
  [/^(?:from|via|to)-(.*)$/u, ['color'], /^\d+%$/u],
  [
    /^decoration-(.*)$/u,
    ['color'],
    /^(?:\d+|auto|from-font|solid|double|dotted|dashed|wavy|clone|slice)$/u,
  ],
  [/^(inset-shadow|drop-shadow|text-shadow|shadow)(?:-(.*))?$/u, null, /^none$/u],
  [
    /^rounded(?:-(?:ss|se|ee|es|tl|tr|br|bl|[trblse]))?(?:-(.*))?$/u,
    ['radius'],
    /^(?:none|full)$/u,
  ],
  [/^font-(.*)$/u, ['font-weight', 'font'], /^(?:stretch-.+|features-.+)$/u],
  [/^tracking-(.*)$/u, ['tracking'], null],
  [/^(?:min-|max-)?w-(.*)$/u, ['container', 'spacing'], sizeKeyword],
  [/^basis-(.*)$/u, ['container', 'spacing'], sizeKeyword],
  [/^(?:(?:min-|max-)?h|size)-(.*)$/u, ['spacing'], sizeKeyword],
  [/^leading-(.*)$/u, ['leading'], /^(?:none|\d+(?:\.\d+)?)$/u],
];

/** Values every color utility takes without a theme. */
const colorKeyword = /^(?:inherit|current|transparent)$/u;

/**
 * The role that a class names and the namespaces it may come from, or null
 * for a class that names no role: a keyword, an arbitrary value or a utility
 * outside the token namespaces.
 */
export function tokenOf(utility) {
  for (const [pattern, families, keywords] of tokenUtilities) {
    const match = pattern.exec(utility);
    if (match) {
      const shadow = families === null;
      const value = shadow ? match[2] : match[1];
      const named = shadow ? [match[1], 'color'] : families;
      if (value === undefined) {
        return shadow || named.includes('radius') ? { value: '', families: named } : null;
      }
      const bare = value.replace(/\/[\w.[\]()%-]+$/u, '');
      if (bare.includes('[') || keywords?.test(bare) || colorKeyword.test(bare)) {
        return null;
      }
      return { value: bare, families: named };
    }
  }
  return null;
}

/** The roles of theme.css as tools/design-tokens.ts writes them, and Tailwind's defaults. `private` maps each private variable to its owner. */
function readRoles(root) {
  const file = path.join(root, rolesFile);
  if (!existsSync(file)) {
    return null;
  }
  const roles = JSON.parse(readFileSync(file, 'utf-8'));
  const defaults = new Map();
  const tailwind = path.join(root, 'node_modules/tailwindcss/theme.css');
  if (existsSync(tailwind)) {
    for (const [, name, value] of readFileSync(tailwind, 'utf-8').matchAll(
      /--([\w.-]+):\s*([^;]+);/gu,
    )) {
      defaults.set(name, value.trim());
    }
  }
  return { ...roles, private: roles.private ?? {}, variables: new Set(roles.variables), defaults };
}

/** sRGB channel to linear light. */
const linear = (channel) =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

/** A CSS number, where a percentage counts against `scale`. */
const cssNumber = (part, scale) =>
  part?.endsWith('%') ? (Number(part.slice(0, -1)) / 100) * scale : Number(part);

/** A color as OKLCH lightness, chroma, hue and alpha, or null when the text is not one. */
export function parseColor(text) {
  const value = String(text).trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/u.exec(value)?.[1];
  let rgb = null;
  let alpha = 1;
  if (hex) {
    const full = hex.length <= 4 ? [...hex].map((digit) => digit + digit).join('') : hex;
    rgb = [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16) / 255);
    alpha = full.length === 8 ? Number.parseInt(full.slice(6), 16) / 255 : 1;
  }
  const fn = /^(rgba?|oklch)\(([^)]*)\)$/u.exec(value);
  if (fn) {
    const parts = fn[2].split(/[\s,/]+/u).filter(Boolean);
    alpha = parts[3] === undefined ? 1 : cssNumber(parts[3], 1);
    if (fn[1] === 'oklch') {
      return {
        l: cssNumber(parts[0], 1),
        c: cssNumber(parts[1], 0.4),
        h: cssNumber(parts[2], 1) || 0,
        alpha,
      };
    }
    rgb = parts.slice(0, 3).map((part) => cssNumber(part, 255) / 255);
  }
  if (!rgb || rgb.some((channel) => Number.isNaN(channel))) {
    return null;
  }
  const [r, g, b] = rgb.map(linear);
  const lms = [
    0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
    0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
    0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
  ].map(Math.cbrt);
  const l = 0.2104542553 * lms[0] + 0.793617785 * lms[1] - 0.0040720468 * lms[2];
  const a = 1.9779984951 * lms[0] - 2.428592205 * lms[1] + 0.4505937099 * lms[2];
  const bb = 0.0259040371 * lms[0] + 0.7827717662 * lms[1] - 0.808675766 * lms[2];
  return { l, c: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360, alpha };
}

/** A length in pixels (rem at 16), an em length, or a plain number, with its unit. */
function parseSize(text) {
  const match = /^(-?\d*\.?\d+)(px|rem|em)?$/u.exec(String(text).trim());
  if (!match) {
    return null;
  }
  const number = Number(match[1]);
  return match[2] === 'rem'
    ? { size: number * 16, unit: 'px' }
    : { size: number, unit: match[2] ?? '' };
}

/**
 * How far one value is from another, and whether they are close enough to be
 * one role: colors within 0.02 in OKLCH lightness and chroma and 10° of hue,
 * sizes within 1px. Null when the two cannot be compared.
 */
export function valueDistance(target, candidate) {
  const [x, y] = [parseColor(target), parseColor(candidate)];
  if (x && y) {
    const hue = Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h));
    const close =
      Math.abs(x.l - y.l) <= 0.02 &&
      Math.abs(x.c - y.c) <= 0.02 &&
      (Math.max(x.c, y.c) < 0.02 || hue <= 10) &&
      Math.abs(x.alpha - y.alpha) <= 0.05;
    const radians = Math.PI / 180;
    const distance =
      Math.hypot(
        x.l - y.l,
        x.c * Math.cos(x.h * radians) - y.c * Math.cos(y.h * radians),
        x.c * Math.sin(x.h * radians) - y.c * Math.sin(y.h * radians),
      ) + Math.abs(x.alpha - y.alpha);
    return { distance, close };
  }
  const [p, q] = [parseSize(target), parseSize(candidate)];
  if (p && q && p.unit === q.unit) {
    const distance = Math.abs(p.size - q.size);
    const limit = { px: 1, em: 0.005 }[p.unit] ?? 0.01;
    return { distance, close: distance <= limit };
  }
  return null;
}

/** The edit distance of two words, for a role with no comparable value. */
function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (const [i, x] of [...a].entries()) {
    const next = [i + 1];
    for (const [j, y] of [...b].entries()) {
      next.push(Math.min(row[j + 1] + 1, next[j] + 1, row[j] + (x === y ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length];
}

/**
 * The roles nearest to a value that is not one: the roles close enough to be
 * the same, or else up to three nearest (within half again the nearest
 * distance). Each is `{ family, role }`. A value
 * Tailwind's default theme knows (`gray-500`, `sm`) is compared by its value
 * with the roles of that namespace; a value with nothing to compare lists up
 * to six roles by name.
 */
export function nearestRoles(roles, families, value, target = null) {
  const known = families.find((family) => roles.defaults.has(`${family}-${value}`));
  const candidates = (known ? [known] : families).flatMap((family) =>
    (roles.families[family] ?? []).map((role) => ({ family, role })),
  );
  const own = target ?? (known ? roles.defaults.get(`${known}-${value}`) : null);
  const ranked = own
    ? candidates
        .map((item) => ({
          ...item,
          ...valueDistance(own, roles.values[`${item.family}-${item.role}`]),
        }))
        .filter((item) => item.distance !== undefined)
        .toSorted((a, b) => a.distance - b.distance)
    : [];
  if (ranked.length > 0) {
    const close = ranked.filter((item) => item.close);
    const best = ranked[0].distance;
    const near = ranked.filter((item) => item.distance <= Math.max(best * 1.5, best + 0.02));
    return close.length > 0 ? close : near.slice(0, 3);
  }
  if (target !== null) {
    return [];
  }
  return candidates
    .map((item) => ({ ...item, distance: editDistance(value, item.role) }))
    .toSorted((a, b) => a.distance - b.distance || a.role.localeCompare(b.role))
    .slice(0, 6);
}

/** A list of choices as prose: `a`, `a` or `b`, and "one of `a`, `b` or `c`, by job". */
function choices(items) {
  const shown = items.map((item) => `\`${item}\``);
  if (shown.length <= 1) {
    return shown[0] ?? 'a role of theme.css';
  }
  return `one of ${shown.slice(0, -1).join(', ')} or ${shown.at(-1)}, by job`;
}

/**
 * The problem with a class that names a role, or null: a role theme.css does
 * not declare, a deprecated one, or a variable it does not declare. With
 * `outside`, for a file outside packages/design-system, a private variable is
 * a problem too.
 */
export function tokenProblem(token, roles, outside = false) {
  const { utility } = splitClass(token);
  const found = roles && tokenOf(utility);
  if (!found) {
    return null;
  }
  const prefix = utility.slice(0, utility.length - found.value.length).replace(/-?$/u, '-');
  const variable = /^\((?:[\w-]+:)?--([\w-]+)\)$/u.exec(found.value)?.[1];
  if (variable) {
    const owner = outside ? roles.private?.[variable] : undefined;
    if (owner) {
      return { kind: 'private', variable, owner };
    }
    return roles.variables.has(variable) ? null : { kind: 'unknownVariable', variable };
  }
  const declared = found.families.find((family) =>
    found.value === ''
      ? roles.variables.has(family)
      : roles.families[family]?.includes(found.value),
  );
  const deprecated = declared && roles.deprecated[`${declared}-${found.value}`];
  if (declared && !deprecated) {
    return null;
  }
  const named = deprecated?.length ? deprecated : null;
  const suggested =
    named ?? nearestRoles(roles, found.families, found.value).map(({ role }) => role);
  return {
    kind: deprecated ? 'deprecated' : 'unknown',
    family: found.families.join(' or '),
    suggestion: choices([...new Set(suggested)].map((role) => `${prefix}${role}`)),
  };
}

/** Properties whose whole value is a color, such as `color`, `background`, `fill` or `borderTopColor`. */
const colorProperty = /^(?:color|background|fill|stroke)$|Color$/u;
/** Shorthands that hold a color among other words, such as `border: 'var(--line) solid'`. */
const colorShorthand =
  /^(?:border(?:Top|Right|Bottom|Left|Inline|Block)?(?:Start|End)?|outline|boxShadow|textShadow|textDecoration|columnRule)$/u;
/** The words a color shorthand may hold besides tokens: line styles, shadow and decoration keywords. */
const shorthandWord =
  /^(?:solid|dashed|dotted|double|groove|ridge|inset|outset|none|hidden|underline|overline|line-through|wavy|auto|transparent|currentcolor|inherit|initial|unset)$/iu;
/** Properties that take a plain number, as a Tailwind class such as `opacity-50` or `flex-1` writes it. */
const numberProperty = /^(?:opacity|flex|flexGrow|flexShrink|order|zIndex|border\w*Width)$/u;
/** Color keywords that name no value of their own. */
const keywordColor = /^(?:transparent|currentcolor|inherit)$/iu;
const rawColor = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch|color)\(/iu;
/** A length or a time written out, such as `13px`, `1rem` or `300ms`. A percentage is allowed, as `w-full` writes `100%`. */
const rawLength = /\d(?:\.\d+)?(?:px|rem|em|ch|vh|vw|dvh|svh|lvh|ms|s)\b/u;
const variableRead = /var\(--([\w-]+)\)/gu;

/** The problem with the color in one value, or null when every color in it is a token. */
function colorProblem(property, text) {
  if (rawColor.test(text)) {
    return { kind: 'color', text: `\`${text}\` is a raw color; use a color token` };
  }
  if (colorProperty.test(property) && !text.startsWith('var(') && !keywordColor.test(text)) {
    return { kind: 'color', text: `\`${text}\` is not a color token` };
  }
  if (!colorShorthand.test(property)) {
    return null;
  }
  const word = text
    .replaceAll(/var\([^)]*\)|calc\([^)]*\)/gu, ' ')
    .split(/[\s,]+/u)
    .find((part) => /^[a-z-]+$/iu.test(part) && !shorthandWord.test(part));
  return word ? { kind: 'color', text: `\`${word}\` in \`${text}\` is not a color token` } : null;
}

/**
 * The problem with one value of a style property, or null when it keeps
 * the token rules: `{ kind, text }`, where kind is `color`, `size`,
 * `variable` or `motion`. tools/style-tokens.ts prints `text`.
 */
export function styleValueProblem(property, value, themeVariables) {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'number') {
    return value === 0 || numberProperty.test(property)
      ? null
      : { kind: 'size', text: `\`${value}\` is a raw size; use a token` };
  }
  const text = String(value)
    .replace(/\s*!important$/u, '')
    .trim();
  for (const [, name = ''] of text.matchAll(variableRead)) {
    if (!themeVariables.has(name)) {
      return { kind: 'variable', text: `\`var(--${name})\` is not a theme variable` };
    }
  }
  if (property === 'transition') {
    return {
      kind: 'motion',
      text: 'the `transition` shorthand tweens every property; name them in `transitionProperty` and use a speed token',
    };
  }
  if (property === 'transitionProperty' && /\ball\b/u.test(text)) {
    return { kind: 'motion', text: '`all` tweens every property; name each property' };
  }
  if (
    /^(?:transition|animation)(?:Duration|Delay)$/u.test(property) &&
    !text.startsWith('var(--speed-')
  ) {
    return { kind: 'motion', text: `\`${text}\` is not a speed token` };
  }
  const color = colorProblem(property, text);
  if (color) {
    return color;
  }
  return rawLength.test(text.replaceAll(variableRead, ''))
    ? { kind: 'size', text: `\`${text}\` is a raw size or time; use a token` }
    : null;
}

/** The native metrics that a size property may name, by the metric's name. */
const metricFor = [
  [/^(?:border\w*Radius)$/u, /^radius/u],
  [/^fontSize$/u, /^text/u],
  [/^lineHeight$/u, /LineHeight$/u],
  [/^letterSpacing$/u, /Tracking$/u],
];

/**
 * The token to use for a raw style value, or null when no token is close: a
 * color role close to the color, a native metric equal to a number, or a
 * multiple of the native spacing.
 */
export function styleSuggestion(roles, property, value) {
  if (typeof value === 'string' && parseColor(value)) {
    const near = nearestRoles(roles, ['color'], '', value).filter((item) => item.close);
    if (near.length === 0) {
      return null;
    }
    return near.length === 1
      ? `the \`${near[0].role}\` role`
      : choices(near.map(({ role }) => role));
  }
  const metrics = roles.native?.metrics ?? {};
  if (typeof value !== 'number') {
    return null;
  }
  const kind = metricFor.find(([pattern]) => pattern.test(property))?.[1];
  const named = Object.keys(metrics).filter(
    (key) =>
      metrics[key] === value &&
      (kind ? kind.test(key) : !/^(?:radius|text)|LineHeight$|Tracking$/u.test(key)),
  );
  if (named.length > 0) {
    return choices(named.map((key) => `nativeMetrics.${key}`));
  }
  const { spacing } = metrics;
  return !kind && typeof spacing === 'number' && value % spacing === 0
    ? `\`nativeMetrics.spacing * ${value / spacing}\``
    : null;
}

/** Each string literal and template part in a node, with the node that holds it. */
function strings(node, found = []) {
  if (!node || typeof node !== 'object') {
    return found;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      strings(item, found);
    }
    return found;
  }
  if (node.type === 'Literal' && typeof node.value === 'string') {
    found.push({ node, text: node.value });
    return found;
  }
  if (node.type === 'TemplateElement') {
    found.push({ node, text: node.value.cooked ?? node.value.raw });
    return found;
  }
  for (const [key, value] of Object.entries(node)) {
    if (!skippedKeys.has(key)) {
      strings(value, found);
    }
  }
  return found;
}

/** The name of a non-computed object property, or null. */
const keyOf = (property) => {
  if (property?.type !== 'Property' || property.computed) {
    return null;
  }
  return property.key.type === 'Identifier' ? property.key.name : String(property.key.value);
};

/**
 * Calls `check` once with each class string in the file: class attributes,
 * class helpers, `.class(…)` calls and `className:` or `class:` properties.
 * A helper inside an attribute is reached from both, so each string is
 * checked once.
 */
function classStrings(check) {
  const seen = new WeakSet();
  const checkEach = (items) => {
    for (const item of items) {
      if (!seen.has(item.node)) {
        seen.add(item.node);
        check(item);
      }
    }
  };
  return {
    JSXAttribute(node) {
      if (node.name.type === 'JSXIdentifier' && classAttributes.has(node.name.name)) {
        checkEach(strings(node.value));
      }
    },
    Property(node) {
      if (classAttributes.has(keyOf(node))) {
        checkEach(strings(node.value));
      }
    },
    CallExpression(node) {
      if (node.callee.type === 'Identifier' && classHelpers.has(node.callee.name)) {
        checkEach(strings(node.arguments));
      } else if (
        node.callee.type === 'MemberExpression' &&
        !node.callee.computed &&
        node.callee.property.type === 'Identifier' &&
        node.callee.property.name === 'class'
      ) {
        checkEach(strings(node.arguments));
      }
    },
  };
}

const roots = new Map();
/** The repository that holds a file, as `repositoryOf` in component-policy.mjs. */
function repositoryOf(file) {
  const folder = path.dirname(file);
  if (!roots.has(folder)) {
    const manifest = path.join(folder, 'package.json');
    const isRoot =
      existsSync(manifest) && JSON.parse(readFileSync(manifest, 'utf-8')).workspaces !== undefined;
    const parent = path.dirname(folder);
    roots.set(folder, isRoot || parent === folder ? folder : repositoryOf(folder));
  }
  return roots.get(folder);
}

const states = new Map();
/** The repository, the file from its root, the roles and the baseline, for one linted file. */
function locate(context) {
  const filename = path.resolve(context.filename ?? context.getFilename());
  const root = repositoryOf(filename);
  if (!states.has(root)) {
    const baseline = path.join(root, '.clutch/design-baseline.json');
    states.set(root, {
      roles: readRoles(root),
      baseline: existsSync(baseline)
        ? (JSON.parse(readFileSync(baseline, 'utf-8')).findings ?? {})
        : {},
    });
  }
  return { file: path.relative(root, filename).split(path.sep).join('/'), ...states.get(root) };
}

/**
 * Reports a finding unless the baseline still counts it, as
 * `baselineReporter` in component-policy.mjs: by the whitespace-collapsed
 * source text of `range`. `REPO_LINT_ALL=1` reports every finding.
 */
function baselineReporter(context, rule) {
  const { file, baseline } = locate(context);
  const allowed = process.env.REPO_LINT_ALL === '1' ? {} : (baseline[file]?.[rule] ?? {});
  const seen = new Map();
  return (range, messageId, data) => {
    const key = context.sourceCode.text.slice(range[0], range[1]).replaceAll(/\s+/gu, ' ').trim();
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count > (allowed[key] ?? 0)) {
      context.report({ node: { range }, messageId, data });
    }
  };
}

/** The source range of `token` inside a string node, or the whole node when escapes hide it. */
function tokenRange(context, node, token, from) {
  const at = context.sourceCode.text.slice(node.range[0], node.range[1]).indexOf(token, from);
  return at === -1 ? node.range : [node.range[0] + at, node.range[0] + at + token.length];
}

/** Calls `report` with each class token of the file and its range. */
function eachToken(context, report) {
  return classStrings(({ node, text }) => {
    let from = 0;
    for (const token of text.split(/\s+/u).filter(Boolean)) {
      const range = tokenRange(context, node, token, from);
      from = range[1] - node.range[0];
      report(token, range);
    }
  });
}

function tokenRule(name, message) {
  return {
    meta: { type: 'problem', schema: [], messages: { [name]: message } },
    create(context) {
      const report = baselineReporter(context, `repo-classes/${name}`);
      return eachToken(context, (token, range) => {
        if (classProblem(token) === name) {
          report(range, name, { token });
        }
      });
    },
  };
}

const knownTokens = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      unknown:
        '`{{token}}` names no {{family}} role of theme.css, so it renders nothing. Use {{suggestion}}, because each role holds a measured value for one job. See DESIGN.md.',
      deprecated:
        '`{{token}}` names a deprecated role. Use {{suggestion}}, because a deprecated role goes away in a later restyle. See DESIGN.md.',
      unknownVariable:
        '`{{token}}` reads `--{{variable}}`, which theme.css does not declare. Use a declared role, because an undeclared variable renders nothing. See DESIGN.md.',
      private:
        '`{{token}}` reads `--{{variable}}`, which is private to {{owner}}. Use that component, or a public role, because a private variable changes with its component, not with its job. See docs/design/tokens.md.',
    },
  },
  create(context) {
    const { file, roles } = locate(context);
    if (!roles) {
      return {};
    }
    const outside = !file.startsWith('packages/design-system/');
    const report = baselineReporter(context, 'repo-classes/known-tokens');
    return eachToken(context, (token, range) => {
      const problem = classProblem(token) ? null : tokenProblem(token, roles, outside);
      if (problem) {
        report(range, problem.kind, { token, ...problem });
      }
    });
  },
};

/** The first private variable that a style value reads, with its owner, or undefined. */
function privateRead(literal, roles) {
  const read =
    typeof literal === 'string'
      ? [...literal.matchAll(variableRead)].find(([, name]) => roles.private[name])
      : undefined;
  return read ? { variable: read[1], owner: roles.private[read[1]] } : undefined;
}

/** Whether a file is product code: `apps/` or `features/`, not a test or a gallery demo. */
const isProduct = (file) =>
  /^(?:apps|features)\//u.test(file) &&
  !/(?:^|\/)(?:test|testing)\//u.test(file) &&
  !/\.(?:test|spec|pw|journey)\.[cm]?[jt]sx?$/u.test(file) &&
  !/(?:^|\/)gallery(?:-[^/]+)?\.[cm]?[jt]sx?$/u.test(file);

const rawStyleValues = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      raw: '`{{value}}` in `{{property}}` is {{what}}. Use {{suggestion}}, so the value follows the theme and changes in one place. See docs/principles/design-tokens.md.',
      private:
        '`{{value}}` in `{{property}}` reads `--{{variable}}`, which is private to {{owner}}. Use that component, or a public role, because a private variable changes with its component, not with its job. See docs/design/tokens.md.',
    },
  },
  create(context) {
    const { file, roles } = locate(context);
    if (!roles || !isProduct(file)) {
      return {};
    }
    const report = baselineReporter(context, 'repo-classes/raw-style-values');
    const what = {
      color: 'a raw color',
      size: 'a raw size',
      variable: 'a variable that theme.css does not declare',
      motion: 'motion outside the speed tokens',
    };
    const fallback = {
      color: 'a color role of theme.css',
      size: 'a size token: a class, `var(--spacing)` or `nativeMetrics`',
      variable: 'a variable of theme.css',
      motion: 'a speed token and named properties',
    };
    const inspect = (style) => {
      for (const property of style?.type === 'ObjectExpression' ? style.properties : []) {
        const key = keyOf(property);
        const { value } = property;
        if (key !== null && value?.type === 'ObjectExpression') {
          inspect(value);
        }
        const literal =
          value?.type === 'UnaryExpression' &&
          value.operator === '-' &&
          value.argument.type === 'Literal'
            ? -value.argument.value
            : value?.type === 'Literal' && value.value;
        const hidden = key === null ? undefined : privateRead(literal, roles);
        if (hidden) {
          report(property.range, 'private', { value: literal, property: key, ...hidden });
          continue;
        }
        const problem =
          key !== null && (typeof literal === 'string' || typeof literal === 'number')
            ? styleValueProblem(key, literal, roles.variables)
            : null;
        if (problem) {
          report(property.range, 'raw', {
            value: String(literal),
            property: key,
            what: what[problem.kind],
            suggestion: styleSuggestion(roles, key, literal) ?? fallback[problem.kind],
          });
        }
      }
    };
    return {
      CallExpression(node) {
        const { callee } = node;
        const method =
          callee.type === 'MemberExpression' && !callee.computed ? callee.property.name : null;
        if (method === 'style') {
          inspect(node.arguments[0]);
        } else if (method === 'prop' && node.arguments[0]?.value === 'style') {
          inspect(node.arguments[1]);
        } else if (method === 'create' && callee.object.name === 'StyleSheet') {
          for (const property of node.arguments[0]?.properties ?? []) {
            inspect(property.value);
          }
        }
      },
      Property(node) {
        if (keyOf(node) === 'style') {
          inspect(node.value);
        }
      },
    };
  },
};

export default {
  meta: { name: 'repo-classes' },
  rules: {
    'no-arbitrary-values': tokenRule(
      'no-arbitrary-values',
      '`{{token}}` holds an arbitrary value. Use a token role, or add one, so each value stays on the shared scale and changes in one place. See docs/principles/design-tokens.md.',
    ),
    'speed-tokens-only': tokenRule(
      'speed-tokens-only',
      '`{{token}}` sets its own time. Use a speed token, such as `duration-(--speed-quick)`, because reduced motion sets every speed token to zero. See docs/principles/compositor-only-motion.md.',
    ),
    'no-transition-all': tokenRule(
      'no-transition-all',
      '`{{token}}` animates layout properties too. Name the property, such as `transition-colors` or `transition-transform`, because an animated layout property drops frames. See docs/principles/compositor-only-motion.md.',
    ),
    'no-dark-variant': tokenRule(
      'no-dark-variant',
      '`{{token}}` styles one scheme. Use a role, because its value changes with the scheme and keeps both schemes right. See docs/principles/design-tokens.md.',
    ),
    'known-tokens': knownTokens,
    'raw-style-values': rawStyleValues,
  },
};
