// PreToolUse: a person approves each edit to a guardrail file. See docs/contributing/harness-engineering.md#agent-hooks.
import * as GuardGuardrails from '@tools/agent-hooks/guard-guardrails';
import * as Payload from '@tools/agent-hooks/payload';

await Payload.runHook(GuardGuardrails.guardGuardrails);
