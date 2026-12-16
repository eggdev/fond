/**
 * The screens of a PR: which changed files a user can see, the `## Screens`
 * section that `bun run pr shots` writes into the PR body, and the gate that
 * `pr merge` applies to it. Pure, so pre-CI review tools read the same
 * paths. See .agents/skills/deliver/references/pull-requests.md#screens.
 */

/** What the gate does with a PR whose screens are missing, from the weakest to the strictest. */
const gateModes = ['off', 'observe', 'enforce'] as const;
type GateMode = (typeof gateModes)[number];

export type ScreensConfig = {
  gate: GateMode;
  /** Globs of the files that a user can see. */
  paths: string[];
  /** Globs that `paths` matches but a user cannot see, such as tests. */
  exclude: string[];
};

/** The template's user-visible paths: the web and native app source, feature screens and the design system. */
export const defaultScreens: ScreensConfig = {
  gate: 'enforce',
  paths: [
    'apps/{web,*-web,native,*-native}/src/**',
    'apps/{web,*-web}/*.{css,html}',
    'apps/{web,*-web}/public/**',
    'features/*/web/**',
    'features/*/native/**',
    'packages/design-system/ui/**',
  ],
  exclude: [
    '**/*.test.ts',
    '**/*.test.tsx',
    '**/*.spec.ts',
    '**/*.spec.tsx',
    '**/*.stories.ts',
    '**/*.stories.tsx',
    '**/__screenshots__/**',
    '**/*.md',
    // Component metadata for agents and checks. No screen imports a `*.meta.ts` file.
    '**/*.meta.ts',
  ],
};

const globs = (value: unknown, key: string, fallback: string[]) => {
  if (value === undefined) {
    return fallback;
  }
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string' && item.trim())) {
    throw new Error(`screens.${key} in clutch.yaml must be a list of globs.`);
  }
  return value as string[];
};

/** `screens` in the text of a clutch.yaml, with the defaults for each key it leaves out. A bad value throws. */
export function screensConfig(yaml: string): ScreensConfig {
  const parsed = (yaml.trim() ? Bun.YAML.parse(yaml) : null) as { screens?: unknown } | null;
  const screens = (parsed?.screens ?? {}) as Record<string, unknown>;
  const gate = screens['gate'] ?? defaultScreens.gate;
  const mode = gateModes.find((each) => each === gate);
  if (!mode) {
    throw new Error(
      `screens.gate in clutch.yaml is ${JSON.stringify(gate)}. Use ${gateModes.join(', ')}.`,
    );
  }
  return {
    gate: mode,
    paths: globs(screens['paths'], 'paths', defaultScreens.paths),
    exclude: globs(screens['exclude'], 'exclude', defaultScreens.exclude),
  };
}

/** The files of `files` that a user can see: a path glob matches each one, and no exclude glob does. */
export function visibleFiles(files: ReadonlyArray<string>, config: ScreensConfig) {
  const paths = config.paths.map((glob) => new Bun.Glob(glob));
  const exclude = config.exclude.map((glob) => new Bun.Glob(glob));
  return files.filter(
    (file) => paths.some((glob) => glob.match(file)) && !exclude.some((glob) => glob.match(file)),
  );
}

const heading = '## Screens';
/** The line that `pr shots` writes under the heading. It names the head that the screens show. */
const markerLine = /^<!-- clutch-screens head=([0-9a-f]{40}) evidence=([0-9a-f]{40}) -->$/u;
/** The line that says a change has no visible effect, with its reason. */
const noneLine = /^Screens: none \((.*\S.*)\)$/u;
/** Only the generated “after” paths can contribute evidence. Ignore committed baselines. */
const image =
  /!\[[^\]]*\]\(https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/raw\/([0-9a-f]{40})\/([0-9a-f]{12})\/([^/\s]+\/[^/)\s]+-(?:mobile|desktop)-(?:light|dark)\.png)\)/gu;

/** A shot of one layout cannot demonstrate how the same state adapts to the other. */
export function missingWidth(files: ReadonlySet<string>): string | undefined {
  for (const file of files) {
    const pair = file.replace(/-(mobile|desktop)-(?=(?:light|dark)\.png$)/u, (_, width) =>
      width === 'mobile' ? '-desktop-' : '-mobile-',
    );
    if (!files.has(pair)) {
      return pair;
    }
  }
  return undefined;
}

/** The index of the next `## ` heading after line `start`, or -1. */
const nextHeading = (lines: ReadonlyArray<string>, start: number) =>
  lines.findIndex((line, index) => index > start && line.startsWith('## '));

/** The lines of the `## Screens` section of `body`, without its heading, or null. */
function sectionOf(body: string) {
  const lines = body.replaceAll('\r\n', '\n').split('\n');
  const start = lines.findIndex((line) => line.trim() === heading);
  if (start === -1) {
    return null;
  }
  const end = nextHeading(lines, start);
  return lines.slice(start + 1, end === -1 ? lines.length : end);
}

