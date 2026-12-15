import { expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import * as Ruleset from '@/ruleset/ruleset';
import type { Gh } from '@/ruleset/ruleset';
import { defined } from '@/testing/defined';
import * as GitRepo from '@/testing/git-repo';

const repo = 'acme/shop';

const file = {
  name: 'main',
  bypass_actors: [{ actor_type: 'RepositoryRole', actor_id: 5, bypass_mode: 'always' }],
  rules: [
    { type: 'deletion' },
    {
      type: 'required_status_checks',
      parameters: { required_status_checks: [{ context: 'validate' }, { context: 'sast' }] },
    },
  ],
};

/** A fake `gh`: answers GET routes from `routes`, and records each write. */
function fakeGh(routes: globalThis.Record<string, unknown>) {
  const writes: string[][] = [];
  const gh: Gh = (args) => {
    if (args.includes('-X')) {
      writes.push(args);
      return Promise.resolve({ ok: true, out: '{}', err: '' });
    }
    const answer = routes[defined(args[1])];
    return Promise.resolve(
      answer === undefined
        ? { ok: false, out: '', err: 'gh: Not Found (HTTP 404)' }
        : { ok: true, out: JSON.stringify(answer), err: '' },
    );
  };
  return { gh, writes };
}

test('a bypass actor that names a variable gets its value, or is dropped with a note', async () => {
  const app = {
    name: 'main',
    bypass_actors: [{ actor_type: 'Integration', actor_id: 'vars.APP_ID', bypass_mode: 'always' }],
  };
  const withVar = fakeGh({ [`repos/${repo}/actions/variables/APP_ID`]: { value: '42' } });
  const resolved = await Ruleset.resolveRuleset(app, repo, withVar.gh);
  expect(resolved.notes).toEqual([]);
  expect(resolved.ruleset.bypass_actors).toEqual([
    { actor_type: 'Integration', actor_id: 42, bypass_mode: 'always' },
  ]);
  const without = await Ruleset.resolveRuleset(app, repo, fakeGh({}).gh);
  expect(without.ruleset.bypass_actors).toHaveLength(0);
  expect(without.notes[0]).toContain('APP_ID is not set');
});

test('differences ignore the defaults GitHub adds and list order, and name missing and extra items', () => {
  const live = {
    id: 7,
    name: 'main',
    rules: [
      {
        type: 'required_status_checks',
        parameters: {
          do_not_enforce_on_create: false,
          required_status_checks: [{ context: 'sast' }, { context: 'validate' }],
        },
      },
      { type: 'deletion' },
    ],
  };
  const want = { name: 'main', rules: file.rules };
  expect(Ruleset.rulesetDifferences(want, live)).toEqual([]);
  const drifted = {
    ...live,
    rules: [
      {
        type: 'required_status_checks',
        parameters: { required_status_checks: [{ context: 'validate' }, { context: 'old' }] },
      },
      { type: 'deletion' },
    ],
  };
  expect(Ruleset.rulesetDifferences(want, drifted)).toEqual([
    'rules[required_status_checks].parameters.required_status_checks: missing sast',
    'rules[required_status_checks].parameters.required_status_checks: extra old',
  ]);
  expect(
    Ruleset.rulesetDifferences({ enforcement: 'active' }, { enforcement: 'disabled' }),
  ).toEqual(['enforcement: "disabled", want "active"']);
});

test('apply creates a missing ruleset with POST and updates one by name with PUT', async () => {
  await using project = await GitRepo.gitRepo(
    { '.github/rulesets/main.json': JSON.stringify(file) },
    { git: false },
  );
  const bodies: string[] = [];
  const writeInput = (body: string) => {
    bodies.push(body);
    return Promise.resolve(`/tmp/body-${bodies.length}.json`);
  };
  const empty = fakeGh({ [`repos/${repo}/rulesets?per_page=100`]: [] });
  expect(await Ruleset.applyRulesets(project.root, repo, empty.gh, writeInput)).toEqual([
    { file: '.github/rulesets/main.json', name: 'main', action: 'created' },
  ]);
  expect(empty.writes).toEqual([
    ['api', '-X', 'POST', `repos/${repo}/rulesets`, '--input', '/tmp/body-1.json'],
  ]);
  // The role bypass names no repository variable, so it goes to GitHub as it is.
  expect(JSON.parse(defined(bodies[0]))).toEqual(file);
  const existing = fakeGh({
    [`repos/${repo}/rulesets?per_page=100`]: [{ id: 7, name: 'main' }],
    [`repos/${repo}/rulesets/7`]: { id: 7, name: 'main' },
  });
  await Ruleset.applyRulesets(project.root, repo, existing.gh, writeInput);
  expect(defined(existing.writes[0]).slice(1, 4)).toEqual([
    '-X',
    'PUT',
    `repos/${repo}/rulesets/7`,
  ]);
});

test('compare reports matches and missing, skips keys the file does not name, and never writes', async () => {
  await using project = await GitRepo.gitRepo(
    { '.github/rulesets/main.json': JSON.stringify(file) },
    { git: false },
  );
  const live = { ...file, id: 7 };
  const matching = fakeGh({
    [`repos/${repo}/rulesets?per_page=100`]: [{ id: 7, name: 'main' }],
    [`repos/${repo}/rulesets/7`]: live,
  });
  const states = await Ruleset.compareRulesets(project.root, repo, matching.gh);
  expect(states.map((item) => item.state)).toEqual(['matches']);
  expect(matching.writes).toEqual([]);
  expect(Ruleset.renderRulesets(states)).toBe('Ruleset main: matches .github/rulesets/main.json');
  const missing = fakeGh({ [`repos/${repo}/rulesets?per_page=100`]: [] });
  const [absent] = await Ruleset.compareRulesets(project.root, repo, missing.gh);
  expect(defined(absent).state).toBe('missing');
  const drifted = fakeGh({
    [`repos/${repo}/rulesets?per_page=100`]: [{ id: 7, name: 'main' }],
    [`repos/${repo}/rulesets/7`]: { ...live, enforcement: 'disabled' },
  });
  const [unnamed] = await Ruleset.compareRulesets(project.root, repo, drifted.gh);
  expect(defined(unnamed).state).toBe('matches');
});

test('a required check pinned to an app differs from an unpinned one on GitHub', () => {
  const want = {
    rules: [
      {
        type: 'required_status_checks',
        parameters: { required_status_checks: [{ context: 'validate', integration_id: 15_368 }] },
      },
    ],
  };
  const unpinned = {
    rules: [
      {
        type: 'required_status_checks',
        parameters: { required_status_checks: [{ context: 'validate' }] },
      },
    ],
  };
  expect(Ruleset.rulesetDifferences(want, unpinned)).toEqual([
    'rules[required_status_checks].parameters.required_status_checks[validate].integration_id: null, want 15368',
  ]);
  const pinned = {
    rules: [
      {
        type: 'required_status_checks',
        parameters: { required_status_checks: [{ context: 'validate', integration_id: 15_368 }] },
      },
    ],
  };
  expect(Ruleset.rulesetDifferences(want, pinned)).toEqual([]);
});

test('the main ruleset lets only the admin role bypass, requires only validate, and pins no app', async () => {
  const shipped = path.resolve(import.meta.dir, '../../../../.github/rulesets/main.json');
  const main = JSON.parse(await readFile(shipped, 'utf-8')) as {
    bypass_actors: unknown[];
    rules: {
      type: string;
      parameters?: {
        strict_required_status_checks_policy?: boolean;
        required_status_checks?: globalThis.Record<string, unknown>[];
      };
    }[];
  };
  // The owner's own login pushes the release, so the admin role bypasses. Local runners post the checks.
  expect(main.bypass_actors).toEqual([
    { actor_type: 'RepositoryRole', actor_id: 5, bypass_mode: 'always' },
  ]);
  const checks = defined(main.rules.find((rule) => rule.type === 'required_status_checks'));
  expect(checks.parameters?.strict_required_status_checks_policy).toBe(false);
  // A PR waits for validate. The other checks run on main, after the merge.
  expect(checks.parameters?.required_status_checks).toEqual([{ context: 'validate' }]);
  expect(main.rules.map((rule) => rule.type)).toEqual([
    'deletion',
    'non_fast_forward',
    'pull_request',
    'required_status_checks',
  ]);
});
