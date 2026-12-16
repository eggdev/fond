import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Github from '@tools/github/github';
import * as ScreensGate from '@tools/github/screens-gate';
import type { Run } from '@tools/github/stack';
import type { Journey } from '@tools/journeys/journeys';

/**
 * Captures the screens of a PR's head for `bun run pr shots` and `pr open`.
 * It runs the web journeys of the touched features, which write each
 * `shot(name)` to `test-results/visual/`, keeps the phone and desktop shots,
 * and puts them on the evidence ref `refs/clutch/screens/<branch>`, outside
 * the history of any branch. The committed baselines at the merge base are
 * the before shots. See .agents/skills/deliver/references/pull-requests.md#screens.
 */

/** The widths that a PR shows: the phone and the desktop of `webDevices`. */
const shownWidths = ['mobile', 'desktop'] as const;
type Width = (typeof shownWidths)[number];

export type Shot = {
  feature: string;
  name: string;
  width: Width;
  scheme: 'light' | 'dark';
  /** The absolute path of the PNG. */
  file: string;
};

/** Runs `selected` and returns the shots that they wrote, or why it could not. Tests pass a fake. */
export type Camera = (root: string, selected: ReadonlyArray<Journey>) => Promise<Shot[] | string>;

/** The baseline file name of a shot, as `snap` names it. */
const shotFile = (shot: Pick<Shot, 'name' | 'width' | 'scheme'>) =>
  `${shot.name}-${shot.width}-${shot.scheme}.png`;

/** Where a local journey run writes the shots of a feature. */
const shotsFolder = (root: string, feature: string) =>
  path.join(root, 'test-results/visual/features', feature, 'journeys/__screenshots__');

/** The phone and desktop shots that a local run wrote for `features`, in a stable order. */
export function shotsIn(root: string, features: ReadonlyArray<string>): Shot[] {
  const order = (shot: Shot) =>
    `${shot.feature}/${shot.name}/${shownWidths.indexOf(shot.width)}${shot.scheme === 'light' ? 0 : 1}`;
  return features
    .flatMap((feature) => {
      const folder = shotsFolder(root, feature);
      return (existsSync(folder) ? readdirSync(folder) : []).flatMap((file) => {
        const match = /^(.+)-(mobile|tablet|desktop)-(light|dark)\.png$/u.exec(file);
        const width = shownWidths.find((each) => each === match?.[2]);
        return match && width
          ? [
              {
                feature,
                name: match[1] ?? '',
                width,
                scheme: match[3] as Shot['scheme'],
                file: path.join(folder, file),
              },
            ]
          : [];
      });
    })
    .toSorted((a, b) => order(a).localeCompare(order(b)));
}

/** A journey takes a shot when its source calls `shot(` or `snap(`. */
const takesShot = (root: string, journey: Journey) =>
  /\b(?:shot|snap)\(/u.test(readFileSync(path.join(root, journey.file), 'utf-8'));

/** The feature whose folder holds `file`, or undefined for a shared file. */
const featureOf = (file: string) => /^features\/([^/]+)\//u.exec(file)?.[1];

/** A native screen: the web journeys cannot show a change to it. */
const isNative = (file: string) =>
  /^(?:apps\/(?:[^/]+-)?native|features\/[^/]+\/native)\//u.test(file);

/**
 * Why the capture refuses a change that touches only native screens, and how
 * to show them by hand: the native journey on a leased device, its shots in
 * the section, and a none line, which the gate reads, since the shots are not
 * on the evidence ref.
 */
const nativeOnly = (visible: ReadonlyArray<string>) => {
  const shown = visible.slice(0, 3).join(', ') + (visible.length > 3 ? ', …' : '');
  return [
    `The change touches only native screens (${shown}), and \`pr shots\` runs web journeys, which cannot show them. Show them from a device instead:`,
    '1. Lease an iOS or Android device from the device pool, as the verify skill says (.agents/skills/verify/SKILL.md).',
    '2. Run the native journey of each touched screen with `mise exec -- bun run journey --native <ios|android>`. Each `shot` step saves `<name>.png` in `test-results/journeys/native/runs/<time>-<platform>/<journey>/`.',
    `3. Drag those PNGs into the ${ScreensGate.sectionHeading} section of the PR body, and add the line \`Screens: none (native only: <journey> on <device>, shots above)\`.`,
    `A change that a user cannot see writes \`Screens: none (<reason>)\` in the ${ScreensGate.sectionHeading} section instead.`,
  ].join('\n');
};

/**
 * The web journeys of `all` that show `visible`: those of each feature whose
 * folder a visible file is in, or of every feature when a visible file is
 * shared, such as app or design-system source. Only journeys that take a shot.
 */
export function selectJourneys(
  root: string,
  visible: ReadonlyArray<string>,
  all: ReadonlyArray<Journey>,
) {
  const shared = visible.some((file) => featureOf(file) === undefined);
  const touched = new Set(visible.map(featureOf));
  const web = all.filter(
    (journey) => journey.platform === 'web' && (shared || touched.has(journey.feature)),
  );
  return {
    features: [...new Set(web.map((journey) => journey.feature))],
    selected: web.filter((journey) => takesShot(root, journey)),
  };
}

/**
 * The camera of a real run: it clears the shots of the selected features, then
 * runs each journey with `bun run journey <id>`, which starts the dev servers
 * that are down. A local run never compares with the baselines, so it writes
 * every shot.
 */
export const journeyCamera: Camera = async (root, selected) => {
  const features = [...new Set(selected.map((journey) => journey.feature))];
  for (const feature of features) {
    await rm(path.join(root, 'test-results/visual/features', feature), {
      recursive: true,
      force: true,
    });
  }
  for (const journey of selected) {
    const child = Bun.spawn([process.execPath, 'tools/journeys/run.ts', journey.id], {
      cwd: root,
      env: { ...process.env, VISUAL_COMPARE: '', GITHUB_ACTIONS: '' },
      stdout: 'inherit',
      stderr: 'inherit',
    });
    if ((await child.exited) !== 0) {
      return `The journey ${journey.id} failed. Fix it, then capture the screens again.`;
    }
  }
  return shotsIn(root, features);
};

/** A path of the evidence tree: `<head, 12 characters>/<feature>/<file>`. */
const evidencePath = (head: string, shot: Shot) =>
  `${head.slice(0, 12)}/${shot.feature}/${shotFile(shot)}`;

/** The first 8 bytes of every PNG file. */
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** The last 12 bytes of every PNG file: the empty IEND chunk and its checksum. */
const pngEnd = Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);

