import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import * as NativeStyles from '@tools/native-styles';
import type { Namespaces, NativeValues, StyleModule } from '@tools/native-styles';
import { styleTokenProblems } from '@tools/style-tokens';
import * as ThemeRoles from '@tools/theme-roles';
import { Option, Predicate } from 'effect';

/**
 * Generates, from theme.css, the native palette and sizes, the typed StyleX
 * tokens, and the native style of each shared StyleX style file. `--check`
 * fails when a generated file is stale. See docs/contributing/architecture/styling.md.
 */
const root = path.resolve(import.meta.dirname, '..');
const ui = path.join(root, 'packages/design-system/ui');
const source = readFileSync(path.join(ui, 'theme.css'), 'utf-8');
/**
 * Colors that only native reads, with no class of their own, so `@theme inline`
 * does not hold them. Each color role of `@theme inline` joins the native
 * palette on its own: see `paletteRoles`.
 */
const nativeOnlyColors = [
  'notification-success-line',
  'notification-success-bg',
  'notification-warning-line',
  'notification-warning-bg',
  'notification-error-line',
  'notification-error-bg',
  'drawer-scrim',
];
const camel = (name: string) =>
  name.replaceAll(/-([a-z\d])/gu, (_, letter: string) => letter.toUpperCase());
const value = (name: string) => {
  const raw = source.match(new RegExp(`--${name}:\\s*([^;]+);`, 'u'))?.[1];
  if (!raw) {
    throw new Error(`Missing --${name}.`);
  }
  if (raw.endsWith('rem')) {
    return Number(raw.slice(0, -3)) * 16;
  }
  return raw.endsWith('px') ? Number(raw.slice(0, -2)) : Number(raw);
};
const lineHeight = (name: string) => Math.round(value(name) * value(`${name}--line-height`));
const fontFamily = source.match(/--font-sans:\s*'([^']+)'/u)?.[1];
if (!fontFamily) {
  throw new Error('The shared sans font must start with a quoted family name.');
}
/** Each native size, and the theme variable it comes from. */
const sizeVars = {
  spacing: 'spacing',
  hairline: 'spacing-hairline',
  cardTitleTracking: 'tracking-card-title',
  badgeSmallTracking: 'tracking-badge-small',
  sidebarTracking: 'tracking-sidebar-label',
  controlHeight: 'spacing-control',
  rowHeight: 'spacing-row',
  radiusControl: 'radius-control',
  radiusSurface: 'radius-surface',
  radiusPill: 'radius-pill',
  textCaption: 'text-caption',
  textBody: 'text-body',
  textLabel: 'text-label',
  textTitle: 'text-title',
  textHeading: 'text-heading',
};
/** Each native line height in points, and the text size it comes from. */
const lineHeightVars = {
  labelLineHeight: 'text-label',
  captionLineHeight: 'text-caption',
  bodyLineHeight: 'text-body',
  titleLineHeight: 'text-title',
  headingLineHeight: 'text-heading',
};
const nativeMetrics = {
  monoFamily: source.match(/--font-mono:\s*'([^']+)'/u)?.[1] ?? 'monospace',
  fontFamily,
  ...Object.fromEntries(Object.entries(sizeVars).map(([key, name]) => [key, value(name)])),
  ...Object.fromEntries(
    Object.entries(lineHeightVars).map(([key, name]) => [key, lineHeight(name)]),
  ),
};

