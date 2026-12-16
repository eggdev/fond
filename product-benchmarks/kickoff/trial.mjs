import { execFileSync } from 'node:child_process';
import {
  constants,
  copyFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

const { prepare } = await import(new URL('prepare.mjs', import.meta.url));
const { verify, evaluate, record, json, digest } = await import(
  new URL('evaluate.mjs', import.meta.url)
);

function phaseDir(run, phase) {
  if (!['base', 'extension'].includes(phase)) {
    throw new Error('Expected base or extension');
  }
  return path.join(run, phase);
}

function verifiedArtifact(dir) {
  const { artifact } = json(path.join(dir, 'result.json'));
  if (!artifact || digest(path.join(dir, 'review.html')) !== artifact) {
    throw new Error('Review artifact changed');
  }
  return artifact;
}

export function feedback(run, phase, scope, score, words) {
  const dir = phaseDir(run, phase);
  if (
    !scope ||
    !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u.test(scope) ||
    !/^(?:[1-4](?:[.]5)?|5)$/u.test(score) ||
    !words?.trim()
  ) {
    throw new Error(
      'Provide a lowercase scope, a score from 1 to 5 in half steps and the owner’s words.',
    );
  }
  record(path.join(dir, `feedback-${scope}.json`), {
    artifact: verifiedArtifact(dir),
    scope,
    score: Number(score),
    feedback: words,
    date: new Date().toISOString(),
  });
}

export function rate(run, phase, verdict, look, feel, words) {
  const dir = phaseDir(run, phase);
  if (
    !['ship', 'revise', 'reject'].includes(verdict) ||
    ![look, feel].every((value) => /^[1-5]$/u.test(value)) ||
    !words?.trim()
  ) {
    throw new Error(
      'Provide ship|revise|reject, looks and feel (each 1–5), then the owner’s words.',
    );
  }
  record(path.join(dir, 'owner.json'), {
    artifact: verifiedArtifact(dir),
    verdict,
    look: Number(look),
    feel: Number(feel),
    feedback: words,
    date: new Date().toISOString(),
  });
}

export function report(runs) {
  return runs.flatMap((run) =>
    ['base', 'extension'].flatMap((phase) => {
      const dir = phaseDir(run, phase);
      if (!existsSync(dir)) {
        return [];
      }
      const result = json(path.join(dir, 'result.json'));
      const owner = path.join(dir, 'owner.json');
      return [
        {
          run,
          phase,
          revision: result.revision,
          commit: result.commit,
          files: result.files,
          passed: result.passed,
          kickoffClosed: result.kickoffClosed,
          change: result.change,
          readyMs: result.ui?.readyMs,
          searchMs: result.ui?.searchMs,
          levels: result.load?.levels,
          owner: existsSync(owner) ? json(owner) : 'unrated',
          scopedFeedback: readdirSync(dir)
            .filter((file) => file.startsWith('feedback-') && file.endsWith('.json'))
            .toSorted()
            .map((file) => json(path.join(dir, file))),
        },
      ];
    }),
  );
}

async function main([action, dir, ...args]) {
  if (!dir) {
    throw new Error(
      'Use prepare, build, evaluate, reveal, rate, feedback or report with a run directory.',
    );
  }
  const run = path.resolve(dir);
  if (action === 'prepare') {
    prepare(args[0] ?? 'HEAD', run, args[1] ?? path.join(import.meta.dirname, 'workspace'));
    console.log('Give a fresh builder only project/ and brief.md from', run);
    return;
  }
  if (action === 'report') {
    console.log(JSON.stringify(report([run, ...args]), null, 2));
    return;
  }
  const manifest = verify(run);
  const [phase, ...options] = args;
  if (action === 'reveal') {
    const base = json(path.join(run, 'base/result.json'));
    if (!base.artifact || digest(path.join(run, 'base/review.html')) !== base.artifact) {
      throw new Error('Freeze the original build first');
    }
    copyFileSync(
      path.join(run, 'private/extension.md'),
      path.join(run, 'extension.md'),
      constants.COPYFILE_EXCL,
    );
    return;
  }
  const out = phaseDir(run, phase);
  if (
    phase === 'extension' &&
    digest(path.join(run, 'extension.md')) !== manifest.files['extension.md']
  ) {
    throw new Error('Extension changed');
  }
  if (action === 'feedback') {
    if (options.length !== 3) {
      throw new Error('Use feedback RUN PHASE SCOPE SCORE "owner’s words"');
    }
    return feedback(run, phase, ...options);
  }
  if (action === 'rate') {
    return rate(run, phase, ...options);
  }
  if (action === 'build') {
    const [command, ...flags] = options;
    if (!command || existsSync(out)) {
      throw new Error('Expected a fresh phase and builder command');
    }
    const log = path.join(run, `${phase}-builder.json`);
    const input = readFileSync(
      path.join(run, phase === 'base' ? 'brief.md' : 'extension.md'),
      'utf-8',
    );
    const started = Date.now();
    record(log, { command, started: new Date(started).toISOString() });
    try {
      execFileSync(command, flags, {
        cwd: path.join(run, 'project'),
        input,
        timeout: 1_800_000,
        stdio: ['pipe', 'inherit', 'inherit'],
      });
    } finally {
      writeFileSync(path.join(run, `${phase}-duration.txt`), String(Date.now() - started), {
        flag: 'wx',
      });
    }
  } else if (action !== 'evaluate') {
    throw new Error('Unknown command');
  }
  const result = await evaluate(run, phase);
  console.log(path.join(out, 'result.json'));
  if (!result.passed) {
    process.exitCode = 1;
  }
}
if (import.meta.main) {
  await main(process.argv.slice(2));
}
