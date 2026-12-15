import { Schema } from 'effect';

import type { Kind } from '@/factory/common';

const nonEmpty = Schema.String.check(Schema.isPattern(/\S/u));
const safeAbsolutePath = Schema.String.check(Schema.isPattern(/^\/[A-Za-z0-9._/@-]+$/u));
const positiveInt = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));

export const runnerKind = {
  id: 'runner',
  path: 'runners/<name>.yaml',
  format: 'yaml',
  schema: Schema.Struct({
    description: nonEmpty.annotate({
      description: 'One line that says what the machine is for.',
    }),
    machine: nonEmpty.annotate({
      description: 'The host name of the machine.',
    }),
    t3_environment: nonEmpty.annotate({
      description: 'The T3 environment id of the machine, or local.',
    }),
    workspace: Schema.Literals(['worktree', 'main_checkout']).annotate({
      description:
        'worktree: each lane gets its own git worktree. main_checkout: agents work in the main checkout, one at a time.',
    }),
    ssh: Schema.optional(
      nonEmpty.annotate({
        description: 'The SSH host alias that reaches the machine.',
      }),
    ),
    setup: Schema.optional(
      Schema.Array(nonEmpty.annotate({ description: 'A shell command.' }))
        .check(Schema.isMinLength(1))
        .annotate({
          description:
            "Shell commands that the machine needs before the project's own setup, in order. The project's setup and check commands are worktree.setup and worktree.check in clutch.yaml.",
        }),
    ),
    native_build: Schema.optional(
      Schema.Struct({
        strategy: Schema.Literals(['eas', 'local-mac']).annotate({
          description: 'eas: build with EAS. local-mac: build on an SSH Mac build host with Xcode.',
        }),
        profile: Schema.optional(
          nonEmpty.annotate({
            description: 'EAS build profile name, such as development-simulator.',
          }),
        ),
        build_volume: Schema.optional(
          safeAbsolutePath.annotate({
            description: 'Volume or path checked for free disk space before a native build.',
          }),
        ),
        min_free_gb: Schema.optional(
          positiveInt.annotate({
            description: 'Minimum free GiB required on the build volume before building.',
          }),
        ),
      }).annotate({
        description: 'Declarative native build routing and disk-space budget for this runner.',
      }),
    ),
    device_host: Schema.optional(
      Schema.Struct({
        kind: Schema.Literals(['simlock', 't3-code', 'local']).annotate({
          description:
            'simlock: shared SimLock simulator pool. t3-code: T3 Code device tools over a device host. local: local simulator or emulator.',
        }),
        min_free_gb: Schema.optional(
          positiveInt.annotate({
            description: 'Minimum free GiB required on the device host to boot a simulator.',
          }),
        ),
      }).annotate({
        description: 'Declarative simulator and emulator lease host for this runner.',
      }),
    ),
  }).annotate({
    title: 'runners/<name>.yaml',
    description: 'A machine that runs agents. The file name, without .yaml, is the runner name.',
  }),
} satisfies Kind;
