import { defineConfig } from 'oxlint';
import antiSlop from 'ultracite/oxlint/anti-slop';
import core from 'ultracite/oxlint/core';

/**
 * Client code: what runs in the browser or on a device. Effect UI owns views;
 * the sync engine owns network and storage. See
 * docs/contributing/import-boundaries.md#client-code.
 */
const client = [
  '**/apps/native/**/*.{ts,tsx}',
  // This config ships to each project, and a project may name its client app apps/web.
  '**/apps/web/**/*.{ts,tsx}',
  '**/features/**/*.{ts,tsx}',
  '**/packages/*/ui/**/*.{ts,tsx}',
];
/** Client code that is plain TypeScript: the contract, local changes and workflow kernels. */
const portable = [
  '**/packages/*/contract/**/*.ts',
  '**/packages/*/commands/**/*.ts',
  '**/packages/*/workflows/**/*.ts',
];

/** Application components use Effect UI. React remains a native platform peer. */
const effectHooks = {
  name: 'react',
  message:
    'React hooks keep state outside the view model. Use Effect UI components, Commands and Subscriptions, so the model holds every state a test replays.',
};
/** Only the sync engine talks to the network or stores data on the device. */
const networkMessage =
  'Only the sync engine (`packages/sync`) uses the network or device storage. Read records from the object pool and run a command, so each screen works offline. See docs/principles/local-first.md.';
const networkGlobals = [
  'fetch',
  'WebSocket',
  'XMLHttpRequest',
  'EventSource',
  'indexedDB',
  'localStorage',
  'sessionStorage',
].map((name) => ({ name, message: networkMessage }));
const networkProperties = [
  ...['window', 'globalThis', 'self'].flatMap((object) =>
    [
      'fetch',
      'WebSocket',
      'XMLHttpRequest',
      'EventSource',
      'indexedDB',
      'localStorage',
      'sessionStorage',
    ].map((property) => ({ object, property, message: networkMessage })),
  ),
  { object: 'navigator', property: 'sendBeacon', message: networkMessage },
];

/**
 * The lint baseline. Ultracite's core preset turns on most rules. This file
 * holds each choice that differs from it, with the reason, and the repository
 * import policy. See docs/contributing/setup/lint-rules.md.
 */
