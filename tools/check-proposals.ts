import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { Option } from 'effect';

/**
 * Rules for design proposals in docs/design/proposals/. The lifecycle and the
 * fields are in .agents/skills/design-proposal/SKILL.md.
 *
 * - The status is proposed, adopted, current or historical.
 * - `directions` lists `today` and 2 or 3 other directions.
 * - A proposed or adopted record has its prototype file. A current or
 *   historical one has none, so dead prototype code goes when the build ships.
 * - An adopted or current record names one of its directions in `adopted`,
 *   and the date of the owner's choice in `decided`.
 * - A historical record says why in `retired`.
 * - A proposed or adopted record keeps the body that
 *   .agents/skills/design-proposal/references/record.md gives. Its Choose
 *   section asks one question that names every direction, recommends one
 *   direction with a reason, and holds a table with a Today row and a row for
 *   each direction, with its thesis, what it optimizes and what it gives up.
 *   Its Foundations review holds the `| Direction | Before | After | Why |`
 *   table and the number of rounds.
 *
 * `--stale` also lists the records that wait too long: a proposal with no
 * choice after 14 days, and an adoption whose issue is done. Weekly gardening
 * reads the same list. Time never fails `validate`.
 */
export const folder = 'docs/design/proposals';
export const statuses = ['proposed', 'adopted', 'current', 'historical'] as const;
export const staleDays = 14;

type Status = (typeof statuses)[number];
export type Proposal = {
  file: string;
  title?: string;
  status?: Status;
  date?: string;
  issue?: string;
  screen?: string;
  prototype?: string;
  gallery?: string;
  directions?: string[];
  adopted?: string;
  decided?: string;
  retired?: string;
  /** The Markdown after the frontmatter. */
  body?: string;
};

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : undefined);
const day = (value: unknown) =>
  value instanceof Date ? value.toISOString().slice(0, 10) : text(value);

export function parseProposal(file: string, source: string): Proposal | string {
  const header = /^---\n([\s\S]*?)\n---/u.exec(source);
  if (!header) {
    return `${file}: start the record with YAML frontmatter.`;
  }
  let data: Record<string, unknown>;
  try {
    data = (Bun.YAML.parse(Option.getOrThrow(Option.fromUndefinedOr(header[1]))) ?? {}) as Record<
      string,
      unknown
    >;
  } catch {
    return `${file}: the frontmatter is not valid YAML.`;
  }
  const directions = Array.isArray(data['directions']) ? data['directions'].map(String) : undefined;
  const title = text(data['title']);
  const status = text(data['status']) as Status | undefined;
  const date = day(data['date']);
  const issue = text(data['issue']);
  const screen = text(data['screen']);
  const prototype = text(data['prototype']);
  const gallery = text(data['gallery']);
  const adopted = text(data['adopted']);
  const decided = day(data['decided']);
  const retired = text(data['retired']);
  return {
    file,
    body: source.slice(header[0].length),
    ...(title === undefined ? {} : { title }),
    ...(status === undefined ? {} : { status }),
    ...(date === undefined ? {} : { date }),
    ...(issue === undefined ? {} : { issue }),
    ...(screen === undefined ? {} : { screen }),
    ...(prototype === undefined ? {} : { prototype }),
    ...(gallery === undefined ? {} : { gallery }),
    ...(adopted === undefined ? {} : { adopted }),
    ...(decided === undefined ? {} : { decided }),
    ...(retired === undefined ? {} : { retired }),
    ...(directions === undefined ? {} : { directions }),
  };
}

const isDay = (value?: string) => Boolean(value && /^\d{4}-\d{2}-\d{2}$/u.test(value));
const directionsOf = (p: Proposal) => (p.directions ?? []).filter((id) => id !== 'today');
/** `directions` lists `today` and 2 or 3 other directions. */
const directionsValid = (p: Proposal) =>
  Boolean(p.directions?.includes('today')) &&
  directionsOf(p).length >= 2 &&
  directionsOf(p).length <= 3;

/** The fields that every record needs, whatever its status. */
function checkFields(p: Proposal): string[] {
  const errors: string[] = [];
  if (!p.title) {
    errors.push('add a `title`.');
  }
  if (!isDay(p.date)) {
    errors.push('add the `date` the proposal opened, as YYYY-MM-DD.');
  }
  if (!directionsValid(p)) {
    errors.push('`directions` lists `today` and 2 or 3 other directions.');
  }
  return errors;
}

