# Review tooling and runtime

Clutch is the maintained source of shared review tooling. Repositories
choose a reviewed template revision for initial installation, then setup-verification
authors their own committed verify skill and journey map. The template's own
verify is excluded from distribution because it proves the template, not its consumer.

## Ownership

The receiving team owns installed files and project-specific verification.
[Runtime integration](../../../packages/runtime/README.md#integration-boundary)
distinguishes queue guarantees from host enforcement. Passing a fixture does
not prove driver-enforced admission or physical cleanup.

Use the [verification tool](../../../tools/verification/verify.py) for scoped
local receipts and the [device host](../setup/native.md#the-device-pool) for
native proof. The Python runner is not a sandbox or resident supervisor.

## Installation and updates

The initial installer can bring tooling into a committed target checkout. It
hands off to kickoff and setup-verification. Inspect the proposed diff and keep
project-specific verification and product configuration under project ownership.

There is no update synchronization engine, managed-file lineage, review-only
sync command or scheduled upgrade PR. For an upgrade, select a reviewed upstream
revision, compare the relevant capabilities and apply changes in the receiving
project's normal branch and review process. Run that project's own verification.

`clutch.files.yaml` is the initial install recipe. Its path classifications do
not grant continuing ownership of a receiving project's files. Reusable doctor
workflows take the explicit Clutch revision chosen by the receiving team rather
than finding a new release automatically.
