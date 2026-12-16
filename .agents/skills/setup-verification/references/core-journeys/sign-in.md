# Sign in journey template

Copy this into `features/<feature>/journeys/sign-in.journey.ts`.
The same declaration runs on web and compiles for native. Replace each
placeholder with the project's full UI sequence, selectors and literal inputs.
Set `Contract:` to record, command or load names from `contract.json`.
Keep the outcome names from the [core catalog](../../../../../docs/contributing/journeys/core.md).
These sketches are drafts; follow the setup-verification skill's prerequisites
before claiming execution proof.

```ts
/**
 * sign-in: A member signs out, and signs in again with their new account.
 * State: draft
 * Contract: <name from contract.json>
 * Actor and platform: the new account, web and native
 * Entry: the first screen, then its Sign in button
 * Prerequisites: the dev servers, and the vendors in test mode
 * Isolation and cleanup: each run makes a new account with a unique address. <how the project deletes it>
 * Core: sign-in
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Sign up, then sign out | The first screen shows the Sign in button | `outcome('signed-out')` |
 * | Sign in with the new account | The user is signed in | `outcome('signed-in')` |
 * | Reload the page | The user is still signed in | `outcome('session-kept')` |
 *
 * Failure condition: a wrong password is refused (`wrong-password-refused`).
 * Driver: `mise exec -- bun run journey sign-in`
 * Evidence: the Playwright list output, and a trace and the axe report in `test-results/journeys/` on failure
 * Limits: <what this journey does not prove>
 */
import { journey } from '@repo/journeys/testing/journey';
import { button, field, fill, open, outcome, tap } from '@repo/journeys/testing/steps';

export const coreJourney = journey('a member signs out, and signs in again with their new account', [

  // Sign up through the sign-up screens, from the entry.
  open('/'),
  tap(button('Sign up')),
  fill(field('Email'), '<unused address for this run>'),
  fill(field('Password'), '<a strong test password>'),
  tap(button('Create account')),
  outcome('signed-up', { url: '<the first screen after sign-up>', text: '<its heading>' }),

  // The steps of this journey, from the first screen after sign-up.
  tap(button('Sign out')),
  outcome('signed-out', { url: '/', text: 'Sign in' }),
  // Sign in with a wrong password, then with the right one.
  tap(button('Sign in')),
  fill(field('Email'), '<unused address for this run>'),
  fill(field('Password'), '<a wrong password>'),
  tap(button('Sign in')),
  outcome('wrong-password-refused', { text: '<the refusal, such as Wrong email or password.>' }),
  fill(field('Password'), '<a strong test password>'),
  tap(button('Sign in')),
  outcome('signed-in', { url: '<the first screen after sign-in>', text: '<its heading>' }),
  open('/'),
  outcome('session-kept', { url: '<the first screen after sign-in>', text: '<its heading>' }),
]);
```
