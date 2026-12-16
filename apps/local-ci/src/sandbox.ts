import { createWriteStream, existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { CacheMode, Limits } from '@/config';
import * as Config from '@/config';
import type { Action, Outcome, Plan, Target } from '@/plan';
import * as ModPlan from '@/plan';
import * as SandboxOptions from '@/sandbox-options';

export type JobRequest = {
  repo: string;
  target: Target;
  job: string;
  limits: Limits;
  cpuset: string;
  overrides: globalThis.Record<string, string>;
  image: string;
  cacheMode?: CacheMode;
  dockerNetwork?: string;
  nxCache?: { url: string; token: string };
  /** The value of `github.token` inside the job. */
  token: string;
  secrets: globalThis.Record<string, string>;
  environment?: string;
  vars: globalThis.Record<string, string>;
  logFile: string;
  signal: AbortSignal;
  onStart: () => Promise<unknown>;
};

const label = 'local-ci=1';
const home = SandboxOptions.runnerHome;
let counter = 0;

type Ready = { plan: Plan; secrets: globalThis.Record<string, string> };

/** Runs one command with no shell. The arguments can hold untrusted text. */
async function sh(cmd: string[], stdin?: string, env?: globalThis.Record<string, string>) {
  const run = Bun.spawn(cmd, {
    stdin: stdin === undefined ? 'ignore' : new Blob([stdin]),
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...env },
  });
  const [out, error, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ]);
  if (code !== 0) {
    throw new Error(`${cmd.slice(0, 3).join(' ')} failed (exit ${code}): ${error.slice(-400)}`);
  }
  return out;
}

function docker(...args: string[]) {
  return sh(['docker', ...args]);
}

/** For cleanup and best-effort steps: a failure gives null. */
async function quiet<T>(work: Promise<T>) {
  try {
    return await work;
  } catch {
    return null;
  }
}

/** Removes each container and volume that a run left, such as after a kill of the service. */
export async function sweep() {
  const all = `docker ps -aq --filter label=${label} | xargs -r docker rm -f -v`;
  await sh(['sh', '-c', all]);
  await rm(path.join(Config.paths.cache, 'runs'), { recursive: true, force: true });
}

/** Removes the logs and kept artifacts of each commit that is older than `days`. */
export async function prune(days: number) {
  const logs = path.join(Config.paths.state, 'logs');
  await mkdir(logs, { recursive: true });
  const old = `-mindepth 2 -maxdepth 2 -mtime +${days} -exec rm -rf {} +`.split(' ');
  await sh(['find', logs, ...old]);
}

/**
 * Updates the service's own bare copy of a repository. The token stays out of
 * argv and of the git config. No job and no developer checkout touches this copy.
 */
export async function fetchMirror(repo: string, token: string) {
  const mirror = path.join(Config.paths.cache, 'mirrors', `${repo}.git`);
  await sh(['git', 'init', '--quiet', '--bare', mirror]);
  const basic = Buffer.from(`x-access-token:${token}`).toString('base64');
  const refs = ['+refs/heads/*:refs/heads/*', '+refs/pull/*/head:refs/pull/*/head'];
  const fetch = ['fetch', '--quiet', '--prune', '--tags', `https://github.com/${repo}.git`];
  await sh(['git', '-C', mirror, ...fetch, ...refs], undefined, {
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0: `Authorization: Basic ${basic}`,
  });
}

/**
 * Clones the exact commit from the mirror into `source`, the job's checkout. A
 * clone of the mirror packs every ref, which leaves `.git/refs` empty, and
 * act copies a self-hosted job's checkout without its empty folders. Git then
 * reads the copy as no repository, and each git step of the job saw none. So
 * the checkout keeps one loose ref, `refs/local-ci/checkout`.
 */
export async function checkout(mirror: string, source: string, repo: string, sha: string) {
  await sh(['git', 'clone', '--quiet', '--no-checkout', mirror, source]);
  await sh(['git', '-C', source, 'remote', 'set-url', 'origin', `https://github.com/${repo}.git`]);
  await sh(['git', '-C', source, 'checkout', '--quiet', '--detach', sha]);
  await sh(['git', '-C', source, 'update-ref', 'refs/local-ci/checkout', sha]);
}

/** A branch can advance between polling and fetching the mirror. */
export async function ensureCommit(mirror: string, sha: string, refresh: () => Promise<void>) {
  const exists = await quiet(sh(['git', '-C', mirror, 'cat-file', '-e', `${sha}^{commit}`]));
  if (exists === null) {
    await refresh();
    await sh(['git', '-C', mirror, 'cat-file', '-e', `${sha}^{commit}`]);
  }
}

const fetching = new Map<string, Promise<string | null>>();
const shallow =
  'rm -rf "$0" && git init -q "$0" && cd "$0" && git remote add origin "$1" && git fetch -q --depth=1 origin "$2" && git checkout -q --detach FETCH_HEAD && mv "$0" "$3"';