/** Posts `body` as JSON to a Git data endpoint of this repository, and returns the new object's SHA. */
async function post(run: Run, dir: string, endpoint: string, body: object) {
  const file = path.join(dir, `${endpoint}-${crypto.randomUUID()}.json`);
  await writeFile(file, JSON.stringify(body));
  return Github.must(run, [
    'gh',
    'api',
    '--method',
    'POST',
    `repos/{owner}/{repo}/git/${endpoint}`,
    '--input',
    file,
    '--jq',
    '.sha',
  ]);
}

/**
 * Puts the shots of `head` on `refs/clutch/screens/<branch>`, through GitHub's
 * Git data API, so no local push runs the push checks on images. Each commit
 * holds only this head's shots, and its parent is the ref's last commit, so
 * the screens of earlier heads stay readable. Returns the new commit.
 */
export async function pushEvidence(
  run: Run,
  evidence: { branch: string; head: string; shots: ReadonlyArray<Shot> },
) {
  const ref = `clutch/screens/${evidence.branch}`;
  const tip = await run([
    'gh',
    'api',
    `repos/{owner}/{repo}/git/ref/${ref}`,
    '--jq',
    '.object.sha',
  ]);
  const parent = tip.ok && /^[0-9a-f]{40}$/u.test(tip.out.trim()) ? tip.out.trim() : undefined;
  const dir = await mkdtemp(path.join(tmpdir(), 'clutch-shots-'));
  try {
    const tree = [];
    for (const shot of evidence.shots) {
      const bytes = Buffer.from(await Bun.file(shot.file).arrayBuffer());
      // The ref skips the push checks, so it takes nothing but a whole PNG image:
      // its signature first and its end chunk last.
      if (
        !bytes.subarray(0, pngSignature.length).equals(pngSignature) ||
        !bytes.subarray(-pngEnd.length).equals(pngEnd)
      ) {
        throw new Error(`${shot.file} is not a PNG image, so it does not go on the evidence ref.`);
      }
      const content = bytes.toString('base64');
      const sha = await post(run, dir, 'blobs', { content, encoding: 'base64' });
      tree.push({ path: evidencePath(evidence.head, shot), mode: '100644', type: 'blob', sha });
    }
    const commit = await post(run, dir, 'commits', {
      message: `screens of ${evidence.branch} at ${evidence.head.slice(0, 12)}`,
      tree: await post(run, dir, 'trees', { tree }),
      parents: parent ? [parent] : [],
    });
    await Github.must(
      run,
      parent
        ? [
            'gh',
            'api',
            '--method',
            'PATCH',
            `repos/{owner}/{repo}/git/refs/${ref}`,
            '-f',
            `sha=${commit}`,
            '-F',
            'force=false',
            '--silent',
          ]
        : [
            'gh',
            'api',
            '--method',
            'POST',
            'repos/{owner}/{repo}/git/refs',
            '-f',
            `ref=refs/${ref}`,
            '-f',
            `sha=${commit}`,
            '--silent',
          ],
    );
    return commit;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const label = { mobile: 'Phone', desktop: 'Desktop' } as const;

/**
 * The `## Screens` section: for each screen, its phone and desktop shots in
 * each appearance mode of the product, before and after. `before` names the shots whose baseline
 * exists at the merge base.
 */
export function renderSection(section: {
  repo: string;
  head: string;
  evidence: string;
  mergeBase: string;
  shots: ReadonlyArray<Shot>;
  before: ReadonlySet<Shot>;
  /** The viewport width of each shown width, in CSS pixels. */
  pixels: Record<Width, number>;
}) {
  const { repo, head, evidence, mergeBase, shots, before, pixels } = section;
  const raw = (sha: string, file: string) => `https://github.com/${repo}/raw/${sha}/${file}`;
  const screens = [...new Set(shots.map((shot) => `${shot.feature}: ${shot.name}`))];
  const features = [...new Set(shots.map((shot) => shot.feature))].join(', ');
  const lines = [
    ScreensGate.sectionHeading,
    '',
    ScreensGate.marker(head, evidence),
    `\`bun run pr shots\` captured the journeys of ${features} at ${head.slice(0, 7)}. Before is the committed baseline at the merge base ${mergeBase.slice(0, 7)}. Phone is ${pixels.mobile} px wide, and desktop ${pixels.desktop} px.`,
  ];
  for (const screen of screens) {
    lines.push('', `#### ${screen}`, '', '| | Before | After |', '| --- | --- | --- |');
    for (const shot of shots.filter((each) => `${each.feature}: ${each.name}` === screen)) {
      const alt = `${shot.name} ${label[shot.width].toLowerCase()} ${shot.scheme}`;
      const baseline = `features/${shot.feature}/journeys/__screenshots__/${shotFile(shot)}`;
      const was = before.has(shot) ? `![${alt} before](${raw(mergeBase, baseline)})` : 'New screen';
      const now = `![${alt} after](${raw(evidence, evidencePath(head, shot))})`;
      lines.push(`| ${label[shot.width]}, ${shot.scheme} | ${was} | ${now} |`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export type Captured = { section: string } | { skipped: string } | { failed: string };

/**
 * Captures the screens of HEAD against `origin/<base>`: skipped when no
 * changed file is user-visible, failed when no journey shows them or a
 * journey fails, else the section to write into the PR body.
 */
export async function captureScreens(
  run: Run,
  root: string,
  options: { base: string; branch: string; camera: Camera },
): Promise<Captured> {
  const head = await Github.must(run, ['git', 'rev-parse', 'HEAD']);
  const yaml = await run(['git', 'show', 'HEAD:clutch.yaml']);
  const config = ScreensGate.screensConfig(yaml.ok ? yaml.out : '');
  const diff = await Github.must(run, [
    'git',
    'diff',
    '--name-only',
    `origin/${options.base}...HEAD`,
  ]);
  const visible = ScreensGate.visibleFiles(diff.split('\n').filter(Boolean), config);
  if (config.gate === 'off') {
    return { skipped: 'screens.gate in clutch.yaml is off, so the PR needs no screens.' };
  }
  if (visible.length === 0) {
    return { skipped: 'No changed file is user-visible, so the PR needs no screens.' };
  }
  const web = visible.filter((file) => !isNative(file));
  if (web.length === 0) {
    return {
      failed: nativeOnly(visible),
    };
  }
  // Loaded only for a visible change, so a project's PR tools run without the journey kit.
  const { journeys, webDevices } = await import('@tools/journeys/journeys');
  const { features, selected } = selectJourneys(root, web, journeys(root));
  if (selected.length === 0) {
    const which = features.length > 0 ? `of ${features.join(', ')} ` : '';
    return {
      failed: `No web journey ${which}takes a shot. Add \`shot('<screen>')\` to the journey at each screen that the change touches, or write \`Screens: none (<reason>)\` in the ${ScreensGate.sectionHeading} section.`,
    };
  }
  const shots = await options.camera(root, selected);
  if (typeof shots === 'string') {
    return { failed: shots };
  }
  if (shots.length === 0) {
    return {
      failed: `The journeys ${selected.map((journey) => journey.id).join(', ')} wrote no phone or desktop shot.`,
    };
  }
  const missing = ScreensGate.missingWidth(
    new Set(shots.map((shot) => `${shot.feature}/${shotFile(shot)}`)),
  );
  if (missing) {
    return {
      failed: `Missing ${missing}. Capture the same screen on phone and desktop before publishing.`,
    };
  }
  const mergeBase = await Github.must(run, ['git', 'merge-base', `origin/${options.base}`, 'HEAD']);
  const before = new Set<Shot>();
  for (const shot of shots) {
    const baseline = `features/${shot.feature}/journeys/__screenshots__/${shotFile(shot)}`;
    const committed = await run(['git', 'cat-file', '-e', `${mergeBase}:${baseline}`]);
    if (committed.ok) {
      before.add(shot);
    }
  }
  const evidence = await pushEvidence(run, { branch: options.branch, head, shots });
  const repo = await Github.must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '--jq',
    '.nameWithOwner',
  ]);
  const pixels = (width: Width) =>
    webDevices.find((device) => device.width === width)?.viewport.width ?? 0;
  return {
    section: renderSection({
      repo,
      head,
      evidence,
      mergeBase,
      shots,
      before,
      pixels: { mobile: pixels('mobile'), desktop: pixels('desktop') },
    }),
  };
}
