/**
 * The design-system lint. Product code composes the design system's
 * components as they are:
 *
 * - `design-system-only`: a raw element that a component replaces.
 * - `require-button-variant`: a `Button` without an explicit `variant`.
 * - `no-restyle`: a class, a style or a `className` beyond layout on a component.
 * - `max-label-chars` and `max-per-view`: the `limits` of a component's metadata.
 * - `no-fixtures`: an import of a package's `fixtures/` sample data from a
 *   component or product code. Only tests, the gallery and journeys load it.
 *
 * The rules keep no list of components. They read `.clutch/design-system.json`,
 * which tools/check-design-system.ts writes from the code: each component's
 * import path, the props that choose its look, and each `<name>.meta.ts`.
 * Old findings wait in `.clutch/design-baseline.json`, by file, rule and text.
 * A plugin imports no other file of this repository (see layout-policy.mjs),
 * so class-policy.mjs keeps a copy of the baseline reader. See
 * docs/contributing/setup/lint-rules.md#design-system-components.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** The index of the system that tools/check-design-system.ts writes. */
export const indexFile = '.clutch/design-system.json';

/** Where the design rules and tools/check-design-system.ts keep old findings. */
export const baselineFile = '.clutch/design-baseline.json';

/**
 * Raw elements and the components that replace them, best first, after the
 * components whose metadata `replaces` them. `web` is a lowercase element,
 * written `h.button` or `<button>`. `native` is a lowercase Effect UI native
 * element (`h.text`) or a named export of `react-native` or the Effect UI kit.
 * `inputType` picks the component for an `<input>` with that literal `type`.
 */
export const wrapped = {
  web: {
    button: ['button', 'iconButton', 'Button', 'IconButton'],
    input: ['textField', 'input', 'textInput', 'TextField', 'Input', 'TextInput'],
    textarea: ['textarea', 'textArea', 'Textarea', 'TextArea'],
    select: ['nativeSelect', 'select', 'NativeSelect', 'Select'],
    a: ['link', 'Link'],
    label: ['label', 'Label'],
    ul: ['list', 'List'],
    ol: ['list', 'List'],
    li: ['listItem', 'ListItem'],
    progress: ['progress', 'Progress'],
    h1: ['heading', 'h1', 'Heading', 'H1'],
    h2: ['heading', 'h2', 'Heading', 'H2'],
    h3: ['h3', 'heading', 'H3', 'Heading'],
    h4: ['h4', 'heading', 'H4', 'Heading'],
    h5: ['heading', 'Heading'],
    h6: ['heading', 'Heading'],
    p: ['text', 'Text'],
  },
  native: {
    text: ['text', 'Text'],
    input: ['textInput', 'input', 'textField', 'TextInput', 'Input', 'TextField'],
    Pressable: ['button', 'iconButton', 'Button', 'IconButton'],
    TouchableOpacity: ['button', 'iconButton', 'Button', 'IconButton'],
    TouchableHighlight: ['button', 'iconButton', 'Button', 'IconButton'],
    TouchableWithoutFeedback: ['button', 'iconButton', 'Button', 'IconButton'],
    TouchableNativeFeedback: ['button', 'iconButton', 'Button', 'IconButton'],
    TextInput: ['textInput', 'input', 'textField', 'TextInput', 'Input', 'TextField'],
    Switch: ['switchControl', 'Switch'],
    Text: ['text', 'Text'],
    Input: ['textField', 'input', 'textInput', 'TextField', 'Input', 'TextInput'],
    Button: ['button', 'iconButton', 'Button', 'IconButton'],
  },
  inputType: {
    checkbox: ['checkbox', 'Checkbox'],
    radio: ['radioGroup', 'radio', 'RadioGroup', 'Radio'],
    file: ['fileInput', 'FileInput'],
    range: ['slider', 'Slider'],
    search: ['searchInput', 'SearchInput'],
    password: ['passwordInput', 'PasswordInput'],
  },
};

/**
 * Utilities any caller may add to a component: margin, width, flex and grid
 * placement and `hidden`, plus `@container`, which makes the component a
 * container that its children query, and `tabular-nums`, which DESIGN.md asks
 * of every count.
 */
