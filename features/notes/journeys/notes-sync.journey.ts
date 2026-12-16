/**
 * notes-sync: Another device receives a handoff and its edits, including an offline change.
 * State: retained
 * Contract: Note, notes/create, notes/rename, notes/of-space
 * Actor and platform: a space member in two web contexts or on one native device.
 * Entry: the home route / opens General.
 * Prerequisites: the development servers.
 * Isolation and cleanup: the runner assigns an organization to each run.
 * Budget: 60 s
 * Activations: six explicit taps. Create and each direct edit take two. The second device needs none.
 * Proof: the new title appears locally while offline, then on the other device after reconnecting.
 * The list tool checks server state and a tool-created note travels back to both clients.
 * Limits: one actor in one space. Native disconnects the dev server link on one device. Web also
 * checks the second device, accessibility and the settled pool. Screenshots alone prove no writes.
 */
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';
import * as Notes from '@repo/notes/contract/notes';

const oneDevice = 'a native run has one device';
const axe = 'axe reads a web page';
const poolOfThePage = 'the runner reads the pool from the IndexedDB of the page';

const title = 'Morning handoff at Pier 4';
const renamed = 'Morning handoff at Pier 6';
const offlineTitle = 'Morning handoff at Pier 7';
const agent = 'Check the tide before unloading';
const noteTitle = Steps.field('Note title');
const save = Steps.button('Save note');
const dates = '.workspace-created, .workspace-updated { visibility: hidden }';

export const notesSync = Journey.journey(
  'a note syncs to another device, also after an offline rename',
  [
    Steps.open('/'),
    Steps.see(Steps.heading('Notes', 1)),
    Steps.see(Steps.text('No notes yet')),
    Steps.webOnly(Steps.accessible('home'), axe),
    Steps.shot('home'),
    Steps.webOnly(Steps.onSecond(Steps.open('/')), oneDevice),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.heading('Notes', 1))), oneDevice),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.text('No notes yet'))), oneDevice),
    Steps.webOnly(Steps.onSecond(Steps.accessible('home')), oneDevice),
    Steps.see(Steps.button('New note')),
    Steps.tap(Steps.button('New note')),
    Steps.see(noteTitle),
    Steps.webOnly(Steps.accessible('new note'), axe),
    Steps.fill(noteTitle, title),
    Steps.tap(save),
    Steps.see(Steps.text(title)),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.text(title))), oneDevice),
    Steps.webOnly(Steps.onSecond(Steps.accessible('a synced note')), oneDevice),
    Steps.tap(Steps.button(`Edit ${title}`)),
    Steps.see(noteTitle),
    Steps.fill(noteTitle, renamed),
    Steps.tap(save),
    Steps.see(Steps.text(renamed)),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.text(renamed))), oneDevice),
    Steps.serverHolds(Notes.notesOf, 'general', 'title', [renamed]),
    Steps.offline(true),
    Steps.tap(Steps.button(`Edit ${renamed}`)),
    Steps.see(noteTitle),
    Steps.fill(noteTitle, offlineTitle),
    Steps.tap(save),
    Steps.gone(noteTitle),
    Steps.see(Steps.text(offlineTitle)),
    Steps.see(Steps.text('Waiting to sync')),
    Steps.webOnly(Steps.see(Steps.text('Keep this tab open')), 'native asks to keep the app open'),
    Steps.shot('notes-offline', { style: dates }),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.text(renamed))), oneDevice),
    Steps.webOnly(Steps.onSecond(Steps.gone(Steps.text(offlineTitle))), oneDevice),
    Steps.offline(false),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.text(offlineTitle))), oneDevice),
    Steps.webOnly(Steps.onSecond(Steps.gone(Steps.text(renamed))), oneDevice),
    Steps.tool(Notes.createNote, { spaceId: 'general', title: agent }),
    Steps.see(Steps.text(agent)),
    Steps.serverHolds(Notes.notesOf, 'general', 'title', [agent, offlineTitle]),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.text(agent))), oneDevice),
    Steps.webOnly(Steps.settled(), poolOfThePage),
    Steps.webOnly(Steps.holds(Notes.noteRecord, 'title', [agent, offlineTitle]), poolOfThePage),
    Steps.gone(Steps.text('Waiting to sync')),
    Steps.webOnly(Steps.accessible('notes open'), axe),
    Steps.webOnly(Steps.onSecond(Steps.accessible('notes open')), oneDevice),
    Steps.shot('notes-open', { style: dates }),
  ],
);
