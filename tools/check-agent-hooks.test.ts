import { expect, test } from 'bun:test';

import * as CheckAgentHooks from '@tools/check-agent-hooks';
import * as Codeowners from '@tools/codeowners';
import { inRepo } from '@tools/testing/in-repo';

const command = (name: string, agent: string) =>
  `cd "$ROOT" && mise exec -- bun .agents/hooks/${name}.ts ${agent}`;

/** A hooks config that runs each `[event, script]` pair for `agent`. */
function config(agent: string, pairs: [string, string][]) {
  const hooks: Record<string, object[]> = {};
  for (const [event, name] of pairs) {
    hooks[event] = [{ hooks: [{ type: 'command', command: command(name, agent) }] }];
  }
  return JSON.stringify({ hooks });
}

const pairs: [string, string][] = [
  ['PreToolUse', 'guard-guardrails'],
  ['Stop', 'end-of-turn'],
];
const valid = {
  [CheckAgentHooks.configs.claude]: config('claude', pairs),
  [CheckAgentHooks.configs.codex]: config('codex', pairs),
  '.agents/hooks/guard-guardrails.ts': '',
  '.agents/hooks/end-of-turn.ts': '',
  'tools/guardrail-files.json': JSON.stringify({ patterns: ['nx.json', 'tools/lint/**'] }),
  '.github/CODEOWNERS': Codeowners.codeownersText(['nx.json', 'tools/lint/**'], ['@owner']),
};

test('two configs that run the same scripts, and full CODEOWNERS, pass', async () => {
  expect(await inRepo(valid, CheckAgentHooks.checkAgentHooks)).toEqual([]);
});

test('a hook in one config only, a wrong agent, and a missing or unused script fail', async () => {
  expect(
    await inRepo(
      {
        ...valid,
        [CheckAgentHooks.configs.codex]: config('codex', [['PreToolUse', 'guard-guardrails']]),
        [CheckAgentHooks.configs.claude]: JSON.stringify({
          hooks: {
            PreToolUse: [{ hooks: [{ command: command('guard-guardrails', 'claude') }] }],
            Stop: [{ hooks: [{ command: command('end-of-turn', 'codex') }] }],
            PostToolUse: [{ hooks: [{ command: 'echo done' }] }],
          },
        }),
        '.agents/hooks/after-edit.ts': '',
      },
      CheckAgentHooks.checkAgentHooks,
    ),
  ).toEqual([
    '.claude/settings.json: the Stop hook passes `codex` as the agent. Pass `claude`.',
    '.claude/settings.json: the PostToolUse hook `echo done` does not run a script in .agents/hooks/. Call `mise exec -- bun .agents/hooks/<name>.ts claude`.',
    '.agents/hooks/after-edit.ts: no hook calls it. Register it in both configs, or delete it.',
    '.agents/hooks/end-of-turn.ts: no hook calls it. Register it in both configs, or delete it.',
  ]);
  expect(
    await inRepo(
      {
        ...valid,
        [CheckAgentHooks.configs.codex]: config('codex', [...pairs, ['PostToolUse', 'after-edit']]),
      },
      CheckAgentHooks.checkAgentHooks,
    ),
  ).toEqual([
    '.claude/settings.json: register the PostToolUse after-edit hook that .codex/hooks.json has.',
    '.agents/hooks/after-edit.ts: a hook calls it, but it does not exist.',
  ]);
});

test('CODEOWNERS must match the generated file and name an owner', async () => {
  expect(
    await inRepo(
      { ...valid, '.github/CODEOWNERS': '/nx.json @owner\n' },
      CheckAgentHooks.checkAgentHooks,
    ),
  ).toEqual([
    '.github/CODEOWNERS: it does not match the one-way-door paths in .clutch/risk.yaml. Run: mise exec -- bun tools/codeowners.ts --write',
  ]);
  const extra = `${valid['.github/CODEOWNERS']}/docs/ @owner\n`;
  expect(
    await inRepo({ ...valid, '.github/CODEOWNERS': extra }, CheckAgentHooks.checkAgentHooks),
  ).toHaveLength(1);
  expect(
    await inRepo({ ...valid, '.github/CODEOWNERS': '/nx.json\n' }, CheckAgentHooks.checkAgentHooks),
  ).toEqual(['.github/CODEOWNERS names no owner. Add a line such as `/AGENTS.md @owner`.']);
  const { '.github/CODEOWNERS': _, ...withoutOwners } = valid;
  expect(await inRepo(withoutOwners, CheckAgentHooks.checkAgentHooks)).toEqual([
    '.github/CODEOWNERS: the file is missing. Restore it from Clutch.',
  ]);
});

/** A config that runs guard-guardrails, guard-dev-servers with `matcher`, and end-of-turn. */
const both = (agent: string, matcher: string) =>
  JSON.stringify({
    hooks: {
      PreToolUse: [
        { hooks: [{ command: command('guard-guardrails', agent) }] },
        { matcher, hooks: [{ command: command('guard-dev-servers', agent) }] },
      ],
      Stop: [{ hooks: [{ command: command('end-of-turn', agent) }] }],
    },
  });

/** A repository whose Claude Code config sends `matcher` to guard-dev-servers. */
const guarded = (matcher: string) => ({
  ...valid,
  '.agents/hooks/guard-dev-servers.ts': '',
  [CheckAgentHooks.configs.claude]: both('claude', matcher),
  [CheckAgentHooks.configs.codex]: both('codex', 'Bash'),
});

test('the Claude Code matcher of guard-dev-servers must name each iOS Simulator tool', async () => {
  expect(
    await inRepo(
      guarded('Bash|mcp__Claude_Code_iOS_Simulator__.*'),
      CheckAgentHooks.checkAgentHooks,
    ),
  ).toEqual([]);
  expect(
    await inRepo(
      guarded('Bash|mcp__Claude_Code_iOS_Simulator__build'),
      CheckAgentHooks.checkAgentHooks,
    ),
  ).toEqual([
    '.claude/settings.json: the PreToolUse matcher of guard-dev-servers misses `mcp__Claude_Code_iOS_Simulator__control`. Add it, so the hook sees each simulator call.',
  ]);
});

test('a Claude Code subagent runs the end-of-turn checks, with no Codex match', async () => {
  expect(
    await inRepo(
      {
        ...valid,
        [CheckAgentHooks.configs.claude]: config('claude', [
          ...pairs,
          ['SubagentStop', 'end-of-turn'],
        ]),
      },
      CheckAgentHooks.checkAgentHooks,
    ),
  ).toEqual([]);
  expect(
    await inRepo(
      {
        ...valid,
        [CheckAgentHooks.configs.codex]: config('codex', [
          ...pairs,
          ['SubagentStop', 'end-of-turn'],
        ]),
      },
      CheckAgentHooks.checkAgentHooks,
    ),
  ).toEqual([
    '.claude/settings.json: register the SubagentStop end-of-turn hook that .codex/hooks.json has.',
  ]);
});