export const layoutClasses = [
  /^m[trblxyse]?-/u,
  /^(?:min-|max-)?w-/u,
  /^(?:flex-(?:1|auto|initial|none)|grow(?:-0)?|shrink(?:-0)?|basis-.+|self-.+|justify-self-.+|place-self-.+|order-.+|col-.+|row-.+|hidden)$/u,
  /^(?:@container(?:\/[\w-]+)?|tabular-nums)$/u,
];

/** Style keys any caller may set on a component: the same layout as `layoutClasses`. */
export const layoutStyles =
  /^(?:margin\w*|(?:min|max)?[Ww]idth|flex(?:Grow|Shrink|Basis)?|(?:align|justify|place)Self|order|grid(?:Area|Column|Row)\w*)$/u;

const roots = new Map();
/**
 * The repository that holds a file: the nearest folder whose `package.json`
 * declares workspaces. Lint can run from any folder, so the rule does not
 * trust the working directory.
 */
export function repositoryOf(file) {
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

/** A pattern with `*`, such as `h-*`, as a regular expression over the whole text. */
export const globPattern = (glob) =>
  new RegExp(
    `^${glob
      .split('*')
      .map((part) => part.replaceAll(/[.+?^${}()|[\]\\]/gu, '\\$&'))
      .join('.*')}$`,
    'u',
  );

/** The first component in `candidates` that the system exports for `platform`, or null. */
export function replacement(candidates, exports, platform = 'web') {
  for (const name of candidates ?? []) {
    const paths = exports.get(name);
    const from = paths?.[platform] ?? paths?.any;
    if (from) {
      return { name, from };
    }
  }
  return null;
}

/** The host that a product file renders on, from a `native` folder or a `.native.` suffix. */
export const platformOf = (file) =>
  file.split('/').includes('native') || /\.(?:native|ios|android)\.[cm]?[jt]sx?$/u.test(file)
    ? 'native'
    : 'web';

/** Files that may render raw elements and restyle: the system's own packages, and tests. */
export function isExempt(file, packageRoots = ['packages/design-system']) {
  return (
    packageRoots.some((dir) => file.startsWith(`${dir}/`)) ||
    /(?:^|\/)(?:test|testing)\//u.test(file) ||
    /\.(?:test|spec|pw|journey)\.[cm]?[jt]sx?$/u.test(file)
  );
}

/** Gallery demos show the components, so the product rules skip them. */
export function isGallery(file) {
  return /(?:^|\/)gallery(?:-[^/]+)?\.[cm]?[jt]sx?$/u.test(file);
}

/** The text of a finding as the baseline keys it: each run of whitespace reads as one space. */
export const baselineText = (text) => text.replaceAll(/\s+/gu, ' ').trim();

const read = (root, file, fallback) => {
  const full = path.join(root, file);
  return existsSync(full) ? JSON.parse(readFileSync(full, 'utf-8')) : fallback;
};

const states = new Map();
/** The index, the exports by host, the `replaces` lists and the baseline of a repository, read once a run. */
function systemState(root) {
  if (!states.has(root)) {
    const index = read(root, indexFile, { packageRoots: [], imports: {}, metas: {} });
    const exports = new Map();
    for (const [specifier, entry] of Object.entries(index.imports)) {
      for (const name of Object.keys(entry.components)) {
        const paths = exports.get(name) ?? {};
        paths[entry.host] ??= specifier;
        exports.set(name, paths);
      }
    }
    const replaces = new Map();
    for (const meta of Object.values(index.metas).flat()) {
      for (const element of meta.replaces ?? []) {
        replaces.set(element, [...(replaces.get(element) ?? []), meta.component]);
      }
    }
    states.set(root, {
      index,
      exports,
      replaces,
      packageRoots: index.packageRoots.length > 0 ? index.packageRoots : ['packages/design-system'],
      baseline: read(root, baselineFile, {}).findings ?? {},
    });
  }
  return states.get(root);
}

/** The repository, the file from its root and the system, for one linted file. */
function locate(context) {
  const filename = path.resolve(context.filename ?? context.getFilename());
  const root = repositoryOf(filename);
  const file = path.relative(root, filename).split(path.sep).join('/');
  return { root, file, state: systemState(root) };
}

/**
 * Reports a finding unless the baseline still counts it. A rule names its
 * finding by the source text of `range`, so a moved line keeps its entry and
 * one more copy of an old finding still fails. `REPO_LINT_ALL=1` reports every
 * finding, so tools/check-design-system.ts can count them.
 */
function baselineReporter(context, rule) {
  const { file, state } = locate(context);
  const allowed = process.env.REPO_LINT_ALL === '1' ? {} : (state.baseline[file]?.[rule] ?? {});
  const seen = new Map();
  return (range, messageId, data) => {
    const key = baselineText(context.sourceCode.text.slice(range[0], range[1]));
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count > (allowed[key] ?? 0)) {
      context.report({ node: { range }, messageId, data });
    }
  };
}

