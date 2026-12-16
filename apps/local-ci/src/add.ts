import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { parseDocument, stringify } from 'yaml';

import * as Config from '@/config';

/**
 * GitHub Actions runs the CI checks on PRs and pushes, so PR `checks` stay
 * empty and `main.checks` serve only the promoter's `local-ci test` requests.
 */
const checks: string[] = [];
const mainChecks = ['validate', 'journeys', 'secrets', 'commits', 'sast'];

function githubLogin() {
  const result = Bun.spawnSync(['gh', 'api', 'user', '--jq', '.login']);
  const login = result.stdout.toString().trim();
  if (result.exitCode !== 0 || !login) {
    throw new Error(`Could not read gh user: ${result.stderr.toString().trim()}`);
  }
  return login;
}

/** Adds configuration only; credentials and service lifecycle stay with the operator. */
export function addRepository(
  repo: string,
  directory = Config.paths.config,
  login = githubLogin,
): string {
  if (!/^[a-z\d][\w.-]*\/[a-z\d][\w.-]*$/iu.test(repo)) {
    throw new Error('Expected <owner>/<repo>.');
  }
  const file = path.join(directory, 'config.yaml');
  const document = parseDocument(existsSync(file) ? readFileSync(file, 'utf-8') : 'repos: {}\n');
  if (document.errors.length > 0) {
    throw document.errors[0];
  }
  const existing = document.getIn(['repos', repo]);
  if (existing !== undefined) {
    return stringify({ [repo]: document.toJS().repos[repo] });
  }
  const block = { checks, main: { checks: mainChecks, push: false }, authors: [login()] };
  document.setIn(['repos', repo], block);
  mkdirSync(path.join(directory, 'secrets'), { recursive: true });
  for (const suffix of ['env', 'op-token']) {
    const secret = path.join(directory, 'secrets', `${repo.replace('/', '__')}.${suffix}`);
    try {
      writeFileSync(secret, '', { flag: 'wx', mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
        throw error;
      }
    }
  }
  writeFileSync(file, document.toString());
  return stringify({ [repo]: block });
}
