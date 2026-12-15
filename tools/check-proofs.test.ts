import { afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as CheckProofs from '@tools/check-proofs';

const scratchDirs: string[] = [];

function makeScratch(files: Record<string, string> = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'clutch-proofs-'));
  scratchDirs.push(dir);
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  return dir;
}

const script = path.join(import.meta.dir, 'check-proofs.ts');

afterEach(() => {
  for (const dir of scratchDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('checkProofManifest', () => {
  test('parses non-empty paths and ignores comments and timeout arguments', () => {
    const parsed = CheckProofs.parseProofManifest(
      ['# comment', '', 'factory/workflows/review.machine.ts 120 --isolate-assertions'].join('\n'),
    );
    expect(parsed).toEqual(['factory/workflows/review.machine.ts']);
  });

  test('passes when every manifest entry is a *.machine.ts with sibling proof files', () => {
    const root = makeScratch();
    mkdirSync(path.join(root, 'factory/workflows'), { recursive: true });
    writeFileSync(
      path.join(root, 'LemmaScript-files.txt'),
      'factory/workflows/review.machine.ts\n',
    );
    writeFileSync(path.join(root, 'factory/workflows/review.machine.ts'), 'export const x = 1;\n');
    writeFileSync(path.join(root, 'factory/workflows/review.machine.dfy'), '// proof\n');
    writeFileSync(path.join(root, 'factory/workflows/review.machine.dfy.gen'), '// gen\n');

    expect(CheckProofs.checkProofManifest(root)).toEqual([]);
  });

  test('rejects non-machine files and missing proof artifacts', () => {
    const root = makeScratch();
    mkdirSync(path.join(root, 'packages/notes/contract'), { recursive: true });
    mkdirSync(path.join(root, 'factory/workflows'), { recursive: true });
    writeFileSync(
      path.join(root, 'LemmaScript-files.txt'),
      ['packages/notes/contract/crud.ts', 'factory/workflows/plan.machine.ts'].join('\n'),
    );
    writeFileSync(path.join(root, 'packages/notes/contract/crud.ts'), 'export const a = 1;\n');
    writeFileSync(path.join(root, 'factory/workflows/plan.machine.ts'), 'export const b = 1;\n');

    const problems = CheckProofs.checkProofManifest(root);
    expect(problems.some((line) => line.includes('does not end with .machine.ts'))).toBe(true);
    expect(problems.some((line) => line.includes('plan.machine.dfy'))).toBe(true);
    expect(problems.some((line) => line.includes('plan.machine.dfy.gen'))).toBe(true);
  });

  test('rejects an unlisted package workflow machine even when the manifest lists other machines', () => {
    const root = makeScratch({
      'LemmaScript-files.txt': 'factory/workflows/review.machine.ts\n',
      'factory/workflows/review.machine.ts': 'export const x = 1;\n',
      'factory/workflows/review.machine.dfy': '// proof\n',
      'factory/workflows/review.machine.dfy.gen': '// gen\n',
      'packages/billing/workflows/approval.machine.ts': 'export const y = 2;\n',
    });

    expect(CheckProofs.checkProofManifest(root)).toEqual([
      'LemmaScript-files.txt: missing packages/billing/workflows/approval.machine.ts. Add each verified `*.machine.ts` workflow kernel to LemmaScript-files.txt, one path per line.',
    ]);
  });
});

describe('a project with no proofs', () => {
  test('a missing or comment-only manifest with no machine file skips the proofs and exits 0', () => {
    for (const files of [{}, { 'LemmaScript-files.txt': '# Workflow machines.\n\n' }]) {
      const root = makeScratch({ ...files, 'packages/notes/contract/crud.ts': 'export {};\n' });
      expect(CheckProofs.skipsProofs(root)).toBe(true);
      expect(CheckProofs.checkProofManifest(root)).toEqual([]);
      const run = Bun.spawnSync([process.execPath, script], { cwd: root });
      expect(run.exitCode).toBe(0);
      expect(run.stdout.toString()).toContain(
        'No LemmaScript machine files configured; skipping proofs.',
      );
    }
  });

  test('a machine file with no manifest, or a listed file that is gone, still fails', () => {
    const unlisted = makeScratch({ 'factory/workflows/plan.machine.ts': 'export {};\n' });
    expect(CheckProofs.skipsProofs(unlisted)).toBe(false);
    expect(CheckProofs.checkProofManifest(unlisted)).toEqual([
      'LemmaScript-files.txt: lists no proof, but factory/workflows/plan.machine.ts exists. Add each verified `*.machine.ts` workflow kernel to LemmaScript-files.txt, one path per line.',
    ]);
    const inPackage = makeScratch({
      'LemmaScript-files.txt': '# none yet\n',
      'packages/orders/service/order.machine.ts': 'export {};\n',
    });
    expect(CheckProofs.checkProofManifest(inPackage)).toHaveLength(1);
    const gone = makeScratch({ 'LemmaScript-files.txt': 'factory/workflows/plan.machine.ts\n' });
    expect(CheckProofs.skipsProofs(gone)).toBe(false);
    expect(CheckProofs.checkProofManifest(gone)).toEqual([
      'LemmaScript-files.txt: factory/workflows/plan.machine.ts does not exist.',
    ]);
    const run = Bun.spawnSync([process.execPath, script, '--manifest-only'], { cwd: gone });
    expect(run.exitCode).toBe(1);
  });

  test('pruning drops the entries under removed paths and keeps comments and the rest', () => {
    const manifest = [
      '# The verified workflow machines.',
      'apps/cli/src/workflow/kernel.machine.ts',
      '',
      '# Factory workflows.',
      'factory/workflows/plan.machine.ts 120',
      'factory/workflows/review.machine.ts',
      '',
    ].join('\n');
    const root = makeScratch({ 'LemmaScript-files.txt': manifest });
    expect(CheckProofs.pruneProofManifest(root, ['factory/', '.clutch/PLAN.md'])).toBe(true);
    const kept = readFileSync(path.join(root, 'LemmaScript-files.txt'), 'utf-8');
    expect(kept).toBe(
      [
        '# The verified workflow machines.',
        'apps/cli/src/workflow/kernel.machine.ts',
        '',
        '# Factory workflows.',
        '',
      ].join('\n'),
    );
    expect(CheckProofs.pruneProofManifest(root, ['factory/'])).toBe(false);
    expect(CheckProofs.pruneProofManifest(root, ['apps/cli/'])).toBe(true);
    expect(
      CheckProofs.parseProofManifest(
        readFileSync(path.join(root, 'LemmaScript-files.txt'), 'utf-8'),
      ),
    ).toEqual([]);
    expect(CheckProofs.pruneProofManifest(makeScratch(), ['factory/'])).toBe(false);
  });

  test('proof fingerprint invalidates on any machine, proof or toolchain change and caches receipts', () => {
    const root = makeScratch({
      'lemmascript.json': '{"dafny-library":"local"}\n',
      'factory/workflows/review.machine.ts': 'export const v = 1;\n',
      'factory/workflows/review.machine.dfy': '// dfy 1\n',
      'factory/workflows/review.machine.dfy.gen': '// gen 1\n',
    });
    const files = ['factory/workflows/review.machine.ts'];
    const first = CheckProofs.proofFingerprint(root, files, 'lsc=0.6.14;dafny=4.11.0');
    const cacheDir = CheckProofs.proofCacheDir(root, {});
    expect(CheckProofs.hasProofReceipt(cacheDir, first)).toBe(false);
    CheckProofs.writeProofReceipt(cacheDir, first, files);
    expect(CheckProofs.hasProofReceipt(cacheDir, first)).toBe(true);

    // Changing the toolchain or any machine/proof byte invalidates the fingerprint.
    expect(CheckProofs.proofFingerprint(root, files, 'lsc=0.6.14;dafny=4.12.0')).not.toBe(first);
    writeFileSync(path.join(root, 'factory/workflows/review.machine.ts'), 'export const v = 2;\n');
    const changed = CheckProofs.proofFingerprint(root, files, 'lsc=0.6.14;dafny=4.11.0');
    expect(changed).not.toBe(first);
    expect(CheckProofs.hasProofReceipt(cacheDir, changed)).toBe(false);
  });
});
