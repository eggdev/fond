import * as Git from '@/git';
import * as InstallTemplate from '@/install-template';

export type Stage = 'survey' | 'interview' | 'migrate' | 'done';
export type Step = { step: 'install' } | { step: Stage };

/**
 * Decides what a run of the CLI does next. Without the install branch, it
 * installs. With it, the run switches the checkout to the branch, and the
 * `stage` in the manifest names the next stage. The migration deletes the
 * manifest when it ends, so no manifest means done.
 */
export async function nextStep(root: string): Promise<Step> {
  const exists = await Git.git(
    root,
    'rev-parse',
    '--verify',
    '--quiet',
    `refs/heads/${InstallTemplate.branch}`,
  );
  if (!exists.ok) {
    return { step: 'install' };
  }
  if ((await Git.gitOrThrow(root, 'branch', '--show-current')) !== InstallTemplate.branch) {
    await Git.gitOrThrow(root, 'switch', '--quiet', InstallTemplate.branch);
  }
  const manifest = await Git.git(
    root,
    'show',
    `${InstallTemplate.branch}:${InstallTemplate.manifestPath}`,
  );
  if (!manifest.ok) {
    return { step: 'done' };
  }
  return { step: JSON.parse(manifest.out).stage };
}
