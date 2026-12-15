# Contact support journey template

Copy this into `features/<feature>/journeys/contact-support.journey.ts`.
The same declaration runs on web and compiles for native. Replace each
placeholder with the project's full UI sequence, selectors and literal inputs.
Set `Contract:` to record, command or load names from `contract.json`.
Keep the outcome names from the [core catalog](../../../../../docs/contributing/journeys/core.md).
These sketches are drafts; follow the setup-verification skill's prerequisites
before claiming execution proof.

```ts
/**
 * contact-support: A member sends a request to support, and support gets it.
 * State: draft
 * Contract: <name from contract.json>
 * Actor and platform: the new account, web and native
 * Entry: the first screen, then the button that opens support
 * Prerequisites: the dev servers, and the vendors in test mode
 * Isolation and cleanup: each run makes a new account with a unique address. <how the project deletes it>
 * Core: contact-support
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Sign up, then open support | The request form shows | visible controls used by following steps |
 * | Send a request | A confirmation shows, and the support tool or inbox gets it | `outcome('support-request-sent')` |
 *
 * Failure condition: a request with no message is refused (`empty-request-refused`).
 * Driver: `mise exec -- bun run journey contact-support`
 * Evidence: the Playwright list output, and a trace and the axe report in `test-results/journeys/` on failure
 * Limits: <what this journey does not prove>
 */
import { journey } from '@repo/journeys/testing/journey';
import { button, field, fill, open, outcome, tap } from '@repo/journeys/testing/steps';

export const coreJourney = journey('a member sends a request to support, and support gets it', [

  // Sign up through the sign-up screens, from the entry.
  open('/'),
  tap(button('Sign up')),
  fill(field('Email'), '<unused address for this run>'),
  fill(field('Password'), '<a strong test password>'),
  tap(button('Create account')),
  outcome('signed-up', { url: '<the first screen after sign-up>', text: '<its heading>' }),

  // The steps of this journey, from the first screen after sign-up.
  tap(button('<the step that leads to empty-request-refused>')),
  outcome('empty-request-refused', { text: 'Enter a message' }),
  tap(button('<the step that leads to support-request-sent>')),
  outcome('support-request-sent', { text: 'We got your request' }),
]);
```
