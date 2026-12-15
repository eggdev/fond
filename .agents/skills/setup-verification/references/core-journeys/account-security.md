# Account security journey template

Copy this into `features/<feature>/journeys/account-security.journey.ts`.
The same declaration runs on web and compiles for native. Replace each
placeholder with the project's full UI sequence, selectors and literal inputs.
Set `Contract:` to record, command or load names from `contract.json`.
Keep the outcome names from the [core catalog](../../../../../docs/contributing/journeys/core.md).
These sketches are drafts; follow the setup-verification skill's prerequisites
before claiming execution proof.

```ts
/**
 * account-security: A member changes their password, and resets a forgotten one.
 * State: draft
 * Contract: <name from contract.json>
 * Actor and platform: the new account, web and native
 * Entry: the first screen, then the button that opens security settings
 * Prerequisites: the dev servers, and the vendors in test mode
 * Isolation and cleanup: each run makes a new account with a unique address. <how the project deletes it>
 * Core: account-security
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Sign up, open security settings and change the password | The new password signs in | `outcome('password-changed')` |
 * | Sign out, and use the reset link in the test inbox | A new password signs in | `outcome('password-reset')` |
 *
 * Failure condition: a wrong current password is refused (`wrong-password-refused`).
 * Driver: `mise exec -- bun run journey account-security`
 * Evidence: the Playwright list output, and a trace and the axe report in `test-results/journeys/` on failure
 * Limits: <what this journey does not prove>
 */
import { journey } from '@repo/journeys/testing/journey';
import { button, field, fill, open, outcome, tap } from '@repo/journeys/testing/steps';

export const coreJourney = journey('a member changes their password, and resets a forgotten one', [

  // Sign up through the sign-up screens, from the entry.
  open('/'),
  tap(button('Sign up')),
  fill(field('Email'), '<unused address for this run>'),
  fill(field('Password'), '<a strong test password>'),
  tap(button('Create account')),
  outcome('signed-up', { url: '<the first screen after sign-up>', text: '<its heading>' }),

  // The steps of this journey, from the first screen after sign-up.
  tap(button('<the step that leads to wrong-password-refused>')),
  outcome('wrong-password-refused', { text: 'Wrong password' }),
  tap(button('<the step that leads to password-changed>')),
  outcome('password-changed', { text: 'Password changed' }),
  tap(button('<the step that leads to password-reset>')),
  outcome('password-reset', { text: 'Welcome' }),
]);
```
