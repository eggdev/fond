import * as Access from '@repo/access/contract/access';
import { serverChange } from '@repo/sync/commands/server-change.server';
import * as Change from '@repo/sync/contract/change';
import * as ContractCommand from '@repo/sync/contract/command';
import * as Define from '@repo/sync/contract/define';
import * as Fields from '@repo/sync/contract/fields';
import { job } from '@repo/sync/contract/job';
import * as ContractRecord from '@repo/sync/contract/record';
import { route } from '@repo/sync/contract/route';
import type { SqlDatabase } from '@repo/sync/service/database';
import * as Jobs from '@repo/sync/service/jobs';
import * as Routes from '@repo/sync/service/routes';
import * as ServerPackage from '@repo/sync/service/server-package.server';
import { commitAsSystem } from '@repo/sync/service/system-write';
import { Effect } from 'effect';
import { HttpServerResponse } from 'effect/http';

import type { TestPackage } from '@/server';

/**
 * A package that only the API's tests use. It drives each part of the sync
 * engine that access alone does not: a record in the group of a space, a
 * command that shows at once, a write and a read tool, an HTTP route and a
 * job. The tests use it next to access, so they keep their coverage when
 * kickoff replaces the product packages. It keeps no table: the engine's own
 * record state holds its records.
 */
const title = Fields.text({ max: 80 });

/** An item in a space. Only members of the space get it. */
const itemRecord = ContractRecord.record('Item', {
  fields: { id: 'string', spaceId: 'string', title },
  groups: [Access.spaceGroup.by('spaceId')],
});

/** The mark that the job leaves on an item after the commit that wrote it. Its ID is `mark:<item ID>`. */
const markRecord = ContractRecord.record('ItemMark', {
  fields: { id: 'string', spaceId: 'string' },
  groups: [Access.spaceGroup.by('spaceId')],
});

/**
 * Adds an item to a space. It shows at once, and the server confirms it
 * later. It is a tool too, so a test can prove who may write through MCP.
 */
export const addItem = ContractCommand.command('probe/add-item', {
  input: { id: 'new-id', spaceId: 'string', title },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: { does: 'adds', idempotent: true, closed: true, says: 'Add an item to a space.' },
});

/** The items of a space. An agent reads them through its tool, so a test can see what a call wrote. */
const itemsOf = ContractRecord.load('probe/items-of-space', itemRecord, Access.spaceGroup, {
  tool: { says: 'List the items of a space, by the ID of the space.', fields: ['title'] },
});

const markItemJob = job('probe/mark-item', { payload: { id: 'string', spaceId: 'string' } });

/** An outside system posts an item to the general space of an organization. */
const postItem = route('probe/post-item', {
  method: 'POST',
  path: '/probe/items',
  body: { eventId: 'string', organizationId: 'string', spaceId: 'string', title },
  says: 'A test posts one item, as a webhook would.',
});

const probeContract = Define.defineContract('probe', {
  records: [itemRecord, markRecord],
  commands: [addItem],
  loads: [itemsOf],
  jobs: [markItemJob],
  routes: [postItem],
});

/** The client half: the item shows in the object pool before the server confirms it. */
export const probeClient = Define.clientPackage(probeContract, [
  ContractCommand.localChange(addItem, (draft, input) =>
    draft.put(itemRecord, { id: input.id, spaceId: input.spaceId, title: input.title }),
  ),
]);

const markItem = Jobs.defineJob(markItemJob, ({ id, spaceId }, { organizationId, commit }) =>
  organizationId === null
    ? Effect.void
    : commit(() =>
        Effect.succeed([
          Change.upsertChange(markRecord, { id: `mark:${id}`, spaceId }, { organizationId }),
        ]),
      ),
);

/** Writes an item, and asks for the job that marks it after the commit. */
function writeItem(
  db: SqlDatabase,
  item: { readonly id: string; readonly spaceId: string; readonly title: string },
  organizationId: string,
) {
  return Effect.gen(function* () {
    const outbox = yield* Jobs.Outbox;
    yield* outbox.enqueue(
      db,
      markItem,
      { id: item.id, spaceId: item.spaceId },
      { id: `probe/mark:${item.id}`, organizationId },
    );
    return [Change.upsertChange(itemRecord, item, { organizationId })];
  });
}

const addItemServer = serverChange(addItem, {
  group: (input) => Effect.succeed(Access.spaceGroup.of(input.spaceId)),
  run: ({ id, spaceId, title: name }, { db, actor }) =>
    writeItem(db, { id, spaceId, title: name }, actor.organizationId),
});

const postItemRoute = Routes.defineRoute(postItem, (request) =>
  Effect.gen(function* () {
    const event = Routes.bodyOf(postItem, yield* request.text);
    if (event === undefined) {
      return HttpServerResponse.text('The body is not an item.', { status: 400 });
    }
    const item = { id: `post:${event.eventId}`, spaceId: event.spaceId, title: event.title };
    const syncId = yield* commitAsSystem(event.organizationId, `probe:${event.eventId}`, (db) =>
      writeItem(db, item, event.organizationId),
    );
    return HttpServerResponse.jsonUnsafe({ syncId });
  }),
);

export const probeServer: TestPackage = ServerPackage.serverPackage(probeContract, {
  changes: [addItemServer],
  jobs: [markItem],
  routes: [postItemRoute],
});
