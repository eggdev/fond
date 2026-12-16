import { Result, Schema } from 'effect';
import { parse } from 'yaml';

import * as Git from '@/git';
import * as Pin from '@/install/pin';
import * as Release from '@/release';
import * as ReviewSource from '@/review-source';
import type { ReviewFile } from '@/review-source';
import { schemaErrors } from '@/schema-errors';

const filesList = 'clutch.files.yaml';
const Entry = Schema.Struct({
  path: Schema.String,
  rule: Schema.Literals(['managed', 'merge', 'seed']),
});
const FilesList = Schema.Struct({
  version: Schema.Literal(1),
  files: Schema.Array(Entry),
  exclude: Schema.optional(Schema.Array(Schema.String)),
});
type FilesList = typeof FilesList.Type;

/** Files copied by a fresh install, classified by their merge and owner-decision rules. */
export type TemplateSource = {
  managed: Map<string, ReviewFile>;
  merge: Map<string, ReviewFile>;
  seed: Map<string, ReviewFile>;
};

function pinned(file: ReviewFile, release: string): ReviewFile {
  const text = Pin.setPin(file.content.toString(), release.replace(/^v/u, ''));
  if (text === null) {
    return file;
  }
  const content = Buffer.from(text);
  return { mode: file.mode, content, hash: ReviewSource.fingerprint(file.mode, content) };
}

const covers = (entry: string, file: string) =>
  entry.endsWith('/') ? file.startsWith(entry) : file === entry;

function readList(data: unknown): FilesList {
  const decoded = Schema.decodeUnknownResult(FilesList, { errors: 'all' })(data);
  if (Result.isFailure(decoded)) {
    throw new Error(
      `${filesList}: ${schemaErrors(decoded.failure)
        .map((error) => `${error.path}: ${error.message}`)
        .join('; ')}`,
    );
  }
  const list = decoded.success;
  for (const entry of list.files) {
    ReviewSource.safeRelative(entry.path);
  }
  for (const item of list.exclude ?? []) {
    ReviewSource.safeRelative(item);
  }
  return list;
}

/** The entry that decides `file`: the one with the longest path that covers it. */
function entryFor(list: FilesList, file: string) {
  return list.files
    .filter((entry) => covers(entry.path, file))
    .toSorted((a, b) => b.path.length - a.path.length)[0];
}

const projectVerify = (file: string) =>
  file.startsWith('.agents/skills/verify/') || file === '.claude/skills/verify';

/** Reads the committed template copy list and the files needed for fresh installation. */
export async function loadTemplateSource(
  template: string,
  revision: string,
): Promise<TemplateSource> {
  const commitBytes = await ReviewSource.gitBytes(template, [
    'rev-parse',
    '--verify',
    `${revision}^{commit}`,
  ]);
  const commit = commitBytes.toString().trim();
  const exists = Bun.spawnSync([Git.gitProgram, 'cat-file', '-e', `${commit}:${filesList}`], {
    cwd: template,
  });
  if (exists.exitCode !== 0) {
    throw new Error(
      `Clutch ${commit.slice(0, 12)} has no ${filesList}, so it cannot be installed.`,
    );
  }
  const listBytes = await ReviewSource.gitBytes(template, ['show', `${commit}:${filesList}`]);
  const list = readList(parse(listBytes.toString()));
  const excluded = list.exclude ?? [];
  const all = await ReviewSource.tree(
    template,
    commit,
    list.files.map((entry) => entry.path),
  );
  const managed = new Map<string, ReviewFile>();
  const merge = new Map<string, ReviewFile>();
  const seed = new Map<string, ReviewFile>();
  const byRule = { managed, merge, seed };
  for (const [file, content] of all) {
    const entry = entryFor(list, file);
    if (!excluded.some((item) => covers(item, file))) {
      if (projectVerify(file)) {
        throw new Error(
          'Project-specific verify must be generated, never copied from the template.',
        );
      }
      byRule[entry?.rule ?? 'seed'].set(file, content);
    }
  }
  for (const entry of list.files) {
    if (![...all.keys()].some((file) => covers(entry.path, file))) {
      throw new Error(`${filesList}: ${entry.path} matches no committed file.`);
    }
  }
  const release = await Release.releaseAt(template, commit);
  const pin = managed.get(Pin.pinFile);
  if (pin && release) {
    managed.set(Pin.pinFile, pinned(pin, release));
  }
  return { managed, merge, seed };
}
