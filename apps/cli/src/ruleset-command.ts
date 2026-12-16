import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { commandResult } from '@/command-result';
import * as Remote from '@/doctor/remote';
import * as Ruleset from '@/ruleset/ruleset';

async function run(args: string[], cwd: string): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      root: { type: 'string' },
      repo: { type: 'string' },
      apply: { type: 'boolean' },
      json: { type: 'boolean' },
    },
  });
  const root = path.resolve(cwd, values.root ?? '.');
  const repo = values.repo ?? (await Remote.originRepo(root));
  if (!repo) {
    throw new Error('No GitHub origin remote. Pass --repo OWNER/NAME.');
  }
  if (values.apply) {
    const folder = await mkdtemp(path.join(tmpdir(), 'clutch-ruleset-'));
    try {
      let count = 0;
      const done = await Ruleset.applyRulesets(root, repo, Remote.runGh, async (body) => {
        count += 1;
        const file = path.join(folder, `ruleset-${count}.json`);
        await writeFile(file, body);
        return file;
      });
      for (const item of done) {
        console.log(`Ruleset ${item.name}: ${item.action} on ${repo} from ${item.file}.`);
      }
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  }
  const states = await Ruleset.compareRulesets(root, repo, Remote.runGh);
  console.log(
    values.json
      ? JSON.stringify({ schemaVersion: 1, repo, rulesets: states })
      : Ruleset.renderRulesets(states),
  );
  return states.every((item) => item.state === 'matches') ? 0 : 2;
}

/** `clutch ruleset`: compare the ruleset files with GitHub, and with --apply, create or update them. */
export function rulesetCommand(args: string[], cwd: string): Promise<number> {
  return commandResult(() => run(args, cwd), args.includes('--json'));
}
