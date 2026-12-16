# Profile management journey template

Copy this into `features/<feature>/journeys/profile-management.journey.ts`.
The same declaration runs on web and compiles for native. Replace each
placeholder with the project's full UI sequence, selectors and literal inputs.
Set `Contract:` to record, command or load names from `contract.json`.
Keep the outcome names from the [core catalog](../../../../../docs/contributing/journeys/core.md).
These sketches are drafts; follow the setup-verification skill's prerequisites
before claiming execution proof.

```ts
/**
 * profile-management: A member changes their name and email address.
 * State: draft
 * Contract: <name from contract.json>
 * Actor and platform: the new account, web and native
 * Entry: the first screen, then the button that opens the profile
 * Prerequisites: the dev servers, and the vendors in test mode
 * Isolation and cleanup: each run makes a new account with a unique address. <how the project deletes it>
 * Core: profile-management
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Sign up, then open the profile | The profile form shows | visible controls used by following steps |
 * | Change the name, save and reload | The new name shows | `outcome('profile-saved')` |
 * | Change the address, and open the link in the test inbox | The new address shows | `outcome('email-changed')` |
 *
 * Failure condition: a value that the form does not take is refused (`invalid-field-refused`).
 * Driver: `mise exec -- bun run journey profile-management`
 * Evidence: the Playwright list output, and a trace and the axe report in `test-results/journeys/` on failure
 * Limits: <what this journey does not prove>
 */
import { journey } from '@repo/journeys/testing/journey';
import { button, field, fill, open, outcome, tap } from '@repo/journeys/testing/steps';

export const coreJourney = journey('a member changes their name and email address', [

  // Sign up through the sign-up screens, from the entry.
  open('/'),
  tap(button('Sign up')),
  fill(field('Email'), '<unused address for this run>'),
  fill(field('Password'), '<a strong test password>'),
  tap(button('Create account')),
  outcome('signed-up', { url: '<the first screen after sign-up>', text: '<its heading>' }),

  // The steps of this journey, from the first screen after sign-up.
  tap(button('<the step that leads to invalid-field-refused>')),
  outcome('invalid-field-refused', { text: 'Enter a valid name' }),
  tap(button('<the step that leads to profile-saved>')),
  outcome('profile-saved', { text: '<the new name>' }),
  tap(button('<the step that leads to email-changed>')),
  outcome('email-changed', { text: '<the new address>' }),
]);
```