/**
 * A shallow copy of one pinned action, fetched once by the service. Each job gets
 * its own copy, so no job can change what another job runs.
 */
function fetchAction({ name, repo, ref }: Action, other?: string) {
  const dir = path.join(Config.paths.cache, 'actions', other ? `${name}+${other}` : name);
  async function clone() {
    const args = [`${dir}.${process.pid}.tmp`, `https://github.com/${repo}`, other ?? ref, dir];
    const made = existsSync(dir) || (await quiet(sh(['sh', '-c', shallow, ...args]))) !== null;
    return made ? dir : (fetching.delete(dir), null);
  }
  const pending = fetching.get(dir) ?? clone();
  fetching.set(dir, pending);
  return pending;
}

/** The workflow files of a checkout. A symbolic link is skipped, so no file outside it is read. */
function workflowsOf(source: string) {
  const dir = path.join(source, '.github/workflows');
  const files: globalThis.Record<string, string> = {};
  const parts = [path.dirname(dir), dir].map((part) => lstatSync(part, { throwIfNoEntry: false }));
  const real = parts.every((part) => part?.isDirectory());
  for (const name of real ? readdirSync(dir) : []) {
    if (/\.ya?ml$/u.test(name) && lstatSync(path.join(dir, name)).isFile()) {
      files[name] = readFileSync(path.join(dir, name), 'utf-8');
    }
  }
  return files;
}

/** A repository's 1Password Environment, read with its own token. The token reaches no job. */
async function environment(repo: string, name?: string) {
  try {
    const file = path.join(Config.paths.config, 'secrets', `${repo.replace('/', '__')}.op-token`);
    const list = ['environment', 'secret', 'list', name ?? '', '--reveal', '--format=dotenv'];
    const token = { OP_SERVICE_ACCOUNT_TOKEN: name ? Config.readPrivate(file).trim() : '' };
    return name ? ModPlan.parseEnv(await sh(['op', ...list], undefined, token)) : {};
  } catch (error) {
    console.log(`1Password gave no Environment ${name}: ${String(error).slice(0, 300)}`);
    return {};
  }
}

/** The checkout of the exact commit, the job's plan and its secrets. A text when the job cannot start. */
async function prepare(request: JobRequest, run: string, source: string) {
  const { repo, target, job } = request;
  await mkdir(path.join(run, 'lci'), { recursive: true });
  const mirror = path.join(Config.paths.cache, 'mirrors', `${repo}.git`);
  await ensureCommit(mirror, target.sha, () => fetchMirror(repo, request.token));
  await checkout(mirror, source, repo, target.sha);
  // act reads its own options from this file, so a pull request must not supply it.
  await rm(path.join(source, '.actrc'), { force: true });
  const plan = ModPlan.planJob(workflowsOf(source), job, target.event);
  if (!plan) {
    return `No ${target.event} job named ${job} at this commit`;
  }
  // The Environment comes first. The secrets file gives what the Environment lacks.
  const have = { ...request.secrets, ...(await environment(repo, request.environment)) };
  const missing = plan.secrets.filter((name) => have[name] === undefined);
  if (missing.length > 0) {
    return `Missing secret: ${missing.join(', ')}`.slice(0, 140);
  }
  await writeFile(path.join(run, 'lci/event.json'), JSON.stringify(target.payload));
  await writeFile(path.join(run, 'lci/vars'), ModPlan.dotenv(request.vars));
  return {
    plan,
    secrets: Object.fromEntries(plan.secrets.map((name) => [name, have[name] ?? ''])),
  };
}

