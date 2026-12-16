# Daily security agent

A T3 scheduled task runs at 12:00 UTC daily. Follow [the security pass](../../../.agents/skills/audit-codebase/references/security-agent.md), read security alerts, triage private reports privately, and open one fix PR if needed. Skip while a security PR is open. Pre-CI review and GitHub Actions check each PR.

## Detection

Declare `security_agent_loop` waived in `clutch.yaml`: host schedules and credentials are outside repository detection. Repository checks do not inspect host credentials.
