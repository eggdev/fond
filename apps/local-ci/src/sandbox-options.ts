import path from 'node:path';

import type { CacheMode } from '@/config';
import * as Config from '@/config';
import type { Target } from '@/plan';

export const runnerHome = '/home/runner';

/** Sticky cache slots persisted per repository on the host NVMe drive. */
export const stickyCaches = [
  { key: 'bun', containerPath: `${runnerHome}/.bun/install/cache`, env: 'BUN_INSTALL_CACHE_DIR' },
  { key: 'mise', containerPath: `${runnerHome}/.local/share/mise`, env: 'MISE_DATA_DIR' },
  {
    key: 'playwright',
    containerPath: `${runnerHome}/.cache/ms-playwright`,
    env: 'PLAYWRIGHT_BROWSERS_PATH',
  },
  { key: 'nx', containerPath: `${runnerHome}/.cache/nx`, env: 'NX_CACHE_DIRECTORY' },
  { key: 'dafny', containerPath: `${runnerHome}/.cache/dafny`, env: 'DAFNY_TOOLCHAIN_DIR' },
  { key: 'proofs', containerPath: `${runnerHome}/.cache/proofs`, env: 'CLUTCH_PROOF_CACHE_DIR' },
] as const;

/** Host directory for one repository's sticky caches. */
export function stickyRoot(repo: string, cacheBase = Config.paths.cache): string {
  return path.join(cacheBase, 'sticky', repo.replace('/', '__'));
}

/**
 * Computes Docker `--mount` arguments, container env vars and setup script for
 * a job sandbox. Non-Docker jobs run directly in the ephemeral container via
 * `act --platform <label>=-self-hosted`, skipping DinD and `docker save|load`.
 */
export function sandboxOptions(options: {
  readonly repo: string;
  readonly event: Target['event'];
  readonly needsDocker: boolean;
  readonly cacheMode: CacheMode;
  readonly cacheBase?: string;
  readonly nxCache?: { url: string; token: string };
}) {
  const { repo, event, needsDocker, cacheMode, cacheBase = Config.paths.cache } = options;
  const hostRoot = stickyRoot(repo, cacheBase);
  const mounts: string[] = [];
  const envs: string[] = [];
  const hostDirs: string[] = [];
  const setupLines = [
    `mkdir -p ${runnerHome}/lci ${runnerHome}/work ${runnerHome}/.cache/act && mkfifo -m 600 ${runnerHome}/lci/secrets && chown -R runner:runner ${runnerHome}/lci ${runnerHome}/work ${runnerHome}/.cache/act`,
  ];

  if (needsDocker) {
    mounts.push('--privileged', '--mount', 'type=volume,dst=/var/lib/docker');
    setupLines.push(
      'dockerd >/var/log/dockerd.log 2>&1 &',
      'for i in $(seq 60); do docker info >/dev/null 2>&1 && exit 0; sleep 1; done; exit 1',
    );
  }

  if (cacheMode !== 'off') {
    const readOnly = cacheMode === 'read-only-pr' && event === 'pull_request';
    const slots = options.nxCache ? stickyCaches.filter((slot) => slot.key !== 'nx') : stickyCaches;
    for (const slot of slots) {
      const hostDir = path.join(hostRoot, slot.key);
      hostDirs.push(hostDir);
      if (readOnly) {
        const roPath = `${runnerHome}/.sticky-ro/${slot.key}`;
        mounts.push('--mount', `type=bind,src=${hostDir},dst=${roPath},readonly`);
        setupLines.push(
          `mkdir -p ${slot.containerPath} && cp -a ${roPath}/. ${slot.containerPath}/ 2>/dev/null || true`,
          `chown -R runner:runner ${slot.containerPath}`,
        );
      } else {
        mounts.push('--mount', `type=bind,src=${hostDir},dst=${slot.containerPath}`);
        setupLines.push(
          `test "$(stat -c %u ${slot.containerPath})" = "$(id -u runner)" || chown -R runner:runner ${slot.containerPath}`,
        );
      }
      envs.push('--env', `${slot.env}=${slot.containerPath}`);
    }
  }
  if (options.nxCache) {
    envs.push(
      '--env',
      `NX_SELF_HOSTED_REMOTE_CACHE_SERVER=${options.nxCache.url}`,
      '--env',
      `NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN=${options.nxCache.token}`,
    );
  }

  return {
    mounts,
    envs,
    hostDirs,
    setupScript: setupLines.join('\n'),
    platformTarget: (image: string) => (needsDocker ? image : '-self-hosted'),
    /**
     * act's `--bind` mounts the checkout into a job container. A self-hosted job
     * has no container, and with `--bind` act skips the copy of the checkout into
     * its host workspace, so every step ran in an empty folder.
     */
    actFlags: needsDocker ? ['--bind'] : [],
  };
}