/** Each string literal and template part under a node. */
function strings(node, found = []) {
  if (!node || typeof node !== 'object') {
    return found;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      strings(item, found);
    }
  } else if (node.type === 'Literal' && typeof node.value === 'string') {
    found.push(node.value);
  } else if (node.type === 'TemplateElement') {
    found.push(node.value.cooked ?? node.value.raw);
  } else {
    for (const [key, value] of Object.entries(node)) {
      if (!['parent', 'loc', 'range', 'start', 'end'].includes(key)) {
        strings(value, found);
      }
    }
  }
  return found;
}

/** The utility of a class, without its variants, `!` or leading `-`, as `splitClass` in class-policy.mjs. */
function utilityOf(token) {
  let depth = 0;
  let start = 0;
  for (const [index, char] of [...token].entries()) {
    if (char === '[' || char === '(') {
      depth += 1;
    } else if (char === ']' || char === ')') {
      depth -= 1;
    } else if (char === ':' && depth === 0) {
      start = index + 1;
    }
  }
  return token.slice(start).replaceAll(/^!|!$/gu, '').replace(/^-/u, '');
}

/** The literal string of a node, or null. */
function literalText(node) {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }
  return node?.type === 'TemplateLiteral' && node.expressions.length === 0
    ? (node.quasis[0].value.cooked ?? '')
    : null;
}

/** The name of a non-computed object property, or null. */
function keyOf(property) {
  if (property.type !== 'Property' || property.computed) {
    return null;
  }
  return property.key.type === 'Identifier' ? property.key.name : String(property.key.value);
}

/** The properties of each object argument of a call. */
const optionsOf = (call) =>
  call.arguments.flatMap((argument) =>
    argument.type === 'ObjectExpression' ? argument.properties : [],
  );

/** Each call chained on `call`, such as `.class('px-8')` in `Button(h).class('px-8')`. */
function chainOf(call) {
  const links = [];
  for (let current = call; ;) {
    const member = current.parent;
    const next = member?.parent;
    if (
      member?.type !== 'MemberExpression' ||
      member.object !== current ||
      member.computed ||
      next?.type !== 'CallExpression' ||
      next.callee !== member
    ) {
      return links;
    }
    links.push({ method: member.property.name, member, call: next });
    current = next;
  }
}

/**
 * Visits each call of an imported system component in product code (`apps/`
 * and `features/`, not tests or gallery demos), with its name, import entry,
 * own metadata and the metadata it follows: its own, or the first of its module.
 */
function componentCalls(context, visit) {
  const { file, state } = locate(context);
  if (
    !/^(?:apps|features)\//u.test(file) ||
    isExempt(file, state.packageRoots) ||
    isGallery(file)
  ) {
    return {};
  }
  const bindings = new Map();
  const namespaces = new Map();
  return {
    ImportDeclaration(node) {
      const entry = state.index.imports[node.source.value];
      if (!entry || node.importKind === 'type') {
        return;
      }
      for (const specifier of node.specifiers) {
        if (specifier.type === 'ImportNamespaceSpecifier') {
          namespaces.set(specifier.local.name, entry);
          continue;
        }
        const name = specifier.imported?.name ?? specifier.imported?.value;
        if (specifier.importKind !== 'type' && Object.hasOwn(entry.components, name ?? '')) {
          bindings.set(specifier.local.name, { name, entry });
        }
      }
    },
    CallExpression(node) {
      let bound = null;
      if (node.callee.type === 'Identifier') {
        bound = bindings.get(node.callee.name) ?? null;
      } else if (
        node.callee.type === 'MemberExpression' &&
        !node.callee.computed &&
        node.callee.object.type === 'Identifier'
      ) {
        const entry = namespaces.get(node.callee.object.name);
        const { name } = node.callee.property;
        if (entry && Object.hasOwn(entry.components, name)) {
          bound = { name, entry };
        }
      }
      if (bound) {
        const metas = state.index.metas[bound.entry.module] ?? [];
        const own = metas.find((meta) => meta.component === bound.name);
        visit(node, { ...bound, own, meta: own ?? metas[0] });
      }
    },
  };
}

