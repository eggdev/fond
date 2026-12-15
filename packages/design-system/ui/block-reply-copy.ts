import * as CopyState from '@repo/design-system/ui/copy-state';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

/** How long a button says "Copied" before it goes back to "Copy", in milliseconds. */
export const COPIED_MS = 1800;

/**
 * The command that copies a reply. It answers with `done(id)` once the clipboard
 * has the text, and with `done('')` when the clipboard refused it.
 */
export const makeReplyCopy = <M>(name: string, done: (id: string) => M) =>
  Command.make(
    name,
    {
      args: {
        id: Schema.String,
        value: Schema.String,
        writeText: Schema.optional(CopyState.ClipboardWriter),
      },
    },
    ({ id, value, writeText }) =>
      CopyState.DeviceClipboard.pipe(
        Effect.flatMap((platform) => Effect.tryPromise(() => (writeText ?? platform)(value))),
        Effect.match({ onFailure: () => done(''), onSuccess: () => done(id) }),
      ),
  );
