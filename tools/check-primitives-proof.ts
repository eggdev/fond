import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import * as Journeys from '@tools/journeys/journeys';
import type { DeviceRun } from '@tools/journeys/measures';
import * as ImportPolicyMjs from '@tools/lint/import-policy.mjs';

/** Check actual browser attempts, including the feature file that produced them. */
export function proofProblems(root: string, shard?: string): string[] {
  const invariants: { id: string; journey: string }[] =
    ImportPolicyMjs.readRegistry(root)?.invariants ?? [];
  if (invariants.length === 0) {
    return ['No invariants registered in primitives.yaml.'];
  }
  const web = Journeys.journeys(root).filter((item) => item.platform === 'web');
  const selected = new Set(Journeys.webShard(web, shard));
  if (selected.size === 0) {
    return ['No web journeys selected.'];
  }
  const errors: string[] = [];
  for (const { id, journey } of invariants) {
    const spec = web.find((item) => item.id === journey);
    // An unknown spec must fail on both runners.
    if (spec && !selected.has(spec)) {
      continue;
    }
    const file = path.join(root, 'test-results/journeys/measures', `${journey}.json`);
    if (!spec || !existsSync(file)) {
      errors.push(`${id}: missing web spec or measures for ${journey}.`);
      continue;
    }
    const measures: { journey: string; file: string; runs: DeviceRun[] } = JSON.parse(
      readFileSync(file, 'utf-8'),
    );
    for (const { name } of Journeys.webDevices) {
      const passed =
        measures.journey === journey &&
        measures.file === spec.file &&
        measures.runs.some(
          (run) =>
            run.platform === 'web' &&
            run.device === name &&
            run.result === 'passed' &&
            run.attempts.some(
              (attempt) =>
                attempt.device === name &&
                attempt.status === 'passed' &&
                attempt['journey'] === journey &&
                attempt['file'] === spec.file,
            ),
        );
      if (!passed) {
        errors.push(`${id}: ${journey} has no passing attempt on ${name}.`);
      }
    }
  }
  return errors;
}

if (import.meta.main) {
  const errors = proofProblems(process.cwd(), process.env['JOURNEY_SHARD']);
  if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('The selected journeys passed their registered invariants on every web device.');
  }
}
