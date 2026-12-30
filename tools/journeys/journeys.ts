import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import * as Catalog from '@repo/journeys/types/catalog';
import type { coreJourneys } from '@repo/journeys/types/catalog';
import ts from 'typescript';
import { parse } from 'yaml';

/**
 * A journey proves one user goal through the real entry point. It lives in
 * `features/<feature>/journeys/<id>.journey.ts` runs in a browser,
 * and the native runner compiles it to a Maestro flow. Its
 * header follows the journey specification in
 * `.agents/skills/setup-verification/references/journey-specification.md`.
 * See docs/contributing/setup/verification.md#journeys.
 */
export type Journey = {
  readonly id: string;
  readonly feature: string;
  /** The repository path of the journey file. */
  readonly file: string;
  readonly platform: 'web' | 'native';
};

/** Whether a journey is in data form: one `<id>.journey.ts` file that runs on each platform. */
export const isDataJourney = (journey: Journey) => journey.file.endsWith('.journey.ts');

/**
 * The outcomes that each core journey proves, its failure states included, as
 * docs/contributing/journeys/core.md names them. A `Core:` journey asserts
 * each one, after `signed-up`. A test compares this list with the catalog.
 */
export const coreOutcomes: Readonly<Record<(typeof coreJourneys)[number], ReadonlyArray<string>>> =
  {
    'sign-up': ['signed-up', 'email-verified', 'email-taken-refused', 'weak-password-refused'],
    'sign-in': ['signed-out', 'signed-in', 'session-kept', 'wrong-password-refused'],
    onboarding: ['onboarded', 'onboarding-resumed', 'required-field-refused'],
    'profile-management': ['profile-saved', 'email-changed', 'invalid-field-refused'],
    'billing-and-checkout': ['plan-upgraded', 'plan-cancelled', 'card-declined', 'renewal-failed'],
    'roles-and-access': ['member-invited', 'member-joined', 'role-refused'],
    'account-security': ['password-changed', 'password-reset', 'wrong-password-refused'],
    'contact-support': ['support-request-sent', 'empty-request-refused'],
  };

/**
 * The failure states of each core journey, a part of `coreOutcomes`. Only
 * these may go in `without` of `clutch.yaml`, for a product that does not have
 * the state, so no project leaves out what a journey exists to prove.
 */
export const coreFailureStates: Readonly<
  Record<(typeof coreJourneys)[number], ReadonlyArray<string>>
> = {
  'sign-up': ['email-taken-refused', 'weak-password-refused'],
  'sign-in': ['wrong-password-refused'],
  onboarding: ['onboarding-resumed', 'required-field-refused'],
  'profile-management': ['invalid-field-refused'],
  'billing-and-checkout': ['card-declined', 'renewal-failed'],
  'roles-and-access': ['role-refused'],
  'account-security': ['wrong-password-refused'],
  'contact-support': ['empty-request-refused'],
};

/**
 * The outcomes that a `Core: <name>` journey must record: `signed-up` first,
 * then the catalog's, less the failure states in `without`.
 */
export function requiredOutcomes(
  name: (typeof coreJourneys)[number],
  without: ReadonlyArray<string> = [],
): string[] {
  const leftOut = new Set(coreFailureStates[name].filter((state) => without.includes(state)));
  return [...new Set(['signed-up', ...coreOutcomes[name]])].filter(
    (outcome) => !leftOut.has(outcome),
  );
}

type JourneyConfig = {
  coreJourneys?: Record<string, { without?: Record<string, unknown> } | string>;
  journeys?: { inbox?: ReadonlyArray<string> };
};

function journeyConfig(root: string): JourneyConfig | null {
  const file = path.join(root, 'clutch.yaml');
  return existsSync(file) ? (parse(readFileSync(file, 'utf-8')) as JourneyConfig | null) : null;
}

/** The failure states that `clutch.yaml` leaves out of the core journey `name`. */
export function coreWithout(root: string, name: string): ReadonlyArray<string> {
  const decision = journeyConfig(root)?.coreJourneys?.[name];
  return typeof decision === 'object' ? Object.keys(decision.without ?? {}) : [];
}

/** The command that reads the project's test inbox, which `journeys.inbox` names. */
export const inboxCommandOf = (root: string) => journeyConfig(root)?.journeys?.inbox;

/**
 * The devices that each web journey runs on, on every PR: the three widths of
 * docs/principles/mobile-first.md#three-widths. `width` names the screenshot
 * baselines of each one. See docs/contributing/end-to-end-testing.md#devices.
 */
export const webDevices = [
  { name: 'Phone', width: 'mobile', viewport: { width: 390, height: 844 } },
  { name: 'Tablet', width: 'tablet', viewport: { width: 820, height: 1180 } },
  { name: 'Desktop', width: 'desktop', viewport: { width: 1440, height: 900 } },
] as const;

/** The verify config that registers each journey as a flow. */
export const verificationFile = '.agents/skills/verify/verification.json';

