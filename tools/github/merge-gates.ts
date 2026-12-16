import type { PrStatus } from '@tools/github/status';

/**
 * The gates that `pr merge` names on their own, before its general "not
 * ready" refusal: the screens and the direction of a user-visible change.
 * Neither the owner's word nor the judge lifts them.
 */

/**
 * Refuses the PR when its screens gate or its proposals gate refuses, and
 * prints the notice of each observed gate.
 */
export function visibleChangeGates(status: PrStatus) {
  const gates = [status.screens, status.proposals];
  const refusal = gates.find((gate) => gate.refuse)?.refuse;
  if (refusal) {
    throw new Error(refusal);
  }
  for (const gate of gates) {
    if (gate.notice) {
      console.log(gate.notice);
    }
  }
}
