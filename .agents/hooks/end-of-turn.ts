// Stop: run the fast checks. See docs/contributing/harness-engineering.md#agent-hooks.
import { endOfTurn } from '@tools/agent-hooks/end-of-turn';
import * as Payload from '@tools/agent-hooks/payload';

await Payload.runHook((payload, { root }) => endOfTurn(payload, root));
