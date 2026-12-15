import * as FileInputState from '@repo/design-system/ui/file-input-state';
import type { Cause } from 'effect';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

type Message = typeof FileInputState.FileMessage.Type;

const sender = (queue: Queue.Queue<Message, Cause.Done>) => (message: Message) =>
  Queue.offerUnsafe(queue, message);

/**
 * The zone's click and keys, its `dragover`, `dragleave` and `drop`, and the
 * hidden input's `change`. A click or Enter or Space on the zone opens the
 * browser's chooser; a drop or a choice adds the files unless the field is
 * disabled. The chooser is cleared after each read, so the same file can be
 * chosen again after it was removed.
 */
export const FileZone = Mount.makeStream(
  'DesignSystemFileInputZone',
  { args: { disabled: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<Message>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const zone: HTMLElement = node;
        let { disabled } = first;
        const send = sender(queue);
        const input = () => zone.querySelector<HTMLInputElement>('input[type=file]');
        const open = () => {
          if (!disabled) {
            input()?.click();
          }
        };
        const onKeyDown = (event: Event) => {
          if (
            event instanceof KeyboardEvent &&
            event.target === zone &&
            (event.key === 'Enter' || event.key === ' ')
          ) {
            event.preventDefault();
            open();
          }
        };
        const onDragOver = (event: Event) => {
          event.preventDefault();
          if (!disabled) {
            send(FileInputState.FileMessage.DraggedOver());
          }
        };
        const onDrop = (event: Event) => {
          event.preventDefault();
          send(FileInputState.FileMessage.DragLeft());
          if (!disabled) {
            const files = event instanceof DragEvent ? [...(event.dataTransfer?.files ?? [])] : [];
            send(FileInputState.FileMessage.Added({ files }));
          }
        };
        const onChange = (event: Event) => {
          const chooser = input();
          if (chooser !== null && event.target === chooser) {
            send(FileInputState.FileMessage.Added({ files: [...(chooser.files ?? [])] }));
            chooser.value = '';
          }
        };
        const listeners: ReadonlyArray<readonly [string, EventListener]> = [
          ['click', open],
          ['keydown', onKeyDown],
          ['dragover', onDragOver],
          ['dragleave', () => send(FileInputState.FileMessage.DragLeft())],
          ['drop', onDrop],
          ['change', onChange],
        ];
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            for (const [name, listener] of listeners) {
              zone.addEventListener(name, listener);
            }
          }),
          () =>
            Effect.sync(() => {
              for (const [name, listener] of listeners) {
                zone.removeEventListener(name, listener);
              }
            }),
        );
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              ({ disabled } = next);
            }),
          ),
        );
      }),
    ),
);
