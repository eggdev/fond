import { expect, test } from 'bun:test';
import { chmod, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { Effect } from 'effect';

import type { Gh } from '@/doctor/remote';
import * as GitRepo from '@/testing/git-repo';
import * as Change from '@/tickets/change';
import * as Store from '@/tickets/store';
import * as Handlers from '@/workflow/handlers';
import type { WorkflowStatus } from '@/workflow/kernel.machine';
import * as Runner from '@/workflow/runner';
import type { WorkflowDefinition } from '@/workflow/schema';

const agent = [
  '---',
  'role: implement',
  'description: Stub agent.',
  'harness: claude',
  'model: claude-opus-5-5',
  'runner: spark',
  '---',
  'Run the step.',
].join('\n');

function project() {
  return GitRepo.gitRepo({
    'factory/models.yaml': 'models:\n  - id: claude-opus-5-5\n    harness: claude\n',
    'factory/runners/spark.yaml':
      'description: Local runner.\nmachine: spark\nworkspace: worktree\n',
    'factory/agents/review/agent.md': agent,
    'factory/agents/implement/agent.md': agent.replace('Run the step.', 'Make repairs.'),
    '.clutch/issues/CL-1002.md': '# Verify a workflow outcome.',
  });
}

async function harness(parent: string, body: string) {
  const file = path.join(parent, 'claude');
  await writeFile(file, `#!/bin/sh\n${body}\n`);
  await chmod(file, 0o755);
}

const definition: WorkflowDefinition = {
  name: 'review',
  description: 'Review gate.',
  execution: 'parallel',
  maxRounds: 1,
  steps: [{ id: 'review', dependsOn: [], required: true, agent: 'review' }],
};

test.each([
  ['WORKFLOW_OUTCOME: fail', 0, 'failed'],
  ['WORKFLOW_OUTCOME: cancel', 0, 'cancelled'],
  ['No marker', 0, 'failed'],
  ['WORKFLOW_OUTCOME: pass', 1, 'failed'],
  ['WORKFLOW_OUTCOME: pass', 0, 'passed'],
] satisfies [string, number, WorkflowStatus][])(
  'honors agent stdout %s with exit %i',
  async (line, exitCode, expected) => {
    await using repo = await project();
    await harness(repo.parent, `printf '%s\\n' '${line}'\nexit ${exitCode}`);
    const handlers = Handlers.buildDefaultHandlers(definition, {
      factoryRoot: path.join(repo.root, 'factory'),
      projectRoot: repo.root,
      env: { PATH: repo.parent },
    });
    const result = await Effect.runPromise(
      Runner.runWorkflow({ definition, handlers, root: repo.root, issue: 'CL-1002' }),
    );
    expect(result.status).toBe(expected);
  },
);

test('pins the PR once per round and hands failed findings to rework before reading the next head', async () => {
  await using repo = await project();
  const original = 'a'.repeat(40);
  const updated = 'b'.repeat(40);
  await harness(
    repo.parent,
    [
      'prompt=$(cat)',
      'case "$prompt" in',
      '  *"review/round-rework"*)',
      '    printf "%s" "$prompt" > rework.txt',
      '    touch fixed',
      '    printf "WORKFLOW_OUTCOME: pass\\n" ;;',
      '  *"review/review (round 1/"*) printf "WORKFLOW_OUTCOME: fail repair needed\\n" ;;',
      '  *) printf "WORKFLOW_OUTCOME: pass\\n" ;;',
      'esac',
    ].join('\n'),
  );
  const review: WorkflowDefinition = {
    ...definition,
    maxRounds: 2,
    onFailAgent: 'implement',
    steps: [
      ...definition.steps,
      { id: 'verify', dependsOn: [], required: true, agent: 'review' },
      { id: 'confirm', dependsOn: ['review', 'verify'], required: true, agent: 'review' },
    ],
  };
  const requests: string[] = [];
  const gh: Gh = async (args) => {
    requests.push(args.join(' '));
    const head = (await Bun.file(path.join(repo.root, 'fixed')).exists()) ? updated : original;
    return { ok: true, out: JSON.stringify({ head: { sha: head } }), err: '' };
  };
  const options = {
    factoryRoot: path.join(repo.root, 'factory'),
    projectRoot: repo.root,
    gh,
    repo: 'owner/repo',
    env: { PATH: `${repo.parent}:${process.env['PATH']}` },
  };
  const result = await Effect.runPromise(
    Runner.runWorkflow({
      definition: review,
      handlers: Handlers.buildDefaultHandlers(review, options),
      ...Handlers.buildWorkflowHooks(review, options),
      root: repo.root,
      pr: 7,
    }),
  );
  expect(result.status).toBe('passed');
  expect(result.headSha).toBe(updated);
  expect(requests).toEqual(['api repos/owner/repo/pulls/7', 'api repos/owner/repo/pulls/7']);
  expect(
    result.trace.map((entry) => [entry.stepId, entry.revision, entry.headSha, entry.outcome]),
  ).toEqual([
    ['review', 1, original, 'fail'],
    ['verify', 1, original, 'pass'],
    ['round-rework', 1, original, 'pass'],
    ['review', 2, updated, 'pass'],
    ['verify', 2, updated, 'pass'],
    ['confirm', 2, updated, 'pass'],
  ]);
  const rework = await readFile(path.join(repo.root, 'rework.txt'), 'utf-8');
  expect(rework).toContain('Make repairs.');
  expect(rework).toContain('review: repair needed');
  expect(rework).toContain(original);
});

test('workflow command and agent handlers receive ticket id and ticket record', async () => {
  await using repo = await project();
  using store = await Store.openStore(repo.root);
  const created = Change.addTicket(store, 'tester', {
    prefix: 'CL',
    kind: 'chore',
    hold: false,
    source: null,
    title: 'Dogfood workflow ticket',
    description: 'Verify --ticket reaches agent prompts and command env.',
  });
  const ticketId = created.data.id;
  await harness(
    repo.parent,
    'cat > ticket-prompt.txt\nprintf "WORKFLOW_OUTCOME: pass agent-saw-ticket\\n"',
  );
  const ticketWorkflow: WorkflowDefinition = {
    name: 'ticket-check',
    description: 'Verifies ticket propagation.',
    execution: 'sequential',
    maxRounds: 1,
    steps: [
      {
        id: 'echo',
        dependsOn: [],
        required: true,
        command: ['sh', '-c', 'printf "WORKFLOW_OUTCOME: pass ticket=%s\\n" "$CLUTCH_TICKET"'],
      },
      {
        id: 'agent-step',
        dependsOn: ['echo'],
        required: true,
        agent: 'implement',
      },
    ],
  };
  const options = {
    factoryRoot: path.join(repo.root, 'factory'),
    projectRoot: repo.root,
    env: { ...process.env, PATH: `${repo.parent}:${process.env['PATH']}` },
  };
  const result = await Effect.runPromise(
    Runner.runWorkflow({
      definition: ticketWorkflow,
      handlers: Handlers.buildDefaultHandlers(ticketWorkflow, options),
      root: repo.root,
      ticket: ticketId,
    }),
  );
  expect(result.status).toBe('passed');
  expect(result.trace[0]?.note).toBe(`ticket=${ticketId}`);
  expect(result.trace[1]?.note).toBe('agent-saw-ticket');
  const prompt = await readFile(path.join(repo.root, 'ticket-prompt.txt'), 'utf-8');
  expect(prompt).toContain(`### Ticket \`${ticketId}\``);
  expect(prompt).toContain('Dogfood workflow ticket');
});