/** A live record keeps its prototype. A finished one has deleted it. */
function checkPrototype(root: string, p: Proposal): string[] {
  const exists = p.prototype ? existsSync(path.join(root, p.prototype)) : false;
  if (p.status === 'current' || p.status === 'historical') {
    return exists ? [`the proposal is ${p.status}, so delete its prototype ${p.prototype}.`] : [];
  }
  const errors: string[] = [];
  if (!p.prototype) {
    errors.push('name the `prototype` file that renders the directions.');
  } else if (!exists) {
    errors.push(`the prototype ${p.prototype} does not exist.`);
  }
  if (!p.gallery) {
    errors.push('name the `gallery` route that shows the directions.');
  }
  return errors;
}

/** The owner choice, the shipped screen and the reason for retirement. */
function checkDecision(root: string, p: Proposal): string[] {
  const errors: string[] = [];
  if (p.status === 'adopted' || p.status === 'current') {
    if (!p.adopted || !directionsOf(p).includes(p.adopted)) {
      errors.push('`adopted` names the direction the owner chose, from `directions`.');
    }
    if (!isDay(p.decided)) {
      errors.push('add the `decided` date of the owner choice, as YYYY-MM-DD.');
    }
  }
  if (p.status === 'current' && p.screen && !existsSync(path.join(root, p.screen))) {
    errors.push(`the proposal is current, but its screen ${p.screen} does not exist.`);
  }
  if (p.status === 'historical' && !p.retired) {
    errors.push(
      'say in `retired` why the design is no longer in use, or name the proposal that replaced it.',
    );
  }
  return errors;
}

/** The text of one `## <name>` section, or none. */
function section(body: string, name: string): string | undefined {
  const lines = body.split('\n');
  const start = lines.findIndex((line) => line.trim() === `## ${name}`);
  if (start === -1) {
    return undefined;
  }
  const end = lines.findIndex((line, index) => index > start && line.startsWith('## '));
  return lines.slice(start + 1, end === -1 ? undefined : end).join('\n');
}

/** The rows of the first table whose header is `columns`, each as its cells. */
function table(source: string, columns: ReadonlyArray<string>): string[][] | undefined {
  const rows = source
    .split('\n')
    .filter((line) => line.trimStart().startsWith('|'))
    .map((line) =>
      line
        .trim()
        .replace(/^\|/u, '')
        .replace(/\|$/u, '')
        .split('|')
        .map((cell) => cell.trim()),
    );
  const head = rows.findIndex((cells) => cells.join('|') === columns.join('|'));
  if (head === -1) {
    return undefined;
  }
  const body = rows.slice(head + 2);
  const end = body.findIndex((cells) => cells.length !== columns.length);
  return body.slice(0, end === -1 ? undefined : end);
}

/** The first cell of a table row: `Today`, or a direction such as `A: Queue`. */
const label = (cells: ReadonlyArray<string>) => cells[0] ?? '';

/** The Choose section: one question, one recommendation, a row for Today and each direction. */
function checkChoose(p: Proposal, letters: ReadonlyArray<string>): string[] {
  const choose = section(p.body ?? '', 'Choose');
  if (choose === undefined) {
    return [
      'add a `## Choose` section with the question, the recommendation and the directions table.',
    ];
  }
  const errors: string[] = [];
  const prose = choose
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('|'))
    .join('\n');
  const questions = prose.match(/[^.?!\n]*\?/gu) ?? [];
  const [question] = questions;
  if (questions.length !== 1 || question === undefined) {
    errors.push('the Choose section asks one question, such as "Which direction: A, B or C?".');
  } else if (letters.some((letter) => !new RegExp(String.raw`\b${letter}\b`, 'u').test(question))) {
    errors.push(`the question names every direction: ${letters.join(', ')}.`);
  }
  const recommended = /^Recommended: \*\*([A-Z])\*\*, because \S/mu.exec(prose)?.[1];
  if (recommended === undefined || !letters.includes(recommended)) {
    errors.push(
      `recommend one direction as \`Recommended: **<${letters.join(' | ')}>**, because <reason>.\`.`,
    );
  }
  const rows = table(choose, ['', 'Thesis', 'Optimizes', 'Gives up']);
  if (rows === undefined) {
    return [
      ...errors,
      'add the directions table, with the columns Thesis, Optimizes and Gives up.',
    ];
  }
  if (!rows.some((cells) => label(cells) === 'Today' && cells[1])) {
    errors.push('add a Today row whose Thesis says what is wrong with today.');
  }
  for (const letter of letters) {
    const row = rows.find((cells) =>
      new RegExp(String.raw`^${letter}:\s*\S`, 'u').test(label(cells)),
    );
    if (row === undefined) {
      errors.push(`add a row for direction ${letter}, as \`${letter}: <name>\`.`);
    } else if (row.slice(1).some((cell) => cell === '')) {
      errors.push(`direction ${letter} fills Thesis, Optimizes and Gives up.`);
    }
  }
  for (const cells of rows) {
    const [, letter] = /^([A-Z]):/u.exec(label(cells)) ?? [];
    if (letter !== undefined && !letters.includes(letter)) {
      errors.push(`the row for ${letter} names no direction in \`directions\`.`);
    }
  }
  return errors;
}

