# Roles and access journey template

Copy this into `features/<feature>/journeys/roles-and-access.journey.ts`.
The same declaration runs on web and compiles for native. Replace each
placeholder with the project's full UI sequence, selectors and literal inputs.
Set `Contract:` to record, command or load names from `contract.json`.
Keep the outcome names from the [core catalog](../../../../../docs/contributing/journeys/core.md).
These sketches are drafts; follow the setup-verification skill's prerequisites
before claiming execution proof.

```ts
/**
 * roles-and-access: An owner invites a member, and the member cannot do what their role refuses.
 * State: draft
 * Contract: <name from contract.json>
 * Actor and platform: the new account, and a second new account that it invites, web and native
 * Entry: the first screen, then the button that opens the team
 * Prerequisites: the dev servers, and the vendors in test mode
 * Isolation and cleanup: each run makes a new account with a unique address. <how the project deletes it>
 * Core: roles-and-access
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Sign up, open the team and invite an address | The invitation shows as sent | `outcome('member-invited')` |
 * | Open the invitation in the test inbox, and sign up from it | The member is on the team | `outcome('member-joined')` |
 * | As the member, try an action that their role refuses | The refusal shows, and nothing changes | `outcome('role-refused')` |
 *
 * Failure condition: an action that the role does not allow is refused (`role-refused`).
 * Driver: `mise exec -- bun run journey roles-and-access`
 * Evidence: the Playwright list output, and a trace and the axe report in `test-results/journeys/` on failure
 * Limits: <what this journey does not prove>
 */
import { journey } from '@repo/journeys/testing/journey';
import { button, field, fill, open, outcome, tap } from '@repo/journeys/testing/steps';

export const coreJourney = journey('an owner invites a member, and the member cannot do what their role refuses', [

  // Sign up through the sign-up screens, from the entry.
  open('/'),
  tap(button('Sign up')),
  fill(field('Email'), '<unused address for this run>'),
  fill(field('Password'), '<a strong test password>'),
  tap(button('Create account')),
  outcome('signed-up', { url: '<the first screen after sign-up>', text: '<its heading>' }),

  // The steps of this journey, from the first screen after sign-up.
  tap(button('<the step that leads to member-invited>')),
  outcome('member-invited', { text: 'Invitation sent' }),
  // Open the invitation in a second browser context, as the invited user.
  tap(button('<the step that leads to member-joined>')),
  outcome('member-joined', { text: '<the team name>' }),
  tap(button('<the step that leads to role-refused>')),
  outcome('role-refused', { text: 'You do not have access' }),
]);
```
