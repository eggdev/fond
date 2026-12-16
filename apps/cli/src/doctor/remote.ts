import type { RuleResult } from '@/doctor/rules';
import * as Git from '@/git';
import * as Ruleset from '@/ruleset/ruleset';

/** Runs `gh` with these arguments. Probes only ever pass `api <path>`, which is a GET. */
export type Gh = (args: string[]) => Promise<{ ok: boolean; out: string; err: string }>;

type Response =
  | { status: 200; body: unknown }
  | { status: 403 | 404; reason: string }
  | { status: 0; reason: string };

const pass = (evidence: string): RuleResult => ({ outcome: 'pass', evidence: [evidence] });
const fail: RuleResult = { outcome: 'fail', evidence: [] };
const unknown = (reason: string): RuleResult => ({ outcome: 'unknown', evidence: [reason] });

/** Runs the `gh` on PATH. */
export async function runGh(args: string[]) {
  const proc = Bun.spawn(['gh', ...args], { stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { ok: code === 0, out, err };
}

/** The owner/name of the origin remote, or nothing. */
export async function originRepo(root: string) {
  const url = await Git.git(root, 'remote', 'get-url', 'origin');
  return /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?$/u.exec(url.out)?.[1];
}

/** The ruleset file for the default branch, which sync brings to each project. */
const mainRulesetFile = '.github/rulesets/main.json';

type Rule = { type: string; parameters?: { required_status_checks?: { context: string }[] } };

/** The status checks that the branch rules require. */
function requiredChecks(rules: Rule[]) {
  return rules.flatMap(
    (rule) => rule.parameters?.required_status_checks?.map((check) => check.context) ?? [],
  );
}

/** One GET through `gh api`. A 403 or 404 keeps its code. Any other failure is status 0. */
async function fetchRoute(gh: Gh, route: string): Promise<Response> {
  const result = await gh(['api', route]);
  if (result.ok) {
    return { status: 200, body: JSON.parse(result.out || 'null') };
  }
  const code = /HTTP (403|404)/u.exec(result.err)?.[1];
  return code
    ? { status: Number(code) as 403 | 404, reason: result.err.trim() }
    : { status: 0, reason: result.err.trim() || 'gh failed' };
}

/**
 * Probes for `remote:` rules. Each reads GitHub with `gh api` GET requests,
 * cached for the run. A setting that the token cannot read is unknown, never
 * missing. No probe writes anything.
 */
export function remoteProber(options: { root: string; repo?: string; gh: Gh }) {
  const cache = new Map<string, Promise<Response>>();
  const get = (route: string) => {
    let response = cache.get(route);
    if (!response) {
      response = fetchRoute(options.gh, route);
      cache.set(route, response);
    }
    return response;
  };
  let repoName: Promise<string | undefined> | undefined;
  const repo = () => {
    repoName ??= options.repo ? Promise.resolve(options.repo) : originRepo(options.root);
    return repoName;
  };
  const settings = async () => {
    const name = await repo();
    return name
      ? get(`repos/${name}`)
      : ({ status: 0, reason: 'no GitHub origin remote' } as Response);
  };
  /** The active rules on the default branch, or a reason they are unknown. */
  const branchRules = async (): Promise<Rule[] | string> => {
    const repoResponse = await settings();
    if (repoResponse.status !== 200) {
      return repoResponse.reason;
    }
    const branch = (repoResponse.body as { default_branch: string }).default_branch;
    const rules = await get(`repos/${await repo()}/rules/branches/${branch}`);
    return rules.status === 200 ? (rules.body as Rule[]) : rules.reason;
  };
  /**
   * The older branch protection, which the rules endpoint does not report.
   * GitHub answers 404 for a branch with no protection.
   */
  const classic = async () => {
    const repoResponse = await settings();
    if (repoResponse.status !== 200) {
      return repoResponse.reason;
    }
    const branch = (repoResponse.body as { default_branch: string }).default_branch;
    const response = await get(`repos/${await repo()}/branches/${branch}/protection`);
    if (response.status === 404) {
      return { reviews: false, checks: [] as string[] };
    }
    if (response.status !== 200) {
      return response.reason;
    }
    const body = response.body as {
      required_pull_request_reviews?: object;
      required_status_checks?: { contexts?: string[] };
    };
    return {
      reviews: body.required_pull_request_reviews !== undefined,
      checks: body.required_status_checks?.contexts ?? [],
    };
  };
  /**
   * How GitHub's ruleset compares with the default branch's ruleset file, as
   * `clutch ruleset` compares it. Nothing when the repository has no such
   * file. A reason when this session cannot read the ruleset.
   */
  const mainRuleset = async () => {
    const name = await repo();
    if (!name) {
      return 'no GitHub origin remote';
    }
    try {
      const states = await Ruleset.compareRulesets(options.root, name, options.gh);
      return states.find((item) => item.file === mainRulesetFile);
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };
  const securitySetting = async (key: 'secret_scanning' | 'secret_scanning_push_protection') => {
    const response = await settings();
    if (response.status !== 200) {
      return unknown(response.reason);
    }
    const status = (
      response.body as { security_and_analysis?: globalThis.Record<string, { status: string }> }
    ).security_and_analysis?.[key]?.status;
    if (status === undefined) {
      return unknown(`${key} is not visible to this token`);
    }
    return status === 'enabled' ? pass(`GitHub ${key} enabled`) : fail;
  };

  /** The logins that reviewed or commented on the 10 latest pull requests. */
  const reviewers = async (): Promise<Set<string> | string> => {
    const name = await repo();
    if (!name) {
      return 'no GitHub origin remote';
    }
    const pulls = await get(`repos/${name}/pulls?state=all&per_page=10`);
    if (pulls.status !== 200) {
      return pulls.reason;
    }
    const numbers = (pulls.body as { number: number }[]).map((pull) => pull.number);
    const pages = await Promise.all(
      numbers.flatMap((number) => [
        get(`repos/${name}/pulls/${number}/reviews`),
        get(`repos/${name}/issues/${number}/comments`),
      ]),
    );
    const logins = pages.flatMap((page) =>
      page.status === 200
        ? (page.body as { user?: { login?: string } }[]).map((item) => item.user?.login ?? '')
        : [],
    );
    return new Set(logins.map((login) => login.replace(/\[bot\]$/u, '')));
  };

  const probes: globalThis.Record<string, (argument?: string) => Promise<RuleResult>> = {
    /** `bot_review:a|b`: bot a or b reviewed or commented on one of the 10 latest pull requests. */
    bot_review: async (logins) => {
      const seen = await reviewers();
      if (typeof seen === 'string') {
        return unknown(seen);
      }
      const hit = (logins ?? '').split('|').find((login) => seen.has(login));
      return hit ? pass(`${hit} reviewed a recent pull request`) : fail;
    },
    /**
     * GitHub requires pull requests and the validate check on the default
     * branch. When the ruleset file exists and GitHub has a ruleset with its
     * name, that ruleset must also match the file: each required check, the
     * code owner's review and only the bypass actors that the file names.
     */
    protected_main: async () => {
      const rules = await branchRules();
      if (typeof rules === 'string') {
        return unknown(rules);
      }
      const file = await mainRuleset();
      if (typeof file === 'string') {
        return unknown(file);
      }
      if (file?.state === 'differs') {
        return {
          outcome: 'fail',
          evidence: [
            `GitHub ruleset ${file.name} differs from ${file.file}: ${file.differences.join('; ')}. Run: mise exec -- bun run clutch ruleset --apply`,
          ],
        };
      }
      if (
        rules.some((rule) => rule.type === 'pull_request') &&
        requiredChecks(rules).includes('validate')
      ) {
        return pass(
          file?.state === 'matches'
            ? `GitHub ruleset ${file.name} matches ${file.file}`
            : 'GitHub ruleset: pull requests and the validate check',
        );
      }
      const older = await classic();
      if (typeof older === 'string') {
        return unknown(older);
      }
      return older.reviews && older.checks.includes('validate')
        ? pass('GitHub branch protection: pull requests and the validate check')
        : fail;
    },
    secret_scanning: () => securitySetting('secret_scanning'),
    push_protection: () => securitySetting('secret_scanning_push_protection'),
    merge_queue: async () => {
      const rules = await branchRules();
      if (typeof rules === 'string') {
        return unknown(rules);
      }
      return rules.some((rule) => rule.type === 'merge_queue') ? pass('GitHub merge queue') : fail;
    },
    allow_auto_merge: async () => {
      const response = await settings();
      if (response.status !== 200) {
        return unknown(response.reason);
      }
      const allowed = (response.body as { allow_auto_merge?: boolean }).allow_auto_merge;
      if (allowed === undefined) {
        return unknown('allow_auto_merge is not visible to this token');
      }
      return allowed ? pass('GitHub auto-merge allowed') : fail;
    },
    code_scanning_default_setup: async () => {
      const response = await get(`repos/${await repo()}/code-scanning/default-setup`);
      if (response.status !== 200) {
        return unknown(response.reason);
      }
      return (response.body as { state?: string }).state === 'configured'
        ? pass('GitHub CodeQL default setup')
        : fail;
    },
    /**
     * Code scanning takes results here: the repository is public, or GitHub
     * answers the alerts list. A 403 means a private repository without GitHub
     * Code Security. A 404 means no analysis yet, which still counts.
     */
    code_scanning: async () => {
      const response = await settings();
      if (response.status !== 200) {
        return unknown(response.reason);
      }
      if ((response.body as { private?: boolean }).private === false) {
        return pass('public repository');
      }
      const alerts = await get(`repos/${await repo()}/code-scanning/alerts?per_page=1`);
      if (alerts.status === 403) {
        return { outcome: 'fail', evidence: ['private repository without GitHub Code Security'] };
      }
      return alerts.status === 0
        ? unknown(alerts.reason)
        : pass('private repository with GitHub Code Security');
    },
    required_check: async (name) => {
      const rules = await branchRules();
      if (typeof rules === 'string') {
        return unknown(rules);
      }
      if (requiredChecks(rules).includes(name ?? '')) {
        return pass(`GitHub required check ${name}`);
      }
      const older = await classic();
      if (typeof older === 'string') {
        return unknown(older);
      }
      return older.checks.includes(name ?? '') ? pass(`GitHub required check ${name}`) : fail;
    },
  };

  return (probe: string): Promise<RuleResult> => {
    const [name = '', argument] = probe.split(':');
    const run = probes[name];
    return run ? run(argument) : Promise.resolve(unknown(`no probe named ${name}`));
  };
}
