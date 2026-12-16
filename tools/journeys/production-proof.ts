import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { JourneyData } from '@repo/journeys/types/steps';
import * as CoreProof from '@tools/journeys/core-proof';
import * as Journeys from '@tools/journeys/journeys';
import type { Journey } from '@tools/journeys/journeys';

/**
 * Which journeys prove production after a deploy. Without public mode, they
 * are the core journeys. In public mode (`APP_ACCESS=public`, the variable
 * the API reads), no one signs in, so they are the visitor journeys. See
 * docs/contributing/architecture/request-context.md#public-mode.
 */

const guide = 'See docs/contributing/architecture/request-context.md#public-mode.';

/** Whether the `Actor and platform:` field of a journey's header names a visitor. */
function isVisitor(root: string, journey: Journey) {
  const header = Journeys.headerOf(readFileSync(path.join(root, journey.file), 'utf-8'));
  return /^an? visitor\b/iu.test(Journeys.fieldOf(header, 'Actor and platform') ?? '');
}

/** A path of the deployment: it starts with one `/`, so the browser resolves it against the URL under proof. */
const isDeploymentPath = (value: string) => value.startsWith('/') && !value.startsWith('//');

const isJourneyData = (value: unknown): value is JourneyData =>
  typeof value === 'object' && value !== null && 'steps' in value && Array.isArray(value.steps);

/**
 * Runs `read` with `JOURNEY_COMPILE=1`, so an imported journey registers no
 * test. One window covers the whole batch, and the batch imports one journey
 * at a time, so no import runs after another one restored the variable.
 */
async function compileMode<A>(read: () => Promise<A>): Promise<A> {
  const previous = process.env['JOURNEY_COMPILE'];
  process.env['JOURNEY_COMPILE'] = '1';
  try {
    return await read();
  } finally {
    if (previous === undefined) {
      delete process.env['JOURNEY_COMPILE'];
    } else {
      process.env['JOURNEY_COMPILE'] = previous;
    }
  }
}

/** The steps of a journey in data form, or why they cannot be read. Call it inside `compileMode`. */
async function stepsOf(root: string, journey: Journey) {
  try {
    const loaded: Record<string, unknown> = await import(path.join(root, journey.file));
    const found = Object.values(loaded).filter(isJourneyData);
    return found.length === 1 ? (found[0]?.steps ?? 'none') : 'none';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/**
 * Why a visitor journey would not prove the deployment, if it would not. Its
 * first step opens a path of the deployment, each step that opens a page
 * opens a path of it, and a step asserts what the page shows. So each page
 * that the journey opens comes from the URL under proof, and an unreachable
 * deployment fails the journey.
 */
async function offDeployment(root: string, journey: Journey): Promise<string[]> {
  const steps = await stepsOf(root, journey);
  if (typeof steps === 'string') {
    const why = steps === 'none' ? '' : ` Its import failed: ${steps}`;
    return [
      `${journey.file}: it must export one journey(...) call, so the proof can read its steps.${why}`,
    ];
  }
  const problems: string[] = [];
  const [first] = steps;
  if (first?.do !== 'open' || !isDeploymentPath(first.path)) {
    problems.push(
      `${journey.file}: its first step must open a path of the deployment, such as open('/').`,
    );
  }
  for (const step of steps) {
    if (step.do === 'open' && !isDeploymentPath(step.path)) {
      problems.push(
        `${journey.file}: it opens ${step.path}, which is not a path of the deployment.`,
      );
    }
  }
  if (!steps.some((step) => step.do === 'see' || step.do === 'outcome')) {
    problems.push(
      `${journey.file}: it asserts nothing that the deployment shows. Add a see(...) step.`,
    );
  }
  return problems;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

/**
 * Why the deployment at `url` does not run in public mode, if it does not.
 * The API's `GET /health` names the access mode of the Layer that runs, so a
 * proof step whose environment says public cannot skip the core journeys of a
 * sign-in deployment.
 */
async function notPublic(url: string): Promise<string | undefined> {
  const health = new URL('/health', url).href;
  try {
    const response = await fetch(health, { signal: AbortSignal.timeout(10_000) });
    const body: unknown = await response.json();
    const access = isRecord(body) ? body['access'] : undefined;
    return access === 'public'
      ? undefined
      : `APP_ACCESS=public in this run, but the deployment's ${health} reports access ${JSON.stringify(access ?? null)}. Set APP_ACCESS to the same value for the API and the proof.`;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return `APP_ACCESS=public in this run, but ${health} did not report the API's access mode (${reason}). Route /health to the API, as /sync and /mcp are.`;
  }
}

/**
 * The journeys that prove the deployment at `url`, or why none can. `env` is
 * the environment of the run. In public mode, the deployment must report
 * public mode, and each visitor journey must prove the deployment, or the
 * proof fails. Exported for the runner and its tests.
 */
export async function productionJourneys(
  root: string,
  found: ReadonlyArray<Journey>,
  env: Readonly<Record<string, string | undefined>>,
  url: string,
): Promise<Journey[] | string> {
  if (env['APP_ACCESS'] !== 'public') {
    const core = found.filter((journey) => CoreProof.isCore(root, journey));
    return core.length > 0
      ? core
      : 'No core journey exists, so production has no proof. Add a journey with a `Core:` line.';
  }
  const visitors = found.filter((journey) => isVisitor(root, journey));
  if (visitors.length === 0) {
    return `APP_ACCESS=public, and no journey header has an \`Actor and platform: a visitor\` field, so production has no proof. Add a visitor journey. ${guide}`;
  }
  const problems = await compileMode(async () => {
    const all: string[] = [];
    for (const journey of visitors) {
      all.push(...(await offDeployment(root, journey)));
    }
    return all;
  });
  const mismatch = problems.length > 0 ? undefined : await notPublic(url);
  if (mismatch !== undefined) {
    problems.push(mismatch);
  }
  return problems.length > 0 ? [...problems, guide].join('\n') : visitors;
}
