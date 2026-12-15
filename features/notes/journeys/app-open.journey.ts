/**
 * app-open: Opening the app shows its landing page.
 * State: retained
 * Contract: Note
 * Actor and platform: a visitor, web and native.
 * Entry: the home route /.
 * Isolation and cleanup: the runner owns the browser context or simulator session; no records are changed.
 * Budget: 20 s
 * Proof: the landing heading and Open notes link are visible, with a screenshot.
 * Limits: launch only; no navigation, mutations or sync behavior is proved.
 */
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';

export const appOpen = Journey.journey('opening the app shows the landing page', [
  Steps.open('/'),
  Steps.see(Steps.heading('Clutch', 1)),
  Steps.see(Steps.link('Open notes')),
  Steps.shot('landing'),
]);