/** The fix that a restyle message names: the component's props, allowed classes and `instead` components. */
function restyleFix({ name, entry, meta }) {
  const offered = entry.components[name].map(({ prop, values }) => {
    const shown = values.map((value) => `\`${value}\``);
    return shown.length > 0 ? `\`${prop}\` (${shown.join(', ')})` : `\`${prop}\``;
  });
  const allowed = (meta?.allowedClasses ?? []).map((item) => `\`${item}\``);
  const instead = [...new Set((meta?.instead ?? []).map((item) => `\`${item}\``))];
  const parts = [
    offered.length > 0 && `the prop ${offered.join(' or ')}`,
    allowed.length > 0 && `a class it allows (${allowed.join(', ')})`,
    instead.length > 0 && `another component (${instead.join(', ')})`,
    'a layout wrapper for spacing',
  ].filter(Boolean);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} or ${parts.at(-1)}` : parts[0];
}

const noRestyle = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      restyle:
        "`{{text}}` restyles `{{component}}` beyond layout. Use {{fix}}, because a restyled component drifts from every other screen that uses it. See DESIGN.md and the component's .meta.ts.",
    },
  },
  create(context) {
    const report = baselineReporter(context, 'repo-components/no-restyle');
    return componentCalls(context, (node, call) => {
      const classPatterns = [
        ...layoutClasses,
        ...(call.meta?.allowedClasses ?? []).map(globPattern),
      ];
      const styleKeys = new Set(call.meta?.allowedStyles);
      const flag = (range, found, separator) => {
        if (found.length > 0) {
          report(range, 'restyle', {
            text: found.join(separator),
            component: call.name,
            fix: restyleFix(call),
          });
        }
      };
      const classes = (range, value) =>
        flag(
          range,
          strings(value)
            .flatMap((text) => text.split(/\s+/u))
            .filter(
              (token) => token && !classPatterns.some((pattern) => pattern.test(utilityOf(token))),
            ),
          ' ',
        );
      const styles = (range, value) =>
        flag(
          range,
          value?.type === 'ObjectExpression'
            ? value.properties
                .map(keyOf)
                .filter((key) => key !== null && !layoutStyles.test(key) && !styleKeys.has(key))
            : [],
          ', ',
        );
      for (const property of optionsOf(node)) {
        const key = keyOf(property);
        if (key === 'className' || key === 'class') {
          classes(property.range, property.value);
        } else if (key === 'style') {
          styles(property.range, property.value);
        }
      }
      for (const { method, member, call: link } of chainOf(node)) {
        const range = [member.property.range[0], link.range[1]];
        const [first, second] = link.arguments;
        const named = ['attr', 'prop'].includes(method) ? literalText(first) : null;
        if (method === 'class' || named === 'class' || named === 'className') {
          classes(range, named ? second : link.arguments);
        } else if (method === 'style' || named === 'style') {
          styles(range, named ? second : first);
        }
      }
    });
  },
};

const maxLabelChars = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      long: "`{{label}}` is {{length}} characters, over the {{max}} that `{{component}}` allows. Use a label of {{max}} characters or fewer, so it fits the control on a phone. See DESIGN.md and the component's .meta.ts.",
    },
  },
  create(context) {
    const report = baselineReporter(context, 'repo-components/max-label-chars');
    return componentCalls(context, (node, call) => {
      const max = call.own?.limits?.maxLabelChars;
      if (typeof max !== 'number') {
        return;
      }
      const labels = [
        ...optionsOf(node)
          .filter((property) => keyOf(property) === 'label')
          .map((property) => property.value),
        ...chainOf(node)
          .filter(({ method }) => method === 'children')
          .flatMap(({ call: link }) => link.arguments),
      ];
      for (const label of labels) {
        const { length } = [...(literalText(label) ?? '')];
        if (length > max) {
          report(label.range, 'long', {
            label: literalText(label),
            length,
            max,
            component: call.name,
          });
        }
      }
    });
  },
};

const maxPerView = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      over: "`{{component}}` with `{{prop}}: {{value}}` appears {{count}} times in this file, over the {{max}} that one view allows. Pass another `{{prop}}` to the rest, so the screen keeps one clear choice. See DESIGN.md and the component's .meta.ts.",
    },
  },
  create(context) {
    const report = baselineReporter(context, 'repo-components/max-per-view');
    const found = new Map();
    return {
      ...componentCalls(context, (node, call) => {
        const limit = call.own?.limits?.maxPerView;
        const property =
          limit &&
          optionsOf(node).find((item) =>
            [limit, ...(limit.or ?? [])].some(
              (match) =>
                keyOf(item) === match.prop &&
                item.value?.type === 'Literal' &&
                [match.value].flat().includes(item.value.value),
            ),
          );
        if (property) {
          const seen = found.get(call.name) ?? { call, limit, properties: [] };
          seen.properties.push(property);
          found.set(call.name, seen);
        }
      }),
      'Program:exit'() {
        for (const { call, limit, properties } of found.values()) {
          for (const property of properties.slice(limit.max)) {
            report(property.range, 'over', {
              component: call.name,
              prop: limit.prop,
              value: [limit.value]
                .flat()
                .map((value) => JSON.stringify(value))
                .join(' or '),
              count: properties.length,
              max: limit.max,
            });
          }
        }
      },
    };
  },
};

const literalType = (node) => {
  const attribute = node.attributes.find(
    (item) => item.type === 'JSXAttribute' && item.name?.name === 'type',
  );
  return attribute?.value?.type === 'Literal' ? attribute.value.value : null;
};

const useDesignSystem = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      raw: '`<{{element}}>` is a raw {{platform}} element that the design system wraps. Use `{{component}}` from `{{from}}`, so its states, focus and theme match every other screen. See docs/contributing/setup/lint-rules.md#design-system-components.',
    },
  },
  create(context) {
    const { file, state } = locate(context);
    if (isExempt(file, state.packageRoots) || state.exports.size === 0) {
      return {};
    }
    const platform = platformOf(file);
    const report = baselineReporter(context, 'repo-components/design-system-only');
    /** Local names bound to a `react-native` or kit export, and namespace imports of it. */
    const native = new Map();
    const namespaces = new Set();
    const flag = (node, element, kind, builtIn) => {
      const raw = element.split('.').pop();
      const found = replacement(
        [...(state.replaces.get(raw) ?? []), ...(builtIn ?? [])],
        state.exports,
        platform,
      );
      if (found) {
        report(node.range, 'raw', {
          element,
          platform: kind,
          component: found.name,
          from: found.from,
        });
      }
    };
    const hyperscript = platform === 'native' ? wrapped.native : wrapped.web;
    return {
      MemberExpression(node) {
        if (node.object.type === 'Identifier' && node.object.name === 'h' && !node.computed) {
          const { name } = node.property;
          if (Object.hasOwn(hyperscript, name) || state.replaces.has(name)) {
            flag(node, `h.${name}`, 'Effect UI', hyperscript[name]);
          }
        }
      },
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && native.has(node.callee.name)) {
          flag(
            node.callee,
            node.callee.name,
            'Effect UI',
            wrapped.native[native.get(node.callee.name)],
          );
        }
      },
      ImportDeclaration(node) {
        if (
          !['react-native', '@effect/ui-native/kit', 'effect/ui/kit'].includes(node.source.value) ||
          node.importKind === 'type'
        ) {
          return;
        }
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportNamespaceSpecifier') {
            namespaces.add(specifier.local.name);
          } else if (specifier.type === 'ImportSpecifier' && specifier.importKind !== 'type') {
            native.set(specifier.local.name, specifier.imported.name ?? specifier.imported.value);
          }
        }
      },
      JSXOpeningElement(node) {
        const { name } = node;
        if (name.type === 'JSXIdentifier' && native.has(name.name)) {
          flag(name, name.name, 'React Native', wrapped.native[native.get(name.name)]);
        } else if (name.type === 'JSXIdentifier') {
          const byType = name.name === 'input' ? wrapped.inputType[literalType(node)] : null;
          const typed = replacement(byType, state.exports, platform);
          if (Object.hasOwn(wrapped.web, name.name) || state.replaces.has(name.name)) {
            flag(name, name.name, 'web', typed ? byType : wrapped.web[name.name]);
          }
        } else if (name.type === 'JSXMemberExpression' && namespaces.has(name.object.name)) {
          const element = `${name.object.name}.${name.property.name}`;
          flag(name, element, 'React Native', wrapped.native[name.property.name]);
        }
      },
    };
  },
};

const requireButtonVariant = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      missingVariant:
        '`button` without `variant` defaults to primary. Pass an explicit `variant` (`secondary`, `ghost`, `outline`, `primary`, `destructive`, or `link`), so a screen keeps at most one `primary` action. See DESIGN.md.',
    },
  },
  create(context) {
    const { file, state } = locate(context);
    if (isExempt(file, state.packageRoots) || isGallery(file)) {
      return {};
    }
    const report = baselineReporter(context, 'repo-components/require-button-variant');
    const buttonBindings = new Set();
    const buttonNamespaces = new Set();
    return {
      ImportDeclaration(node) {
        if (
          node.importKind === 'type' ||
          !/^@repo\/design-system\/ui\/(?:web|native)\/button$/u.test(node.source.value)
        ) {
          return;
        }
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportNamespaceSpecifier') {
            buttonNamespaces.add(specifier.local.name);
            continue;
          }
          const imported = specifier.imported?.name ?? specifier.imported?.value;
          if (
            specifier.type === 'ImportSpecifier' &&
            specifier.importKind !== 'type' &&
            (imported === 'button' || imported === 'Button')
          ) {
            buttonBindings.add(specifier.local.name);
          }
        }
      },
      CallExpression(node) {
        const isButtonCall =
          (node.callee.type === 'Identifier' && buttonBindings.has(node.callee.name)) ||
          (node.callee.type === 'MemberExpression' &&
            !node.callee.computed &&
            node.callee.object.type === 'Identifier' &&
            buttonNamespaces.has(node.callee.object.name) &&
            (node.callee.property.name === 'button' || node.callee.property.name === 'Button'));
        if (!isButtonCall) {
          return;
        }
        const options = node.arguments[1];
        const hasVariant =
          options?.type === 'ObjectExpression' &&
          options.properties.some(
            (prop) => prop.type === 'SpreadElement' || keyOf(prop) === 'variant',
          );
        if (!hasVariant) {
          report(node.callee.range, 'missingVariant', {});
        }
      },
    };
  },
};

/** Files that may load sample data: tests, the gallery, journeys and other fixtures. */
export function loadsFixtures(file) {
  return (
    isGallery(file) ||
    /(?:^|\/)(?:test|testing|journeys|fixtures)\//u.test(file) ||
    /\.(?:test|spec|pw|journey)\.[cm]?[jt]sx?$/u.test(file)
  );
}

const noFixtures = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      fixture:
        '`{{source}}` is sample data, which only tests, the gallery and journeys load. Pass the data in as a prop, or read it from its store, because sample data in a component or a screen ships to users. See docs/contributing/architecture/index.md#package-sections.',
    },
  },
  create(context) {
    const { file } = locate(context);
    if (loadsFixtures(file)) {
      return {};
    }
    const report = baselineReporter(context, 'repo-components/no-fixtures');
    const check = (source) => {
      if (
        typeof source?.value === 'string' &&
        /^@repo\/[^/]+\/fixtures(?:\/|$)/u.test(source.value)
      ) {
        report(source.range, 'fixture', { source: source.value });
      }
    };
    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
    };
  },
};

export default {
  meta: { name: 'repo-components' },
  rules: {
    'no-fixtures': noFixtures,
    'design-system-only': useDesignSystem,
    'require-button-variant': requireButtonVariant,
    'no-restyle': noRestyle,
    'max-label-chars': maxLabelChars,
    'max-per-view': maxPerView,
  },
};
