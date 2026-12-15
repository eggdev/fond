import type { Proposal } from '@tools/check-proposals';

/**
 * The direction of a PR. A change to a file that a user can see names, in its
 * `## Intent` section, the adopted design proposal that it builds, or a
 * `routine: <reason>` line. `pr merge` holds it otherwise, so the direction
 * comes before the code. Pure, so `pr status` and its tests read the same
 * decision. See .agents/skills/deliver/references/pull-requests.md#direction.
 */

/** What the gate does with a PR that names no direction, from the weakest to the strictest. */
const gateModes = ['off', 'observe', 'enforce'] as const;
type GateMode = (typeof gateModes)[number];

export type ProposalsConfig = { gate: GateMode };

export const defaultProposals: ProposalsConfig = { gate: 'enforce' };

/** `proposals` in the text of a clutch.yaml, with the default gate when it leaves the key out. A bad value throws. */
export function proposalsConfig(yaml: string): ProposalsConfig {
  const parsed = (yaml.trim() ? Bun.YAML.parse(yaml) : null) as { proposals?: unknown } | null;
  const proposals = (parsed?.proposals ?? {}) as Record<string, unknown>;
  const gate = proposals['gate'] ?? defaultProposals.gate;
  const mode = gateModes.find((each) => each === gate);
  if (!mode) {
    throw new Error(
      `proposals.gate in clutch.yaml is ${JSON.stringify(gate)}. Use ${gateModes.join(', ')}.`,
    );
  }
  return { gate: mode };
}

/** A proposal record that a PR names: `docs/design/proposals/<slug>.md`. */
const recordPath = /docs\/design\/proposals\/[\w.-]+\.md/u;
/** The direction that a PR builds: `adopted <letter>` after the record, on the same line. */
const adoptedLetter = /\badopted\s+([a-z])\b/iu;
/** A routine line with its reason, such as `routine: copy fix inside the adopted settings spec`. */
const routineLine = /^(?:[-*]\s+)?routine:\s*(\S.*)$/iu;

/** The lines of the `## Intent` section of `body`, without its heading or HTML comments. */
function intentOf(body: string) {
  const lines = body
    .replaceAll('\r\n', '\n')
    .replaceAll(/<!--[\s\S]*?-->/gu, '')
    .split('\n');
  const start = lines.findIndex((line) => line.trim() === '## Intent');
  if (start === -1) {
    return [];
  }
  const end = lines.findIndex((line, index) => index > start && line.startsWith('## '));
  return lines.slice(start + 1, end === -1 ? lines.length : end).map((line) => line.trim());
}

export type Direction = {
  /** The record that the PR names, and the adopted direction it builds, in lower case. */
  proposal?: { file: string; letter?: string };
  /** The reason of a `routine:` line. */
  routine?: string;
};

/** What the `## Intent` section of a PR body names as its direction. A placeholder such as `<reason>` names none. */
export function readDirection(body: string): Direction {
  const lines = intentOf(body);
  // A line that names a record and an adopted letter comes before one that names only the record.
  const named = lines.flatMap((line) => {
    const found = recordPath.exec(line);
    if (!found) {
      return [];
    }
    const letter = adoptedLetter.exec(line.slice(found.index))?.[1]?.toLowerCase();
    return [{ file: found[0], ...(letter ? { letter } : {}) }];
  });
  const proposal = named.find((each) => each.letter) ?? named[0];
  const routine = lines
    .map((line) => routineLine.exec(line)?.[1]?.trim())
    .find((reason) => reason !== undefined && !/^<[^>]*>$/u.test(reason));
  return {
    ...(proposal === undefined ? {} : { proposal }),
    ...(routine === undefined ? {} : { routine }),
  };
}

const fix =
  'Name the adopted proposal it builds, such as `Design: docs/design/proposals/<slug>.md (adopted B)`, or write `routine: <reason>` for a routine change, such as a copy fix inside an adopted spec. See .agents/skills/design-proposal/SKILL.md.';

/** A record, parsed, or the reason it does not parse, or undefined when it is missing. */
type Found = Proposal | string | undefined;

/** The adopted direction of a record, or why it has none: missing, unparsed, or not adopted. */
function adoptedOf(file: string, record: Found, where: string) {
  if (record === undefined) {
    return { problem: `it names ${file}, which does not exist ${where}. ${fix}` };
  }
  if (typeof record === 'string') {
    return { problem: `it names ${file}, and the record does not parse ${where}: ${record}` };
  }
  if (record.status !== 'adopted' && record.status !== 'current') {
    return {
      problem: `it builds ${file}, whose status is ${record.status ?? 'missing'} ${where}. Build only a direction that the owner adopted: record the owner's choice in its own proposal PR first, as the design-proposal skill says.`,
    };
  }
  return { letter: record.adopted?.toLowerCase() };
}