export default defineConfig({
  extends: [core],
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    '.agents/**',
    '.claude/**',
    '.codex/**',
    '.cursor/**',
  ],
  jsPlugins: [
    // Only the rules turned on below. The rest of the anti-slop preset stays off.
    ...(antiSlop.jsPlugins ?? []),
    { name: 'repo-imports', specifier: './tools/lint/import-policy.mjs' },
    { name: 'repo-classes', specifier: './tools/lint/class-policy.mjs' },
    { name: 'repo-gates', specifier: './tools/lint/gate-policy.mjs' },
    { name: 'repo-effect', specifier: './tools/lint/effect-policy.mjs' },
    { name: 'repo-tests', specifier: './tools/lint/test-policy.mjs' },
    { name: 'repo-components', specifier: './tools/lint/component-policy.mjs' },
    { name: 'repo-features', specifier: './tools/lint/feature-policy.mjs' },
    { name: 'repo-determinism', specifier: './tools/lint/determinism-policy.mjs' },
    { name: 'repo-layout', specifier: './tools/lint/layout-policy.mjs' },
    { name: 'repo-ui', specifier: './tools/lint/ui-mistakes-policy.mjs' },
  ],
  rules: {
    // Function declarations read as the module's API and hoist. Arrow
    // functions stay fine for callbacks and short helpers.
    'func-style': ['error', 'declaration', { allowArrowFunctions: true }],
    // `T[]` avoids naming the `Array` global (which Effect's `Array` module uses).
    // `ReadonlyArray<T>` keeps readonly arrays explicit without colliding.
    'typescript/array-type': ['error', { default: 'array', readonly: 'generic' }],
    // Nested ternaries force readers to pair distant `?` and `:` tokens.
    'no-nested-ternary': 'error',
    // One way to name a shape. `type` covers unions and mapped types too.
    'typescript/consistent-type-definitions': ['error', 'type'],
    // Named exports keep one name for a thing across the codebase. Config
    // files that a tool loads by default export are listed in `overrides`.
    'import/no-default-export': 'error',
    // Key order often carries meaning: route tables, config steps, state
    // machine order. Alphabetical order throws that away.
    'sort-keys': 'off',
    // Sequential awaits are often required: migrations, rate limits, ordered
    // steps. Suppression comments are not allowed, so the rule cannot hold.
    'no-await-in-loop': 'off',
    // Wrapping a callback API needs `new Promise`.
    'promise/avoid-new': 'off',
    // A `never` check in a switch catches a missing case. A `default` hides it.
    'default-case': 'off',
    // Names make a short regex longer for no gain.
    'prefer-named-capture-group': 'off',
    // No bug value: the formatter adds semicolons.
    'no-plusplus': 'off',
    // Hashing and encoding code uses bit operations on purpose.
    'no-bitwise': 'off',
    // `unicorn/no-negated-condition` covers this and fixes it.
    'no-negated-condition': 'off',
    // `import/no-duplicates` covers this and fixes it.
    'no-duplicate-imports': 'off',
    // Effect code passes anonymous generators to `Effect.gen`. A name on each
    // one adds noise and no stack trace detail, so generators may stay anonymous.
    'func-names': ['error', 'always', { generators: 'never' }],
    // Effect Schema declares a value and a type with one name, such as `Note`.
    // The base rule reads that as a redeclaration. TypeScript reports a real
    // redeclaration (TS2451), so this rule adds nothing.
    'no-redeclare': 'off',
    // Effect builds error classes with calls such as `Schema.TaggedError<E>()`.
    // The rule reads each call to a name that ends in `Error` as a missing `new`.
    // TypeScript checks what a `throw` throws.
    'unicorn/throw-new-error': 'off',
    // Effect's data-first combinators (`Effect.map(self, fn)`, `Option.map(self, fn)`,
    // `Array.filter(self, fn)`) take two arguments and trip this array-method heuristic.
    'unicorn/no-array-method-this-argument': 'off',
    // Destructure objects. `items[0]` reads better than `const [item] = items`.
    'prefer-destructuring': ['error', { object: true, array: false }],
    // `x as unknown as T` and widen-then-assert are casts that skip the type
    // check. Decode a value from outside the program with a schema instead.
    'typescript/no-explicit-any': 'error',
    'typescript/no-non-null-assertion': 'error',
    'typescript/ban-ts-comment': [
      'error',
      { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true, 'ts-check': true },
    ],
    'anti-slop/no-chained-type-assertions': 'error',
    'anti-slop/no-widen-then-assert': 'error',

    'repo-imports/aliases-only': 'error',
    'repo-imports/tier-direction': 'error',
    'repo-imports/feature-isolation': 'error',
    'repo-imports/section-access': 'error',
    'repo-imports/server-only': 'error',
    'repo-imports/no-cycles': 'error',
    'repo-imports/vendor-owner': 'error',
    'repo-imports/languages': 'error',
    'repo-imports/testing-imports': 'error',
    'repo-imports/no-internal-mocks': 'error',
    'repo-imports/no-reexports': 'error',
    'repo-imports/namespace-imports': 'error',

    // Effects belong to the sync hooks. The client overrides below add the
    // Effect import ban to this list.
    'no-restricted-imports': ['error', { paths: [effectHooks] }],

    // Only the object pool reads the clock and makes IDs on the client, so a
    // test or a driver that pins them gets the same records on every run.
    // The rule itself names the client code that it covers.
    'repo-determinism/no-ambient-time': 'error',

    'repo-effect/run-at-edges': 'error',
    'repo-effect/pure-component-callbacks': 'error',
    'repo-effect/tagged-errors': 'error',
    'repo-effect/no-react-effects': 'error',
    'repo-effect/no-switch': 'error',
    'repo-effect/use-null-for-stateless-model': 'error',
    'repo-effect/keep-effect-import-names': 'error',
    'repo-effect/evolve-model-fields': 'error',
    'repo-effect/render-optional-children-with-and': 'error',
    'repo-effect/prefer-union-variant-guards': 'error',
    'repo-effect/prefer-effect-array-helpers': 'error',
    'repo-effect/pascal-case-components-only': 'error',

    'repo-classes/no-arbitrary-values': 'error',
    'repo-classes/speed-tokens-only': 'error',
    'repo-classes/no-transition-all': 'error',
    'repo-classes/no-dark-variant': 'error',
    // A color, type, radius or shadow class names a role of theme.css, and a
    // style object in product code reads a token. Old findings wait in
    // .clutch/design-baseline.json. See docs/contributing/setup/lint-rules.md#tailwind-classes.
    'repo-classes/known-tokens': 'error',
    'repo-classes/raw-style-values': 'error',

    // Product code renders the design system's components, not the raw
    // elements that they wrap. The design system and tests are exempt. See
    // docs/contributing/setup/lint-rules.md#design-system-components.
    'repo-components/design-system-only': 'error',
    // Product Buttons declare an explicit variant so screens never default to
    // multiple primary CTAs. See DESIGN.md and docs/design/buttons.md.
    'repo-components/require-button-variant': 'error',
    // Product code composes a component as it is: layout classes only, unless
    // its .meta.ts allows more, and within the limits its .meta.ts sets.
    // See docs/contributing/setup/lint-rules.md#design-system-components.
    'repo-components/no-restyle': 'error',
    'repo-components/max-label-chars': 'error',
    'repo-components/max-per-view': 'error',
    // Only tests, the gallery and journeys load a package's fixtures/ sample
    // data. See docs/contributing/architecture/index.md#package-sections.
    'repo-components/no-fixtures': 'error',
    'repo-features/shared-logic': 'error',
    'repo-features/shared-routes': 'error',
  },
  overrides: [
    {
      // Client views use Effect UI; network and storage remain behind the sync engine.
      files: client,
      rules: {
        'no-restricted-imports': ['error', { paths: [effectHooks] }],
        'no-restricted-globals': ['error', ...networkGlobals],
        'no-restricted-properties': ['error', ...networkProperties],
        // A component responds to its container. Only the app shell, the root
        // layout, reads the window width. See docs/principles/mobile-first.md.
        'repo-layout/no-viewport-reads': [
          'error',
          { shell: ['apps/web/src/app.ts', 'apps/native/src/app.ts'] },
        ],
      },
    },
    {
      // The common UI mistakes that a machine can see, in product screens.
      // The design system and tests are exempt. See
      // docs/contributing/setup/lint-rules.md#common-ui-mistakes.
      files: [
        '**/apps/web/**/*.{ts,tsx}',
        '**/apps/native/**/*.{ts,tsx}',
        '**/features/**/*.{ts,tsx}',
      ],
      rules: {
        'repo-ui/no-loading-text': 'error',
        'repo-ui/placeholder-label': 'error',
        'repo-ui/icon-button-name': 'error',
        'repo-ui/control-label': 'error',
        'repo-ui/vague-action-label': 'error',
      },
    },
    {
      // The contract and the local change of each command run on the client too.
      files: portable,
      rules: {
        'no-restricted-imports': ['error', { paths: [effectHooks] }],
        'no-restricted-globals': ['error', ...networkGlobals],
        'no-restricted-properties': ['error', ...networkProperties],
      },
    },
    {
      // The server half of a command or workflow runs on the server.
      files: [
        '**/packages/*/commands/**/*.server.ts',
        '**/packages/*/contract/**/*.server.ts',
        '**/packages/*/workflows/**/*.server.ts',
      ],
      rules: {
        'no-restricted-imports': ['error', { paths: [effectHooks] }],
        'no-restricted-globals': 'error',
        'no-restricted-properties': 'off',
      },
    },
    {
      // The sync engine owns the network, the device storage and the effects
      // that subscribe to them. Its UI still imports Effect types only.
      files: ['**/packages/sync/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-globals': 'error',
        'no-restricted-properties': 'off',
      },
    },
    {
      files: ['**/packages/sync/ui/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': ['error', { paths: [effectHooks] }],
      },
    },
    {
      // A type assertion tells the compiler to trust a value, so a wrong
      // shape gets through. Product code narrows instead: a schema at the
      // boundary, the fields of a record or a command in the object pool, or
      // a typed source. See docs/contributing/setup/lint-rules.md#escape-hatches.
      files: [
        '**/apps/*/**/*.{ts,tsx}',
        '**/features/*/**/*.{ts,tsx}',
        '**/packages/*/**/*.{ts,tsx}',
      ],
      rules: { 'typescript/consistent-type-assertions': ['error', { assertionStyle: 'never' }] },
    },
    {
      // A test proves behavior that a user or a caller sees: it runs every
      // time with no sleep or retry, asserts a value, and does not only snapshot an output or check
      // that something exists. See docs/contributing/testing.md#test-rules.
      files: ['**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}', '**/*.pw.ts', '**/*.journey.ts'],
      rules: {
        'repo-tests/no-hidden-tests': 'error',
        'repo-tests/no-sleep-or-retry': 'error',
        'repo-tests/no-snapshots': 'error',
        'repo-tests/assert-behavior': 'error',
      },
    },
    {
      // Tooling and test fixtures retain their existing assertion policy.
      // Product repository mappings follow the same validation boundary as other product code.
      files: [
        '**/apps/cli/**/*.{ts,tsx}',
        '**/apps/local-ci/**/*.{ts,tsx}',
        '**/packages/*/testing/**/*.{ts,tsx}',
        '**/*.test.{ts,tsx}',
        '**/*.pw.ts',
      ],
      rules: { 'typescript/consistent-type-assertions': 'off' },
    },
    {
      // Tests run on the server and may use Effect to run Test Layers. The
      // effect-hook ban still holds.
      files: ['**/*.test.{ts,tsx}'],
      rules: {
        'no-restricted-imports': ['error', { paths: [effectHooks] }],
        'no-restricted-globals': 'error',
        'no-restricted-properties': 'off',
      },
    },
    {
      // One gate into each feature. In app code, a gated route opens only
      // through its gate, which settles permissions and data before the first
      // render. Tests may open a route directly to prove a cold deep link.
      // Add a route here when its gate exists. See
      // docs/principles/one-gate-per-feature.md.
      files: ['apps/*/**/*.{ts,tsx}', 'features/*/**/*.{ts,tsx}', 'packages/*/**/*.{ts,tsx}'],
      rules: {
        'repo-gates/one-gate': [
          'error',
          {
            gates: {
              '/notes': {
                gate: 'features/notes/gate.ts',
                constructors: ['AppRoute.Notes'],
                routes: ['apps/web/src/app.ts', 'apps/native/src/app.ts'],
              },
              '/sign-in': {
                gate: 'features/auth/gate.ts',
                constructors: ['AppRoute.SignIn'],
                routes: ['apps/web/src/app.ts', 'apps/native/src/app.ts'],
              },
              '/sign-up': {
                gate: 'features/auth/gate.ts',
                constructors: ['AppRoute.SignUp'],
                routes: ['apps/web/src/app.ts', 'apps/native/src/app.ts'],
              },
              '/fond': {
                gate: 'features/fond/gate.ts',
                routes: ['apps/native/src/app.ts', 'apps/web/src/app.ts'],
                constructors: ['AppRoute.Fond'],
              },
            },
          },
        ],
      },
    },
    {
      // Tools load these files through their default export.
      files: [
        '*.config.{ts,mts,js,mjs}',
        'tools/hooks/paths.mjs',
        'tools/lint/import-policy.mjs',
        'tools/lint/class-policy.mjs',
        'tools/lint/gate-policy.mjs',
        'tools/lint/effect-policy.mjs',
        'tools/lint/test-policy.mjs',
        'tools/lint/component-policy.mjs',
        'tools/lint/feature-policy.mjs',
        'tools/lint/determinism-policy.mjs',
        'tools/lint/layout-policy.mjs',
        'tools/lint/ui-mistakes-policy.mjs',
      ],
      rules: { 'import/no-default-export': 'off' },
    },
    {
      // The Workers runtime loads a worker entry through its default export.
      files: ['apps/*/src/worker.ts'],
      rules: { 'import/no-default-export': 'off' },
    },
  ],
});
