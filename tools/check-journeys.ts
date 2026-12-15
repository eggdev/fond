import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import * as Catalog from '@repo/journeys/types/catalog';
import * as Apps from '@tools/apps';
import * as Journeys from '@tools/journeys/journeys';
import type { Journey } from '@tools/journeys/journeys';
import ts from 'typescript';

/**
 * Journeys are the main behavioral tests, so each feature that ships has one.
 * This check rejects:
 *
 * - A feature with a screen that an app ships, but no journey for that app's
 *   platform. An app that depends on the feature ships it on native when it is
 *   a native app, and on web when it is a web app. See `tools/apps.ts`.
 * - A journey with no spec header: the `<id>: <goal>` line, `Contract:`,
 *   `Entry:` and `Isolation and cleanup:`.
 * - A verification flow that runs a journey that no longer exists.
 * - A Contract reference absent from contract.json records, commands or loads.
 * - A Core journey whose literal steps do not prove its catalog outcomes.
 *
 * See docs/contributing/setup/verification.md#journeys.
 */
const requiredFields = ['Contract', 'Entry', 'Isolation and cleanup'];
const platforms = { web: '.journey.ts', native: '.journey.ts' } as const;

type Flow = { platform?: string; commands?: string[][] };

function readJson(file: string) {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf-8')) : undefined;
}

/**
 * Each platform that ships a feature: an app that depends on it ships it on
 * native when the app is a native app, and on web when the app is a web app.
 */
function shippedOn(root: string, feature: string): (keyof typeof platforms)[] {
  const found = new Set<keyof typeof platforms>();
  for (const app of Apps.appNames(root)) {
    const manifest = Apps.manifestOf(root, app);
    if (!manifest.dependencies?.[`@features/${feature}`]) {
      continue;
    }
    if (Apps.isNativeApp(manifest)) {
      found.add('native');
    }
    if (Apps.isWebApp(manifest)) {
      found.add('web');
    }
  }
  return [...found];
}

/** Whether the feature has a screen file. A feature with no screen has nothing to drive yet. */
function hasScreen(root: string, feature: string, platform: keyof typeof platforms): boolean {
  const screens = path.join(root, 'features', feature, platform);
  return existsSync(screens) && readdirSync(screens).some((name) => name !== '.gitkeep');
}

export function missingJourneys(
  root: string,
  all: ReadonlyArray<Journey>,
  only?: keyof typeof platforms,
): string[] {
  const features = existsSync(path.join(root, 'features'))
    ? readdirSync(path.join(root, 'features'), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : [];
  return features.flatMap((feature) =>
    (only === 'web' ? (['web'] as const) : shippedOn(root, feature))
      .filter((platform) => hasScreen(root, feature, platform))
      .filter(
        (platform) =>
          !all.some((journey) => journey.feature === feature && journey.platform === platform),
      )
      .map(
        (platform) =>
          `features/${feature}: the ${platform} app ships it, but it has no ${platform} journey. Add features/${feature}/journeys/<id>${platforms[platform]} with the spec header from .agents/skills/setup-verification/references/journey-specification.md.`,
      ),
  );
}

function coreDeclaration(file: ts.SourceFile) {
  const bindings = new Map<string, string>();
  const namespaces = new Set<string>();
  const declarations: ts.VariableDeclaration[] = [];
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) {
      const module = statement.moduleSpecifier;
      const imports = statement.importClause?.namedBindings;
      if (
        !ts.isStringLiteral(module) ||
        !['@repo/journeys/testing/journey', '@repo/journeys/testing/steps'].includes(module.text) ||
        statement.importClause?.name ||
        !imports
      ) {
        return 'Core journeys import only named or namespace journey and step builders.';
      }
      if (ts.isNamespaceImport(imports)) {
        if (!statement.importClause?.isTypeOnly) {
          namespaces.add(imports.name.text);
        }
      } else if (ts.isNamedImports(imports)) {
        for (const item of imports.elements) {
          if (statement.importClause?.isTypeOnly || item.isTypeOnly) {
            continue;
          }
          bindings.set(item.name.text, (item.propertyName ?? item.name).text);
        }
      } else {
        return 'Core journeys import only named or namespace journey and step builders.';
      }
    } else if (ts.isVariableStatement(statement)) {
      declarations.push(...statement.declarationList.declarations);
    } else {
      return 'Core journeys contain only imports and one literal journey declaration.';
    }
  }
  return { declarations, bindings, namespaces };
}

function coreEntry(
  steps: ts.ArrayLiteralExpression,
  called: (node: ts.Node) => string | undefined,
  file: ts.SourceFile,
): string | null {
  const first = steps.elements[0];
  if (
    !first ||
    !ts.isCallExpression(first) ||
    called(first) !== 'open' ||
    (first.arguments[0]?.getText(file) !== "'/'" && first.arguments[0]?.getText(file) !== '"/"') ||
    steps.elements.some(
      (step) =>
        called(step) === 'open' &&
        ts.isCallExpression(step) &&
        step.arguments[0]?.getText(file) !== "'/'" &&
        step.arguments[0]?.getText(file) !== '"/"',
    )
  ) {
    return 'Core journeys open only /, as their first step.';
  }
  return null;
}