/**
 * Why a build of direction `letter` is not backed: the record must name it
 * as adopted on the base already, so a PR never adopts the direction that it
 * builds. A PR that changes the record keeps that direction adopted at its
 * head, such as the last build, which marks it current.
 */
function buildProblem(file: string, letter: string, records: { base: Found; head: Found }) {
  const base = adoptedOf(file, records.base, 'on the base branch');
  if (base.problem) {
    return base.problem;
  }
  if (base.letter !== letter) {
    return `it builds direction ${letter.toUpperCase()} of ${file}, and the owner adopted ${base.letter?.toUpperCase() ?? 'none'}. Build the adopted direction, or take the change back to the owner as a new direction.`;
  }
  const head = adoptedOf(file, records.head, 'at the head');
  return (
    head.problem ??
    (head.letter === letter
      ? null
      : `it builds direction ${letter.toUpperCase()} of ${file}, and changes the adopted direction in the same PR. Change the adoption in its own proposal PR.`)
  );
}

/**
 * Why a proposal PR is not one: it opens, iterates or adopts the record that
 * it names, so it changes that record, which stays proposed or becomes
 * adopted, and every visible file it changes sits in the folder of the
 * record's prototype.
 */
function proposalProblem(
  file: string,
  pr: { visible: ReadonlyArray<string>; head?: Proposal | string; changesRecord?: boolean },
) {
  if (!pr.changesRecord) {
    return `it names ${file} with no adopted direction. A build names the letter that the owner chose, such as \`Design: ${file} (adopted B)\`. A proposal PR changes its record.`;
  }
  const { head } = pr;
  if (head === undefined || typeof head === 'string') {
    return `it names ${file}, which ${head === undefined ? 'it deletes' : `does not parse at the head: ${head}`}. ${fix}`;
  }
  if (head.status !== 'proposed' && head.status !== 'adopted') {
    return `it names ${file} as a proposal, and the record is ${head.status ?? 'missing a status'} at the head. A proposal PR leaves it proposed or adopted.`;
  }
  // Only a folder named proposals/ counts, so a prototype at the root or in a feature's screens frees nothing.
  const folder = head.prototype?.slice(0, head.prototype.lastIndexOf('/') + 1);
  if (!folder || !/(?:^|\/)proposals\/$/u.test(folder)) {
    return `it names ${file} as a proposal, and its prototype ${head.prototype ?? '(none)'} sits in no proposals/ folder. Put the prototype in a development-only proposals/ folder, as the design-proposal skill says.`;
  }
  const outside = pr.visible.filter((visible) => !visible.startsWith(folder));
  return outside.length === 0
    ? null
    : `it names ${file} as a proposal, and changes visible files outside its prototype folder ${folder}: ${outside.slice(0, 3).join(', ')}. Build product screens in a PR that names the adopted direction, or give a routine reason.`;
}

/**
 * What the gate does with PR `number`, whose changed files include `visible`.
 * A PR with no visible file, a `Screens: none` line (`noVisibleEffect`), a
 * routine line, a build of a direction that the record on the base adopted,
 * or a proposal PR passes. `base` is the cited record on the base branch, and
 * `head` the record at the PR head; each is undefined when missing there.
 * Otherwise `observe` gives a notice and `enforce` refuses.
 */
export function proposalsDecision(
  gate: GateMode,
  pr: {
    number: string;
    body: string;
    visible: ReadonlyArray<string>;
    noVisibleEffect?: boolean;
    base?: Proposal | string;
    head?: Proposal | string;
    changesRecord?: boolean;
  },
): { refuse?: string; notice?: string } {
  if (gate === 'off' || pr.visible.length === 0 || pr.noVisibleEffect) {
    return {};
  }
  const direction = readDirection(pr.body);
  let problem: string | null = null;
  const { proposal } = direction;
  if (direction.routine === undefined) {
    if (proposal === undefined) {
      problem = `its ## Intent section names no direction. ${fix}`;
    } else {
      problem = proposal.letter
        ? buildProblem(proposal.file, proposal.letter, { base: pr.base, head: pr.head })
        : proposalProblem(proposal.file, pr);
    }
  }
  if (problem === null) {
    return {};
  }
  const shown = pr.visible.slice(0, 3).join(', ') + (pr.visible.length > 3 ? ', …' : '');
  const text = `#${pr.number} changes files that a user can see (${shown}), and ${problem}`;
  return gate === 'observe'
    ? {
        notice: `The proposals gate would block this merge: ${text} The gate is in observe mode, so the merge goes on.`,
      }
    : { refuse: text };
}
