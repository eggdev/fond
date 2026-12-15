import { expect, test } from 'bun:test';

import * as Actor from '@repo/identity/testing/actor';
import { createNoteServer } from '@repo/notes/commands/create-note.server';
import * as Notes from '@repo/notes/contract/notes';
import { countNotes } from '@repo/notes/jobs/count-notes';
import * as TestingNotes from '@repo/notes/testing/notes';
import * as JobRunner from '@repo/sync/runtime/job-runner.server';
import * as ServiceEventLog from '@repo/sync/service/event-log';
import { Effect, Layer, Stream } from 'effect';

const at = '2026-10-28T12:00:00.000Z';

test('a new note asks for a count, and the job commits the count of its space', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const log = yield* ServiceEventLog.EventLog;
      for (const id of ['n1', 'n2']) {
        yield* log.commit(Actor.testActor.organizationId, id, (tx) =>
          createNoteServer.run(
            { id, spaceId: 'general', title: id, at },
            { db: tx, actor: Actor.testActor },
          ),
        );
      }
      const ran = yield* JobRunner.runDueJobs([countNotes]);
      const pages = yield* Stream.runCollect(
        log.snapshot(Actor.testActor.organizationId, 'space:general'),
      );
      const counts = pages
        .flatMap((page) => page.deltas)
        .flatMap((delta) => delta.changes)
        .filter((change) => change.model === 'SpaceNoteCount')
        .map((change) => change.data);
      return { ran, counts };
    }).pipe(
      Effect.provide(
        Layer.provideMerge(
          ServiceEventLog.eventLog([Notes.notesContract]),
          TestingNotes.NotesTest(),
        ),
      ),
    ),
  );
  expect(result.ran).toBe(2);
  expect(result.counts.at(-1)).toMatchObject({ id: 'general', spaceId: 'general', noteCount: 2 });
});