function coreSeen(
  steps: ts.ArrayLiteralExpression,
  called: (node: ts.Node) => string | undefined,
): string[] | string {
  const seen: string[] = [];
  let acted = false;
  for (const step of steps.elements.slice(1)) {
    if (!ts.isCallExpression(step)) {
      return 'Core steps must be builder calls.';
    }
    const action = called(step);
    if (action === 'outcome') {
      const outcome = step.arguments[0];
      if (!acted || !outcome || !ts.isStringLiteral(outcome)) {
        return 'Each core outcome needs a literal name and a preceding user action.';
      }
      seen.push(outcome.text);
      acted = false;
    } else if (
      action &&
      ['tap', 'fill', 'submit', 'open', 'email', 'inboxCode', 'inboxLink'].includes(action)
    ) {
      acted = true;
    } else {
      return 'Core journeys assert only through outcomes.';
    }
  }
  return seen;
}

/** Core proof uses literal steps so the source check and runtime see the same sequence. */
function sharedCoreProblems(journey: Journey, source: string, root: string): string[] {
  const name = Journeys.fieldOf(Journeys.headerOf(source), 'Core');
  if (!name) {
    return [];
  }
  const fail = (why: string) => [`${journey.file}: ${why}`];
  if (!(Catalog.coreJourneys as ReadonlyArray<string>).includes(name)) {
    return fail(`Core: ${name} names no core journey.`);
  }
  const file = ts.createSourceFile(journey.file, source, ts.ScriptTarget.Latest, true);
  const declaration = coreDeclaration(file);
  if (typeof declaration === 'string') {
    return fail(declaration);
  }
  const { declarations, bindings, namespaces } = declaration;
  const declared = declarations.length === 1 ? declarations[0] : undefined;
  const call = declared && ts.isIdentifier(declared.name) ? declared.initializer : undefined;
  const called = (node: ts.Node): string | undefined => {
    if (!ts.isCallExpression(node)) {
      return undefined;
    }
    if (ts.isIdentifier(node.expression)) {
      return bindings.get(node.expression.text);
    }
    if (
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      namespaces.has(node.expression.expression.text)
    ) {
      return node.expression.name.text;
    }
    return undefined;
  };
  const steps =
    call &&
    ts.isCallExpression(call) &&
    called(call) === 'journey' &&
    call.arguments.length === 2 &&
    ts.isStringLiteral(call.arguments[0] as ts.Node)
      ? call.arguments[1]
      : undefined;
  if (!steps || !ts.isArrayLiteralExpression(steps)) {
    return fail('Core journeys declare one journey with a literal step array.');
  }
  const allowed = new Set(
    'open tap fill submit outcome button heading field text fieldWith email inboxCode inboxLink'.split(
      ' ',
    ),
  );
  function literal(node: ts.Node): boolean {
    if (ts.isStringLiteral(node) || ts.isNumericLiteral(node)) {
      return true;
    }
    if (ts.isObjectLiteralExpression(node)) {
      return node.properties.every(
        (item) =>
          ts.isPropertyAssignment(item) &&
          (ts.isIdentifier(item.name) || ts.isStringLiteral(item.name)) &&
          literal(item.initializer),
      );
    }
    return (
      ts.isCallExpression(node) && allowed.has(called(node) ?? '') && node.arguments.every(literal)
    );
  }
  if (!steps.elements.every(literal)) {
    return fail('Core steps use literal user actions, targets and outcomes only.');
  }
  const entry = coreEntry(steps, called, file);
  if (entry) {
    return fail(entry);
  }
  const seen = coreSeen(steps, called);
  if (typeof seen === 'string') {
    return fail(seen);
  }
  const without = Journeys.coreWithout(root, name);
  if (
    without.some(
      (state) =>
        !Journeys.coreFailureStates[name as (typeof Catalog.coreJourneys)[number]].includes(state),
    )
  ) {
    return fail('Only catalog failure states may be omitted from a core journey.');
  }
  const missing = Journeys.requiredOutcomes(
    name as (typeof Catalog.coreJourneys)[number],
    without,
  ).filter((outcome) => !seen.includes(outcome));
  return seen[0] === 'signed-up' && missing.length === 0
    ? []
    : fail(`Assert signed-up first and every required outcome; missing: ${missing.join(', ')}.`);
}