/** The `## Screens` section of `body`, its heading first, or undefined. */
export function screensBlock(body: string) {
  const lines = sectionOf(body);
  return lines === null ? undefined : [heading, ...lines].join('\n').trimEnd();
}

export type ScreensState = {
  /** The head that the section's screens show, from its marker line. */
  head?: string;
  /** Distinct evidence images linked to the marker, excluding baselines. */
  images: number;
  missing?: string;
  /** The reason of a `Screens: none (<reason>)` line. */
  none?: string;
};

/** What the `## Screens` section of a PR body holds. */
export function readScreens(body: string): ScreensState {
  const lines = (sectionOf(body) ?? []).map((line) => line.trim());
  const [, head, evidence] = lines.map((line) => markerLine.exec(line)).find(Boolean) ?? [];
  const none = lines.map((line) => noneLine.exec(line)?.[1]).find(Boolean);
  const files = new Set<string>();
  for (const [, revision, prefix, file] of lines.join('\n').matchAll(image)) {
    if (file && revision === evidence && prefix === head?.slice(0, 12)) {
      files.add(file);
    }
  }
  const missing = missingWidth(files);
  return {
    images: files.size,
    ...(missing === undefined ? {} : { missing }),
    ...(head === undefined ? {} : { head }),
    ...(none === undefined ? {} : { none: none.trim() }),
  };
}

/** Whether a body's section answers the gate on its own: screens with a marker, or a none line. */
export const answered = (body: string) => {
  const state = readScreens(body);
  return state.none !== undefined || (state.images > 0 && !state.missing);
};

/** `body` with its `## Screens` section replaced by `section`, which starts with the heading. Appended when missing. */
export function replaceScreens(body: string, section: string) {
  const eol = body.includes('\r\n') ? '\r\n' : '\n';
  const lines = body.replaceAll('\r\n', '\n').split('\n');
  const start = lines.findIndex((line) => line.trim() === heading);
  const block = section.trimEnd().split('\n');
  if (start === -1) {
    return `${lines.join('\n').trimEnd()}\n\n${block.join('\n')}\n`.replaceAll('\n', eol);
  }
  const end = nextHeading(lines, start);
  // A section at the end keeps the body's final line break.
  const after = end === -1 ? [''] : ['', ...lines.slice(end)];
  return [...lines.slice(0, start), ...block, ...after].join(eol);
}

/** The section's marker line, which `readScreens` reads back. */
export const marker = (head: string, evidence: string) =>
  `<!-- clutch-screens head=${head} evidence=${evidence} -->`;

export const sectionHeading = heading;

function evidenceProblem(state: ScreensState, head: string, since: string) {
  if (state.head === undefined) {
    return 'its body has no screens';
  }
  if (state.missing) {
    return `its phone and desktop evidence is missing ${state.missing}`;
  }
  if (state.head === head) {
    return 'its screens have no phone and desktop images from the marked evidence commit';
  }
  return `its screens show ${state.head.slice(0, 7)}, not the head ${head.slice(0, 7)}${since}`;
}

/**
 * What the gate does with PR `number` at `head`, whose changed files include
 * `visible`. A PR with no visible file, a none line, or images of the head
 * passes. Images of an earlier head pass too when `since`, the files that
 * changed from that head to `head`, holds no file a user can see; `shows` then
 * names the head that the screens show. `since` is null when that diff is not
 * known, such as for a head that is no ancestor of `head`. Otherwise `observe`
 * gives a notice and `enforce` refuses.
 */
export function screensDecision(
  gate: GateMode,
  pr: { number: string; head: string; body: string; visible: ReadonlyArray<string> },
  earlier?: { since: ReadonlyArray<string> | null; config: ScreensConfig },
): { refuse?: string; notice?: string; shows?: string } {
  const state = readScreens(pr.body);
  if (gate === 'off' || pr.visible.length === 0 || state.none !== undefined) {
    return {};
  }
  const changedSince = earlier?.since ? visibleFiles(earlier.since, earlier.config) : null;
  if (state.head && state.images > 0 && !state.missing) {
    if (state.head === pr.head) {
      return {};
    }
    if (changedSince?.length === 0) {
      return { shows: state.head };
    }
  }
  const shown = pr.visible.slice(0, 3).join(', ') + (pr.visible.length > 3 ? ', …' : '');
  const since =
    changedSince && changedSince.length > 0
      ? `, and ${changedSince.slice(0, 3).join(', ')}${changedSince.length > 3 ? ', …' : ''} changed since`
      : '';
  const why = evidenceProblem(state, pr.head, since);
  const fix = `Run \`bun run pr shots ${pr.number}\` on its branch, or write \`Screens: none (<reason>)\` in its ${heading} section for a change that a user cannot see.`;
  const problem = `#${pr.number} changes files that a user can see (${shown}), and ${why}.`;
  return gate === 'observe'
    ? {
        notice: `The screens gate would block this merge: ${problem} ${fix} The gate is in observe mode, so the merge goes on.`,
      }
    : { refuse: `${problem} ${fix}` };
}