/** The declarations of one `@theme` block, comments removed. */
const themeBlock = (prelude: string) => {
  const start = source.indexOf(`${prelude} {`);
  if (start === -1) {
    throw new Error(`theme.css has no \`${prelude}\` block.`);
  }
  const block = source
    .slice(start, source.indexOf('\n}', start))
    .replaceAll(/\/\*[\s\S]*?\*\//gu, '');
  return [...block.matchAll(/--([\w-]+):\s*([^;]+);/gu)].map(
    ([, name = '', raw = '']) => [name, raw.replaceAll(/\s+/gu, ' ').trim()] as const,
  );
};
/** The native palette: the variable that each color role of `@theme inline` reads, then the native-only colors. */
const paletteRoles = () => [
  ...new Set([
    ...themeBlock('@theme inline').flatMap(([name, raw]) => {
      const read = name.startsWith('color-') ? /^var\(--([\w-]+)\)$/u.exec(raw)?.[1] : undefined;
      return read ? [read] : [];
    }),
    ...nativeOnlyColors,
  ]),
];
const extractPalette = (selectorPrefix: string) => {
  const markerAt = source.indexOf(selectorPrefix);
  if (markerAt === -1) {
    throw new Error(`theme.css is missing \`${selectorPrefix}\`.`);
  }
  const openBrace = source.indexOf('{', markerAt);
  const closeBrace = openBrace === -1 ? -1 : source.indexOf('}', openBrace);
  if (openBrace === -1 || closeBrace === -1) {
    throw new Error(`theme.css has a malformed \`${selectorPrefix}\` block.`);
  }
  const block = source.slice(openBrace + 1, closeBrace);
  return Object.fromEntries(
    paletteRoles().map((role) => {
      const color = block.match(new RegExp(`--${role}:\\s*([^;]+);`, 'u'))?.[1]?.trim();
      if (!color) {
        throw new Error(`The ${selectorPrefix} palette is missing --${role}.`);
      }
      return [camel(role), color];
    }),
  );
};
/** The steps of `space`: each multiple of `--spacing`, as Tailwind writes `p-4`. */
const spaceSteps = Array.from({ length: 16 }, (_, index) => index + 1);
/**
 * The StyleX tokens: each reads its theme variable, so a value lives only in
 * theme.css and a nested `.dark` scheme still applies. The colors and shadows
 * take the value of their inline Tailwind role, which reads the scheme variable.
 */
const stylexTokens = () => {
  const groups: Record<string, Record<string, string>> = {
    color: {},
    shadow: {},
    space: Object.fromEntries(spaceSteps.map((step) => [step, `calc(var(--spacing) * ${step})`])),
    size: {},
    radius: {},
    text: {},
    leading: {},
    font: {},
    weight: {},
    tracking: {},
  };
  const add = (group: string, name: string, token: string) => {
    Option.getOrThrow(Option.fromUndefinedOr(groups[group]))[camel(name)] = token;
  };
  for (const [name, raw] of themeBlock('@theme inline')) {
    const role = /^(color|shadow)-(.+)$/u.exec(name);
    if (role?.[1] && role[2]) {
      add(role[1], role[2], raw);
    }
  }
  for (const [name] of themeBlock('@theme static')) {
    const leading = /^text-(.+)--line-height$/u.exec(name)?.[1];
    const token = /^(spacing|radius|text|font-weight|font|tracking)-(.+)$/u.exec(name);
    if (leading) {
      add('leading', leading, `var(--${name})`);
    } else if (token?.[1] && token[2]) {
      const group = { spacing: 'size', 'font-weight': 'weight' }[token[1]] ?? token[1];
      add(group, token[2], `var(--${name})`);
    }
  }
  return groups;
};

/** What each theme variable is on native, for the native style emitter. */
const nativeValues = (): NativeValues => {
  const variables = new Map<string, string>([
    ['font-sans', 'NativeTokens.nativeMetrics.fontFamily'],
    ['font-mono', 'NativeTokens.nativeMetrics.monoFamily'],
  ]);
  for (const role of paletteRoles()) {
    variables.set(role, `t.${camel(role)}`);
  }
  for (const [key, name] of Object.entries(sizeVars)) {
    variables.set(name, `NativeTokens.nativeMetrics.${key}`);
  }
  for (const [key, name] of Object.entries(lineHeightVars)) {
    variables.set(`${name}--line-height`, `NativeTokens.nativeMetrics.${key}`);
  }
  for (const [name, raw] of themeBlock('@theme static')) {
    if (name.startsWith('font-weight-')) {
      variables.set(name, JSON.stringify(raw));
    }
  }
  return { variables, spacing: 'NativeTokens.nativeMetrics.spacing' };
};

const tokens = stylexTokens();
const created = new WeakSet<object>();
/*
 * Each style file evaluates with `@stylexjs/stylex` swapped for a shim, in
 * which `create` and `defineConsts` return their argument. Style files hold
 * static literals, so evaluating one reads the same values StyleX compiles.
 * The tokens module evaluates to the tokens generated above, so a stale
 * tokens file on disk does not change the result.
 */
Bun.plugin({
  name: 'stylex-shim',
  setup(build) {
    build.module('@stylexjs/stylex', () => ({
      loader: 'object',
      exports: {
        create: (namespaces: object) => {
          created.add(namespaces);
          return namespaces;
        },
        defineConsts: (consts: object) => consts,
        // The rest of the API that a web-only `*.stylex.ts` file calls. Each
        // returns a value that keeps the token rules, so only literals report.
        keyframes: () => 'keyframes',
        firstThatWorks: (...candidates: unknown[]) => candidates[0],
        defineVars: (vars: object) =>
          Object.fromEntries(Object.keys(vars).map((key) => [key, 'inherit'])),
        createTheme: () => ({}),
        defineMarker: () => ({}),
        defaultMarker: () => ({}),
        when: new Proxy({}, { get: () => () => ':when' }),
        props: () => ({}),
      },
    }));
    build.module('@repo/design-system/ui/tokens.stylex', () => ({
      loader: 'object',
      exports: tokens,
    }));
  },
});

/** The `stylex.create` exports and native overrides of one style file. */
async function loadStyleModule(file: string): Promise<StyleModule> {
  const loaded: Record<string, unknown> = await import(file);
  const styles: { name: string; namespaces: Namespaces }[] = [];
  const overrides: Record<string, Namespaces> = {};
  for (const [name, exported] of Object.entries(loaded)) {
    if (!Predicate.isObject(exported)) {
      continue;
    }
    if (created.has(exported)) {
      styles.push({ name, namespaces: exported as Namespaces });
    } else if (name.endsWith('Native')) {
      overrides[name.slice(0, -'Native'.length)] = exported as Namespaces;
    }
  }
  return { styles, overrides };
}

const format = (target: string, code: string) => {
  const formatted = Bun.spawnSync(
    ['bun', 'x', '--no-install', 'oxfmt', '--stdin-filepath', target],
    { stdin: new TextEncoder().encode(code) },
  );
  if (formatted.exitCode !== 0) {
    throw new Error(formatted.stderr.toString());
  }
  return formatted.stdout.toString();
};

const lightPalette = extractPalette(':root {');
const darkPalette = extractPalette(':root.dark');
const generated = new Map<string, string>([
  [
    path.join(ui, 'native-tokens.ts'),
    `// Generated by tools/design-tokens.ts from theme.css.\nexport const nativeTokens = ${JSON.stringify({ light: lightPalette, dark: darkPalette }, null, 2)};\nexport type NativePalette = typeof nativeTokens.light;\nexport const nativeMetrics = ${JSON.stringify(nativeMetrics, null, 2)};\n`,
  ],
  [
    path.join(ui, 'tokens.stylex.ts'),
    [
      '// Generated by tools/design-tokens.ts from theme.css. Run `bun run tokens` after changing it.',
      "import * as stylex from '@stylexjs/stylex';",
      '',
      ...Object.entries(tokens).map(
        ([group, entries]) =>
          `/**\n * Every token group stays generated, so a style file can use any of them.\n * @public\n */\nexport const ${group} = stylex.defineConsts(${JSON.stringify(entries, null, 2)});`,
      ),
      '',
    ].join('\n'),
  ],
  [
    path.join(ui, 'theme-roles.json'),
    JSON.stringify({
      generated:
        'By tools/design-tokens.ts from theme.css. Run `bun run tokens` after changing it.',
      ...ThemeRoles.themeRoles(
        source,
        [...themeBlock('@theme inline'), ...themeBlock('@theme static')],
        {
          palette: lightPalette,
          metrics: nativeMetrics,
        },
      ),
    }),
  ],
]);

const stylesDir = path.join(ui, 'styles');
const nativeStylesDir = path.join(ui, 'native/styles');
const styleFiles = existsSync(stylesDir)
  ? readdirSync(stylesDir)
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .toSorted()
  : [];
/**
 * `--only <name>...` regenerates the native style of the named style files
 * (with or without `.ts`) and leaves every other file alone, so one file
 * that is mid-edit does not stop the rest. Without it, every file is checked.
 */
const onlyAt = process.argv.indexOf('--only');
const only =
  onlyAt === -1
    ? undefined
    : new Set(
        process.argv
          .slice(onlyAt + 1)
          .filter((name) => !name.startsWith('--'))
          .map((name) => `${path.basename(name).replace(/\.ts$/u, '')}.ts`),
      );
const unknown = only ? [...only].filter((file) => !styleFiles.includes(file)) : [];
if (unknown.length > 0) {
  throw new Error(`No such style file in ${path.relative(root, stylesDir)}: ${unknown.join(', ')}`);
}
const values = nativeValues();
/** Each variable that theme.css declares, so a style file names only theme variables. */
const themeVariables = new Set([...source.matchAll(/--([\w-]+):/gu)].map(([, name = '']) => name));
/**
 * `--stylex-problems [file...]` prints, as JSON, the token problems of each
 * web-only `*.stylex.ts` file in the design system (or of the named files),
 * and writes nothing. tools/check-design-system.ts holds them in the design
 * baseline, because the shared style files above must pass outright.
 */
if (process.argv.includes('--stylex-problems')) {
  const named = process.argv.slice(process.argv.indexOf('--stylex-problems') + 1);
  const files = (
    named.length > 0
      ? named.map((file) => path.resolve(root, file))
      : [...new Bun.Glob('**/*.stylex.ts').scanSync(ui)].map((file) => path.join(ui, file))
  )
    .filter((file) => file.startsWith(`${ui}/`) && file.endsWith('.stylex.ts'))
    .filter((file) => !file.startsWith(`${stylesDir}/`) && !file.startsWith(`${nativeStylesDir}/`))
    .filter((file) => path.basename(file) !== 'tokens.stylex.ts')
    .toSorted();
  const found: { file: string; problem: string }[] = [];
  for (const file of files.filter((item) => existsSync(item))) {
    const relative = path.relative(root, file);
    const loaded = await loadStyleModule(file);
    for (const problem of styleTokenProblems(relative, loaded.styles, themeVariables)) {
      found.push({ file: relative, problem: problem.slice(relative.length + 2) });
    }
  }
  console.log(JSON.stringify(found));
  process.exit(0);
}
const tokenProblems: string[] = [];
for (const file of only ? styleFiles.filter((name) => only.has(name)) : styleFiles) {
  const relative = path.relative(root, path.join(stylesDir, file));
  const loaded = await loadStyleModule(path.join(stylesDir, file));
  tokenProblems.push(
    ...styleTokenProblems(
      relative,
      [
        ...loaded.styles,
        ...Object.entries(loaded.overrides).map(([name, namespaces]) => ({
          name: `${name}Native`,
          namespaces,
        })),
      ],
      themeVariables,
    ),
  );
  generated.set(
    path.join(nativeStylesDir, file),
    NativeStyles.emitNativeStyles(relative, loaded, values),
  );
}
if (tokenProblems.length > 0) {
  throw new Error(
    `Style files break the token rules (docs/principles/design-tokens.md):\n${tokenProblems.join('\n')}`,
  );
}

const stale: string[] = [];
const check = process.argv.includes('--check');
for (const [target, code] of generated) {
  const formatted = format(target, code);
  const current = existsSync(target) ? readFileSync(target, 'utf-8') : undefined;
  if (current === formatted) {
    continue;
  }
  if (check) {
    stale.push(path.relative(root, target));
  } else {
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, formatted);
  }
}
const orphans =
  !only && existsSync(nativeStylesDir)
    ? readdirSync(nativeStylesDir).filter((file) => !styleFiles.includes(file))
    : [];
for (const file of orphans) {
  if (check) {
    stale.push(path.relative(root, path.join(nativeStylesDir, file)));
  } else {
    rmSync(path.join(nativeStylesDir, file));
  }
}
if (stale.length > 0) {
  throw new Error(`Generated design tokens are stale: ${stale.join(', ')}. Run bun run tokens.`);
}
