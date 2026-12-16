# Billing and checkout journey template

Copy this into `features/<feature>/journeys/billing-and-checkout.journey.ts`.
The same declaration runs on web and compiles for native. Replace each
placeholder with the project's full UI sequence, selectors and literal inputs.
Set `Contract:` to record, command or load names from `contract.json`.
Keep the outcome names from the [core catalog](../../../../../docs/contributing/journeys/core.md).
These sketches are drafts; follow the setup-verification skill's prerequisites
before claiming execution proof.

```ts
/**
 * billing-and-checkout: A member on the free plan upgrades, then cancels.
 * State: draft
 * Contract: <name from contract.json>
 * Actor and platform: the new account on the free plan, web and native
 * Entry: the first screen, then the Upgrade button
 * Prerequisites: the dev servers, and the vendors in test mode
 * Isolation and cleanup: each run makes a new account with a unique address. <how the project deletes it>
 * Core: billing-and-checkout
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Sign up, then tap Upgrade | The checkout shows the paid plan | visible controls used by following steps |
 * | Pay with the declined test card | Checkout refuses the card | `outcome('card-declined')` |
 * | Pay with the test card that succeeds | The paid plan shows | `outcome('plan-upgraded')` |
 * | Move the test clock to a renewal that fails | The account shows the failed renewal | `outcome('renewal-failed')` |
 * | Cancel the plan | The account is on the free plan | `outcome('plan-cancelled')` |
 *
 * Failure condition: a declined card is refused (`card-declined`), and a failed renewal shows (`renewal-failed`).
 * Driver: `mise exec -- bun run journey billing-and-checkout`
 * Evidence: the Playwright list output, and a trace and the axe report in `test-results/journeys/` on failure
 * Limits: <what this journey does not prove>
 */
import { journey } from '@repo/journeys/testing/journey';
import { button, field, fill, open, outcome, tap } from '@repo/journeys/testing/steps';

export const coreJourney = journey('a member on the free plan upgrades, then cancels', [

  // Sign up through the sign-up screens, from the entry.
  open('/'),
  tap(button('Sign up')),
  fill(field('Email'), '<unused address for this run>'),
  fill(field('Password'), '<a strong test password>'),
  tap(button('Create account')),
  outcome('signed-up', { url: '<the first screen after sign-up>', text: '<its heading>' }),

  // The steps of this journey, from the first screen after sign-up.
  tap(button('<the step that leads to card-declined>')),
  outcome('card-declined', { text: 'Your card was declined' }),
  tap(button('<the step that leads to plan-upgraded>')),
  outcome('plan-upgraded', { text: '<the paid plan>' }),
  // Move the payment provider's test clock to the renewal date.
  tap(button('<the step that leads to renewal-failed>')),
  outcome('renewal-failed', { text: 'Update your card' }),
  tap(button('<the step that leads to plan-cancelled>')),
  outcome('plan-cancelled', { text: 'Free plan' }),
]);
```
