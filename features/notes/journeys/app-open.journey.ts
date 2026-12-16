/**
 * app-open: Opening the app goes directly to Notes.
 * State: retained
 * Contract: Note, notes/of-space
 * Actor and platform: a visitor, web and native.
 * Entry: the home route /.
 * Isolation and cleanup: the runner owns the browser context or simulator session. No records change.
 * Budget: 20 s
 * Activations: zero. The first screen must be ready to use.
 * Proof: the Notes heading and the available New note action, with a screenshot.
 * Limits: launch only. The list may already contain notes on a public deployment.
 */
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';

export const appOpen = Journey.journey('opening the app goes directly to Notes', [
  Steps.open('/'),
  Steps.see(Steps.heading('Notes', 1)),
  Steps.see(Steps.button('New note')),
  Steps.shot('landing'),
]);
