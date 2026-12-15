/**
 * notes-crud: Create, read, edit and delete a note while keeping another note.
 * State: retained
 * Contract: notes/create, notes/rename, notes/delete, notes/of-space
 * Actor and platform: a space member, web and native.
 * Entry: home route /, then Open notes.
 * Isolation and cleanup: a runner-owned organization; only its own disposable notes are changed.
 * Budget: 45 s
 * Proof: visible fields, the Add press motion, and server contents before and after deletion.
 * Limits: one device; authorization and rollback are checked by command integration tests.
 */
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';
import * as Notes from '@repo/notes/contract/notes';

export const notesCrud = Journey.journey('a member creates, reads, edits and deletes a note', [
  Steps.open('/'),
  Steps.see(Steps.link('Open notes')),
  Steps.tap(Steps.link('Open notes')),
  Steps.see(Steps.heading('General', 1)),
  Steps.motion('the Add press feedback', Steps.button('Add'), 'width'),
  Steps.fill(Steps.field('New note'), 'CRUD note'),
  Steps.tap(Steps.button('Add')),
  Steps.see(Steps.fieldWith('Note title', 'CRUD note')),
  Steps.fill(Steps.field('New note'), 'Keep note'),
  Steps.tap(Steps.button('Add')),
  Steps.see(Steps.fieldWith('Note title', 'Keep note')),
  Steps.see(Steps.text('2 notes')),
  Steps.fill(Steps.fieldWith('Note title', 'CRUD note'), 'Edited note'),
  Steps.submit(Steps.fieldWith('Note title', 'Edited note')),
  Steps.see(Steps.fieldWith('Note title', 'Edited note')),
  Steps.serverHolds(Notes.notesOf, 'general', 'title', ['Edited note', 'Keep note']),
  Steps.tap(Steps.button('Delete note Edited note')),
  Steps.gone(Steps.fieldWith('Note title', 'Edited note')),
  Steps.see(Steps.fieldWith('Note title', 'Keep note')),
  Steps.serverHolds(Notes.notesOf, 'general', 'title', ['Keep note']),
  Steps.see(Steps.text('1 note')),
  Steps.shot('after-delete'),
]);
