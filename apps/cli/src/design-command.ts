import path from 'node:path';
import { parseArgs } from 'node:util';

import { commandResult } from '@/command-result';
import { designAudit } from '@/design-audit';

async function run(args: string[], cwd: string) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { root: { type: 'string' }, json: { type: 'boolean' } },
  });
  if (positionals.length !== 1 || positionals[0] !== 'audit') {
    throw new Error('Usage: clutch design audit [--root DIR] [--json]');
  }
  const report = await designAudit(path.resolve(cwd, values.root ?? '.'));
  if (values.json) {
    console.log(JSON.stringify(report));
    return 0;
  }
  const { coverage } = report;
  console.log(
    `Design audit · ${coverage.guidance} guidance files, ${coverage.implementation} source files, ${coverage.tests} tests, ${coverage.skipped} skipped`,
  );
  console.log('Project declarations to preserve');
  for (const item of report.invariants) {
    console.log(`  ${item.file}:${item.line}  ${item.id ? `${item.id} · ` : ''}${item.summary}`);
    for (const doc of item.docs ?? []) {
      console.log(`    ${doc}`);
    }
    if (item.journey) {
      console.log(`    ${item.journey}  ${item.proof?.join(', ')}`);
    }
  }
  console.log(`Potential conflicts to verify (${report.findings.length})`);
  for (const item of report.findings) {
    console.log(`  ${item.file}:${item.line}  ${item.id} (${item.source})  ${item.remedy}`);
  }
  console.log('Example test references to inspect');
  for (const item of report.evidence) {
    console.log(`  ${item.file}:${item.line}  ${item.topic}`);
  }
  for (const gap of report.gaps) {
    console.log(`Gap · ${gap}`);
  }
  for (const step of report.review) {
    console.log(step);
  }
  return 0;
}

/** Reports local guidance and evidence without modifying a consuming project. */
export function designCommand(args: string[], cwd: string) {
  return commandResult(() => run(args, cwd), args.includes('--json'));
}