/** A journey that names no budget must finish in this many seconds. */
const defaultBudgetSeconds = 60;

/** The flow command that runs a journey. */
export const journeyCommand = (id: string) => ['mise', 'exec', '--', 'bun', 'run', 'journey', id];
export const nativeJourneyCommands = (id: string) => [
  ['mise', 'exec', '--', 'bun', 'run', 'native:build', '--platform', 'ios', '--install'],
  ['mise', 'exec', '--', 'bun', 'run', 'journey', '--native', 'ios', id],
];

function folders(root: string, parent: string): string[] {
  const folder = path.join(root, parent);
  return existsSync(folder)
    ? readdirSync(folder, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : [];
}

/** Each journey file in each feature. */
export function journeys(root: string): Journey[] {
  return folders(root, 'features').flatMap((feature) => {
    const folder = path.join(root, 'features', feature, 'journeys');
    if (!existsSync(folder)) {
      return [];
    }
    return readdirSync(folder).flatMap((name) => {
      const kind = Catalog.journeyKinds.find(([suffix]) => name.endsWith(suffix));
      if (kind === undefined) {
        return [];
      }
      const [suffix, platforms] = kind;
      return platforms.map((platform) => ({
        id: name.slice(0, -suffix.length),
        feature,
        file: `features/${feature}/journeys/${name}`,
        platform,
      }));
    });
  });
}

// Each CI runner keeps all three viewports of a spec together. Sort before
// splitting so independent checkouts agree even on different filesystems.
export function webShard(web: Journey[], shard?: string): Journey[] {
  if (shard === undefined) {
    return web;
  }
  if (shard !== '1' && shard !== '2') {
    throw new Error('JOURNEY_SHARD must be 1 or 2.');
  }
  return web
    .toSorted((a, b) => a.file.localeCompare(b.file, 'en'))
    .filter((_, index) => index % 2 === Number(shard) - 1);
}

/** The header lines of a journey, without the comment marks. */
export function headerOf(source: string): string[] {
  const lines = source.split('\n');
  if (lines[0]?.trim() === '/**') {
    const end = lines.findIndex((line) => line.trim() === '*/');
    return lines.slice(1, end).map((line) => line.replace(/^\s*\* ?/u, '').trimEnd());
  }
  const comments = lines.findIndex((line) => !line.startsWith('#'));
  return lines
    .slice(0, comments === -1 ? lines.length : comments)
    .map((line) => line.replace(/^# ?/u, '').trimEnd());
}

/** The value of a `Name: value` line in a journey header. */
export function fieldOf(header: ReadonlyArray<string>, name: string): string | undefined {
  const line = header.find((item) => item.startsWith(`${name}:`));
  return line?.slice(name.length + 1).trim() || undefined;
}

/** The seconds that a journey may run, from the `Budget: <n> s` line of its header. */
export function budgetOf(root: string, journey: Journey): number {
  const value = fieldOf(headerOf(readFileSync(path.join(root, journey.file), 'utf-8')), 'Budget');
  const seconds = Number(value?.replace(/\s*s$/u, ''));
  return Number.isInteger(seconds) && seconds > 0 ? seconds : defaultBudgetSeconds;
}

/** Find contract builders through import/local aliases, including calls nested in wrappers. */
export function hasContractSteps(source: ts.SourceFile): boolean {
  const names = new Map<string, string>();
  const aliases: ts.VariableDeclaration[] = [];
  function collect(node: ts.Node) {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      node.moduleSpecifier.text === '@repo/journeys/testing/steps'
    ) {
      const bindings = node.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const item of bindings.elements) {
          names.set(item.name.text, (item.propertyName ?? item.name).text);
        }
      } else if (bindings && ts.isNamespaceImport(bindings)) {
        names.set(bindings.name.text, '*');
      }
    }
    if (ts.isVariableDeclaration(node)) {
      aliases.push(node);
    }
    ts.forEachChild(node, collect);
  }
  collect(source);
  function nameOf(node: ts.Node): string | undefined {
    if (ts.isIdentifier(node)) {
      return names.get(node.text);
    }
    if (ts.isParenthesizedExpression(node)) {
      return nameOf(node.expression);
    }
    return ts.isPropertyAccessExpression(node) && nameOf(node.expression) === '*'
      ? node.name.text
      : undefined;
  }
  for (let size = -1; size !== names.size;) {
    ({ size } = names);
    for (const item of aliases) {
      const name = item.initializer && nameOf(item.initializer);
      if (name && ts.isIdentifier(item.name) && !names.has(item.name.text)) {
        names.set(item.name.text, name);
      }
    }
  }
  const contractBuilders = new Set(['tool', 'holds', 'serverHolds']);
  function usesContract(node: ts.Node): boolean {
    return (
      (ts.isCallExpression(node) && contractBuilders.has(nameOf(node.expression) ?? '')) ||
      (ts.forEachChild(node, usesContract) ?? false)
    );
  }
  return usesContract(source);
}