function headerProblems(root: string, journey: Journey): string[] {
  const source = readFileSync(path.join(root, journey.file), 'utf-8');
  const header = Journeys.headerOf(source);
  const problems: string[] = [];
  if (!header[0]?.startsWith(`${journey.id}: `)) {
    problems.push(
      `${journey.file}: the header starts with \`${journey.id}: <user goal>\`. Write the goal on the first header line.`,
    );
  }
  for (const name of requiredFields.filter(
    (field) => Journeys.fieldOf(header, field) === undefined,
  )) {
    problems.push(`${journey.file}: the header has no \`${name}:\` line. Add it.`);
  }
  const syntax = ts.createSourceFile(journey.file, source, ts.ScriptTarget.Latest, true);
  const journeyNamespaces = new Set<string>();
  const builders = new Set(
    syntax.statements.flatMap((statement) => {
      if (
        !ts.isImportDeclaration(statement) ||
        !ts.isStringLiteral(statement.moduleSpecifier) ||
        statement.moduleSpecifier.text !== '@repo/journeys/testing/journey' ||
        statement.importClause?.isTypeOnly
      ) {
        return [];
      }
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) {
        journeyNamespaces.add(bindings.name.text);
        return [];
      }
      return bindings && ts.isNamedImports(bindings)
        ? bindings.elements
            .filter(
              (item) => !item.isTypeOnly && (item.propertyName ?? item.name).text === 'journey',
            )
            .map((item) => item.name.text)
        : [];
    }),
  );
  const declared = syntax.statements
    .filter(ts.isVariableStatement)
    .filter((statement) =>
      statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword),
    )
    .flatMap((statement) => statement.declarationList.declarations)
    .filter((declaration) => {
      const value = declaration.initializer;
      if (!value || !ts.isCallExpression(value)) {
        return false;
      }
      if (ts.isIdentifier(value.expression)) {
        return builders.has(value.expression.text);
      }
      return (
        ts.isPropertyAccessExpression(value.expression) &&
        ts.isIdentifier(value.expression.expression) &&
        journeyNamespaces.has(value.expression.expression.text) &&
        value.expression.name.text === 'journey'
      );
    });
  if (declared.length !== 1) {
    problems.push(
      `${journey.file}: import journey from @repo/journeys/testing/journey and declare one exported journey() call.`,
    );
  }
  const contract = Journeys.fieldOf(header, 'Contract');
  if (contract === 'none (UI only)' && Journeys.hasContractSteps(syntax)) {
    problems.push(
      `${journey.file}: Contract: none (UI only) cannot use tool, holds or serverHolds steps. Name their records, commands or loads in contract.json.`,
    );
  }
  if (contract && contract !== 'none (UI only)') {
    const registry = readJson(path.join(root, 'contract.json'));
    const names = new Set<string>(
      ['records', 'commands', 'loads'].flatMap((kind) =>
        (registry?.[kind] ?? []).map((entry: { name: string }) => entry.name),
      ),
    );
    for (const name of contract.split(',').map((item) => item.trim())) {
      if (!names.has(name)) {
        problems.push(
          `${journey.file}: Contract: ${name} names no record, command or load in contract.json.`,
        );
      }
    }
  }
  return [...problems, ...sharedCoreProblems(journey, source, root)];
}

function registrationProblems(root: string, all: ReadonlyArray<Journey>): string[] {
  const flows: Record<string, Flow> =
    readJson(path.join(root, Journeys.verificationFile))?.flows ?? {};
  const problems: string[] = [];
  const ids = new Set(all.map((journey) => journey.id));
  for (const [name, flow] of Object.entries(flows)) {
    for (const argv of flow.commands ?? []) {
      const at = argv.indexOf('journey');
      const id = argv[at + 1];
      if (
        at > 0 &&
        argv[at - 1] === 'run' &&
        id !== undefined &&
        !ids.has(id === '--native' ? (argv[at + 3] ?? '') : id)
      ) {
        problems.push(
          `${Journeys.verificationFile}: the flow \`${name}\` runs the journey \`${id}\`, which does not exist. Remove the flow, or restore the journey file.`,
        );
      }
    }
  }
  return problems;
}

export function checkJourneys(root: string): string[] {
  const all = Journeys.journeys(root);
  // A data journey has two entries with one file, so an ID is unique per platform.
  const seen = new Map<string, string>();
  const duplicates = all.flatMap((journey) => {
    const key = `${journey.platform}:${journey.id}`;
    const other = seen.get(key);
    seen.set(key, journey.file);
    return other
      ? [`${journey.file}: ${other} has the same ID. Give each journey its own ID.`]
      : [];
  });
  return [
    ...duplicates,
    ...missingJourneys(root, all),
    // Each data journey is checked once, as its web entry.
    ...all
      .filter((journey) => !(Journeys.isDataJourney(journey) && journey.platform === 'native'))
      .flatMap((journey) => headerProblems(root, journey)),
    ...registrationProblems(root, all),
  ].toSorted();
}

if (import.meta.main) {
  const problems = checkJourneys(process.cwd());
  if (problems.length) {
    console.error(
      [
        `Journey check failed (${problems.length}).`,
        'See docs/contributing/setup/verification.md#journeys.',
        '',
        ...problems,
      ].join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log('Each shipped feature has a journey with a valid contract reference.');
  }
}
