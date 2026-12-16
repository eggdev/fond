import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as ClutchCheckout from '@/clutch-checkout';
import { loadClutchConfig } from '@/clutch-config/load';
import type { ClutchConfig } from '@/clutch-config/schema';
import { commandResult } from '@/command-result';
import * as Baseline from '@/doctor/baseline';
import { coreJourneyFindings } from '@/doctor/core-journeys';
import * as Detect from '@/doctor/detect';
import { gate } from '@/doctor/gate';
import * as NativeMachine from '@/doctor/native-machine';
import * as Remote from '@/doctor/remote';
import * as Report from '@/doctor/report';
import * as Sast from '@/doctor/sast';
import * as Format from '@/format';
import * as Git from '@/git';
import * as Parse from '@/issues/parse';
import * as Ruleset from '@/ruleset/ruleset';
import type { RulesetState } from '@/ruleset/ruleset';

async function headCommit(root: string) {
  const head = await Git.git(root, 'rev-parse', 'HEAD');
  return head.ok ? head.out : null;
}

/** The status of each Clutch issue in `root`. A repository without `.clutch/issues` has none. */
async function issueStatuses(root: string) {
  try {
    const { issues } = await Parse.readIssues(root);
    return new Map(issues.map((issue) => [issue.id, issue.status]));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return new Map<string, string>();
    }
    throw error;
  }
}

/**
 * With `--remote`, how each file in .github/rulesets compares with GitHub, or
 * why doctor cannot tell. Only GET requests.
 */
async function rulesetStates(root: string, repo: string | undefined) {
  const name = repo ?? (await Remote.originRepo(root));
  if (!name) {
    return 'no GitHub origin remote';
  }
  try {
    return await Ruleset.compareRulesets(root, name, Remote.runGh);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function rulesetFindings(states: RulesetState[] | string) {
  if (typeof states === 'string') {
    return [];
  }
  return states
    .filter((item) => item.state !== 'matches')
    .map((item) => ({
      id: 'ruleset',
      kind: 'ruleset drift',
      message: `ruleset drift: GitHub's ruleset ${item.name} ${item.state === 'missing' ? 'does not exist' : 'differs from'} ${item.file}. Run: mise exec -- bun run clutch ruleset --apply`,
    }));
}

/** The verification gate of `bun run pr open`. enforce is the default. */
const gateLine = (config?: ClutchConfig) =>
  `Verification gate: ${config?.verification?.gate ?? 'enforce'}`;

/** Gives local detections a GitHub probe only when remote checking was requested. */
async function detectCapabilities(
  root: string,
  entries: Parameters<typeof Detect.detect>[1],
  remote: boolean,
  repo: string | undefined,
) {
  const probe = remote
    ? Remote.remoteProber({ root, ...(repo === undefined ? {} : { repo }), gh: Remote.runGh })
    : undefined;
  const detections = await Detect.detect(root, entries, {
    remote,
    ...(probe === undefined ? {} : { probe }),
  });
  return { probe, detections };
}

async function run(args: string[], cwd: string): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      root: { type: 'string' },
      json: { type: 'boolean' },
      remote: { type: 'boolean' },
      category: { type: 'string' },
      phase: { type: 'string' },
      check: { type: 'boolean' },
      'write-baseline': { type: 'boolean' },
      'allow-downgrade': { type: 'boolean' },
      repo: { type: 'string' },
    },
  });
  const root = path.resolve(cwd, values.root ?? '.');
  // The registry of the Clutch that runs: a clone's, or the one built into the release binary.
  const registry = await ClutchCheckout.capabilityRegistry();
  if (!registry.capabilities) {
    throw new Error(
      registry.errors
        .map((error) => `registry ${error.id} ${error.field}: ${error.message}`)
        .join('\n'),
    );
  }
  const loaded = await loadClutchConfig(root);
  if (loaded.kind === 'invalid') {
    throw new Error(
      loaded.errors.map((error) => `clutch.yaml ${error.path}: ${error.message}`).join('\n'),
    );
  }
  const config = loaded.kind === 'loaded' ? loaded.config : undefined;
  const entries = registry.capabilities.filter(
    (entry) =>
      (!values.category || entry.category === values.category) &&
      (!values.phase || entry.phase === values.phase),
  );
  const { probe, detections } = await detectCapabilities(
    root,
    entries,
    values.remote === true,
    values.repo,
  );
  const report = Report.buildReport(entries, detections, config);
  const sast = await Sast.sastPath(config, probe);
  const rulesets = values.remote ? await rulesetStates(root, values.repo) : null;
  if (values['write-baseline']) {
    const next = Baseline.nextBaseline(
      detections,
      await Baseline.readBaseline(root),
      values['allow-downgrade'],
    );
    await Baseline.writeBaseline(root, next);
    console.log(`${Baseline.baselineFile} records ${Object.keys(next).length} capabilities.`);
    return 0;
  }
  if (values.check) {
    const issues = await issueStatuses(root);
    const baseline = await Baseline.readBaseline(root);
    const result = gate(report.results, {
      docs: new Map(entries.map((entry) => [entry.id, entry.doc])),
      issues,
      today: new Date().toISOString().slice(0, 10),
      ...(baseline === undefined ? {} : { baseline }),
    });
    const findings = [
      ...(rulesets ? rulesetFindings(rulesets) : []),
      ...(await coreJourneyFindings(root, config)),
    ];
    if (findings.length > 0) {
      result.failures.push(...findings);
      result.code = 1;
    }
    if (sast.problem) {
      result.failures.push({
        id: 'sast',
        kind: 'sast mismatch',
        message: `sast mismatch: ${sast.problem}`,
      });
      result.code = 1;
    }
    if (values.json) {
      console.log(JSON.stringify({ schemaVersion: 1, root, ...result }));
    } else {
      for (const finding of [...result.failures, ...result.warnings]) {
        console.log(finding.message);
      }
      if (result.code === 2) {
        console.log(
          `Improved since the baseline: ${result.improved.join(', ')}. Run: mise exec -- bun run clutch doctor --write-baseline`,
        );
      }
      console.log(
        `doctor --check: ${result.failures.length} failures, ${result.warnings.length} warnings.`,
      );
    }
    return result.code;
  }
  // Advice about this machine only: no exit code, capability or baseline reads it.
  const place = { env: process.env, home: os.homedir() };
  const machine = await NativeMachine.nativeMachine(root, place);
  if (values.json) {
    console.log(
      JSON.stringify({
        schemaVersion: 1,
        root,
        registryCommit: await headCommit(Format.cliRoot),
        ...report,
        sast,
        rulesets,
        machine,
      }),
    );
  } else {
    console.log(Report.renderReport(report));
    console.log(Sast.renderSast(sast));
    console.log(gateLine(config));
    if (typeof rulesets === 'string') {
      console.log(`Rulesets: unknown (${rulesets})`);
    } else if (rulesets) {
      console.log(Ruleset.renderRulesets(rulesets));
    }
    if (machine) {
      console.log(NativeMachine.renderNativeMachine(machine, place));
    }
  }
  return 0;
}

/** `clutch doctor`: which capabilities a repository has, next to what its clutch.yaml declares. */
export function doctorCommand(args: string[], cwd: string): Promise<number> {
  return commandResult(() => run(args, cwd), args.includes('--json'));
}