/** Starts the container, runs `act` in it and writes the output to the log, with no secret value. */
async function runAct(request: JobRequest, id: string, run: string, ready: Ready) {
  const { plan, secrets } = ready;
  const { target, job, limits, image } = request;
  const name = `local-ci-${id}`;
  const started = Date.now();
  await request.onStart();
  const work = `${home}/work/${path.basename(request.repo)}`;
  const size = `--cpuset-cpus ${request.cpuset} --memory ${limits.memory} --memory-swap ${limits.memory}`;
  const sandbox = SandboxOptions.sandboxOptions({
    repo: request.repo,
    event: target.event,
    needsDocker: plan.needsDocker,
    cacheMode: request.cacheMode ?? 'read-write',
    ...(request.nxCache ? { nxCache: request.nxCache } : {}),
  });
  await Promise.all(sandbox.hostDirs.map((dir) => mkdir(dir, { recursive: true })));
  const net = request.dockerNetwork ? ['--network', request.dockerNetwork] : [];
  const create = [
    ...`run --detach --name ${name} --label ${label} ${size} --pids-limit 16384`.split(' '),
    ...net,
    ...sandbox.mounts,
  ];
  await docker(...create, image);
  await docker('exec', name, 'mkdir', '-p', `${home}/.cache/act`);
  await docker('cp', '--quiet', `${run}/.`, `${name}:${home}`);
  const local: string[] = [];
  for (const action of plan.actions) {
    const other = request.overrides[action.repo];
    const dir = await fetchAction(action, other);
    await (dir ? docker('cp', '--quiet', dir, `${name}:${home}/.cache/act/`) : null);
    if (dir && other) {
      local.push(
        '--local-repository',
        `${action.repo}@${action.ref}=${home}/.cache/act/${path.basename(dir)}`,
      );
    }
  }
  await docker('exec', '--user', '0', name, 'sh', '-c', sandbox.setupScript);
  if (plan.needsDocker) {
    await sh(['sh', '-c', 'docker save "$0" | docker exec -i "$1" docker load', image, name]);
  }
  // act reads the secrets from a FIFO, so no file in the container holds them.
  const fill = ['docker', 'exec', '-i', name, 'sh', '-c', `cat > ${home}/lci/secrets`];
  const feed = quiet(sh(fill, ModPlan.dotenv({ GITHUB_TOKEN: request.token, ...secrets })));
  const minutes = Math.min(plan.timeout ?? limits.timeout_minutes, limits.timeout_minutes);
  let stopped: 'timeout' | 'cancelled' | undefined;
  function stop(why: 'timeout' | 'cancelled') {
    stopped ??= why;
    void quiet(docker('rm', '-f', '-v', name));
  }
  const timer = setTimeout(() => stop('timeout'), minutes * 60_000);
  request.signal.addEventListener('abort', () => stop('cancelled'));
  if (request.signal.aborted) {
    stop('cancelled');
  }
  const platform = sandbox.platformTarget(image);
  const args = [
    ['--workflows', `.github/workflows/${plan.file}`, '--job', job, '--actor', target.actor],
    ['--eventpath', `${home}/lci/event.json`, '--secret-file', `${home}/lci/secrets`],
    ['--var-file', `${home}/lci/vars`, '--artifact-server-path', `${home}/artifacts`],
    ['--action-offline-mode', '--pull=false', ...sandbox.actFlags],
    ['--env', `GITHUB_RUN_ID=${id}`, '--env', 'GITHUB_RUN_ATTEMPT=1'],
    sandbox.envs,
    plan.labels.flatMap((runsOn) => ['--platform', `${runsOn}=${platform}`]),
    local,
  ].flat();
  const merged = ['sh', '-c', 'exec "$@" 2>&1', 'sh', 'act', target.event, ...args];
  const act = Bun.spawn(['docker', 'exec', '--workdir', work, name, ...merged], {
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'ignore',
  });
  await mkdir(path.dirname(request.logFile), { recursive: true });
  const log = createWriteStream(request.logFile);
  const hidden = [request.token, request.nxCache?.token ?? '', ...Object.values(secrets)]
    .filter(Boolean)
    .join('\n')
    .split('\n');
  let succeeded = false;
  let rest = '';
  for await (const chunk of act.stdout.pipeThrough(new TextDecoderStream())) {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop() ?? '';
    for (const line of lines) {
      succeeded ||= line.includes('Job succeeded');
      log.write(`${ModPlan.redact(line, hidden)}\n`);
    }
  }
  log.end(`${ModPlan.redact(rest, hidden)}\n`);
  const exit = await act.exited;
  clearTimeout(timer);
  await Promise.race([feed, Bun.sleep(5000)]);
  if (!stopped) {
    await quiet(
      docker(
        'cp',
        '--quiet',
        `${name}:${home}/artifacts`,
        `${request.logFile.replace(/\.log$/u, '')}-artifacts`,
      ),
    );
  }
  return ModPlan.outcomeOf({
    exit,
    succeeded,
    seconds: (Date.now() - started) / 1000,
    ...(stopped ? { stopped } : {}),
    minutes,
  });
}

export async function runJob(request: JobRequest): Promise<Outcome> {
  const id = `${Math.floor(Date.now() / 1000)}${String((counter += 1) % 1000).padStart(3, '0')}`;
  const run = path.join(Config.paths.cache, 'runs', id);
  if (request.signal.aborted) {
    return ModPlan.outcomeOf({
      exit: 1,
      succeeded: false,
      seconds: 0,
      stopped: 'cancelled',
      minutes: 0,
    });
  }
  try {
    const ready = await prepare(request, run, path.join(run, 'work', path.basename(request.repo)));
    return typeof ready === 'string'
      ? { state: 'error', description: ready, terminal: true }
      : await runAct(request, id, run, ready);
  } finally {
    await quiet(docker('rm', '-f', '-v', `local-ci-${id}`));
    await rm(run, { recursive: true, force: true });
  }
}
