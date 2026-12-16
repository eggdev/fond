/**
 * notes-crud: Update a handoff, protect an edit on dismissal and delete only the chosen note.
 * State: retained
 * Contract: notes/create, notes/rename, notes/delete, notes/of-space
 * Actor and platform: a space member, web and native.
 * Entry: the home route / opens General.
 * Isolation and cleanup: a runner-owned organization. Only its disposable notes change.
 * Budget: 45 s
 * Activations: two per create, three to open, edit and save, three to delete.
 * This run also cancels the edit and keeps writing, for 12 explicit taps in total.
 * Proof: real rows, counts, press feedback, a retained draft and server contents before and after deletion.
 * Limits: one device. The model tests cover refusal and losing access.
 */
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';
import * as Notes from '@repo/notes/contract/notes';

const handoff = 'Meet the morning crew at Pier 4';
const updated = 'Meet the morning crew at Pier 7';
const keep = 'Return the spare radio to the harbor office';
const title = Steps.field('Note title');
const save = Steps.button('Save note');
// The device clock supplies row dates and the two timestamps in the detail panel.
const dates =
  '.workspace-created, .workspace-updated, .workspace-reader dl > div:not(:first-child) dd { visibility: hidden }';

export const notesCrud = Journey.journey('a member updates a handoff and deletes only that note', [
  Steps.open('/'),
  Steps.see(Steps.heading('Notes', 1)),
  Steps.see(Steps.text('No notes yet')),
  Steps.motion('the New note press feedback', Steps.button('New note'), 'width'),
  Steps.tap(Steps.button('New note')),
  Steps.fill(title, handoff),
  Steps.tap(save),
  Steps.see(Steps.text(handoff)),
  Steps.tap(Steps.button('New note')),
  Steps.fill(title, keep),
  Steps.tap(save),
  Steps.see(Steps.text(keep)),
  Steps.see(Steps.text('2')),
  Steps.webOnly(Steps.settled(), 'the web runner reads the local pool'),
  Steps.tap(Steps.text(handoff)),
  Steps.see(Steps.button('Close note')),
  Steps.shot('note-detail', { style: dates }),
  Steps.see(Steps.button('Edit')),
  Steps.tap(Steps.button('Edit')),
  Steps.see(title),
  Steps.fill(title, updated),
  Steps.tap(Steps.button('Cancel')),
  Steps.see(Steps.text(updated)),
  Steps.see(Steps.button('Discard changes')),
  Steps.shot('note-discard', { style: dates }),
  Steps.see(Steps.button('Keep editing')),
  Steps.tap(Steps.button('Keep editing')),
  Steps.see(title),
  Steps.tap(save),
  Steps.gone(title),
  Steps.see(Steps.text(updated)),
  Steps.gone(Steps.text(handoff)),
  Steps.serverHolds(Notes.notesOf, 'general', 'title', [updated, keep]),
  Steps.tap(Steps.button(`More for ${updated}`)),
  Steps.tap(Steps.button('Delete note')),
  Steps.see(Steps.button('Cancel')),
  Steps.tap(Steps.button('Delete note')),
  Steps.gone(Steps.text(updated)),
  Steps.see(Steps.text(keep)),
  Steps.serverHolds(Notes.notesOf, 'general', 'title', [keep]),
  Steps.see(Steps.text('1')),
  Steps.webOnly(Steps.settled(), 'the web runner reads the local pool'),
  Steps.shot('after-delete', { style: dates }),
]);