/** The Foundations review: the findings table, each row filled, and the rounds. */
function checkFoundations(p: Proposal, letters: ReadonlyArray<string>): string[] {
  const review = section(p.body ?? '', 'Foundations review');
  if (review === undefined) {
    return ['add a `## Foundations review` section with the findings table and the rounds.'];
  }
  const errors: string[] = [];
  const rows = table(review, ['Direction', 'Before', 'After', 'Why']);
  if (rows === undefined) {
    errors.push('add the findings table, with the columns Direction, Before, After and Why.');
  }
  for (const [direction = '', ...rest] of rows ?? []) {
    const named = direction.split(/,\s*/u);
    if (named.some((name) => name !== 'Today' && !letters.includes(name))) {
      errors.push(
        `the finding for "${direction}" names a direction that \`directions\` does not list.`,
      );
    } else if (rest.some((cell) => cell === '')) {
      errors.push(`the finding for "${direction}" fills Before, After and Why.`);
    }
  }
  if (!/^Rounds: \d+\./mu.test(review)) {
    errors.push('say how many review rounds ran, as `Rounds: <n>.`.');
  }
  return errors;
}

/** The body that the owner reads and the build is checked against, while the record is live. */
function checkBody(p: Proposal): string[] {
  if ((p.status !== 'proposed' && p.status !== 'adopted') || !directionsValid(p)) {
    return [];
  }
  const letters = directionsOf(p).map((id) => id.toUpperCase());
  return [...checkChoose(p, letters), ...checkFoundations(p, letters)];
}

export function checkProposal(root: string, p: Proposal): string[] {
  if (!p.status || !statuses.includes(p.status)) {
    return [`${p.file}: the status must be one of ${statuses.join(', ')}.`];
  }
  return [
    ...checkFields(p),
    ...checkPrototype(root, p),
    ...checkDecision(root, p),
    ...checkBody(p),
  ].map((message) => `${p.file}: ${message}`);
}

export function readProposals(root: string): (Proposal | string)[] {
  const directory = path.join(root, folder);
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory)
    .filter((file) => file.endsWith('.md') && file !== 'README.md')
    .toSorted()
    .map((file) =>
      parseProposal(`${folder}/${file}`, readFileSync(path.join(directory, file), 'utf-8')),
    );
}

export function checkProposals(root: string): string[] {
  return readProposals(root).flatMap((p) => (typeof p === 'string' ? [p] : checkProposal(root, p)));
}

const issueStatus = (root: string, id: string) =>
  /^status:\s*(\S+)/mu.exec(
    existsSync(path.join(root, `.clutch/issues/${id}.md`))
      ? readFileSync(path.join(root, `.clutch/issues/${id}.md`), 'utf-8')
      : '',
  )?.[1];

/** Records that wait too long, with what to do. */
export function staleProposals(root: string, today: string): string[] {
  const out: string[] = [];
  for (const p of readProposals(root)) {
    if (typeof p === 'string') {
      continue;
    }
    const age = p.date ? (Date.parse(today) - Date.parse(p.date)) / 864e5 : 0;
    if (p.status === 'proposed' && age > staleDays) {
      out.push(
        `${p.file}: proposed ${Math.floor(age)} days ago with no choice. Ask the owner again, or retire it as historical.`,
      );
    }
    if (p.status === 'adopted' && p.issue && issueStatus(root, p.issue) === 'done') {
      out.push(
        `${p.file}: ${p.issue} is done. Mark the proposal current and delete ${p.prototype ?? 'its prototype'}.`,
      );
    }
  }
  return out;
}

if (import.meta.main) {
  const errors = checkProposals(process.cwd());
  if (errors.length) {
    console.error(
      [
        `Design proposal check failed (${errors.length}).`,
        'See .agents/skills/design-proposal/SKILL.md.',
        '',
        ...errors,
      ].join('\n'),
    );
    process.exitCode = 1;
  } else if (process.argv.includes('--stale')) {
    const stale = staleProposals(process.cwd(), new Date().toISOString().slice(0, 10));
    console.log(stale.length ? stale.join('\n') : 'No design proposal waits too long.');
  } else {
    console.log('Design proposals follow .agents/skills/design-proposal/SKILL.md.');
  }
}
