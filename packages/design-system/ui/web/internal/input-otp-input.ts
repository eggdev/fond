import * as InputOtpSelection from '@repo/design-system/ui/input-otp-selection';
import type { OtpCaret } from '@repo/design-system/ui/input-otp-selection';
import * as InputOtpState from '@repo/design-system/ui/input-otp-state';
import { trackBadge } from '@repo/design-system/ui/web/internal/input-otp-badge';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

type Message = typeof InputOtpState.otpMessage.Type;

/**
 * The listeners of the hidden input of a one-time code field, as the
 * `input-otp` library has them:
 *
 * - the document's `selectionchange` rule that keeps one character selected,
 * - the focus rule, the pattern check on typing and the paste handler,
 * - the `--root-height` variable the input's font size follows.
 *
 * The input shows the model's value, not the view's. A render that lags
 * behind the keys would write an old value over the typed characters, so the
 * mount keeps the values it reported until the model returns them. When the
 * model has answered every change and the parent kept its own value, a
 * refused edit shows the old text again.
 *
 * It focuses the input on mount for `autoFocus`, and again each time `error`
 * turns on while `focusOnError` holds.
 */
export const OtpInput = Mount.makeStream(
  'DesignSystemInputOtp',
  {
    args: {
      value: Schema.String,
      maxLength: Schema.Number,
      answered: Schema.Number,
      pattern: Schema.optional(Schema.String),
      pasteTransformer: Schema.optional(InputOtpState.otpTransformer),
      pushPasswordManagerStrategy: Schema.optional(Schema.Literals(['increase-width', 'none'])),
      autoFocus: Schema.optional(Schema.Boolean),
      error: Schema.optional(Schema.Boolean),
      focusOnError: Schema.optional(Schema.Boolean),
    },
  },
  (node: unknown, args, changes) =>
    Stream.callback<Message>((queue) => {
      const offer = (message: Message) => Queue.offerUnsafe(queue, message);
      return Effect.gen(function* () {
        if (!(node instanceof HTMLInputElement)) {
          return;
        }
        const input = node;
        const { ownerDocument: document } = input;
        let current = args;
        if (input.value !== args.value) {
          input.value = args.value;
        }
        const typed: string[] = [];
        const latest = () => typed.at(-1) ?? current.value;
        let reported = args.answered;
        const report = (value: string) => {
          typed.push(value);
          if (typed.length > 64) {
            typed.shift();
          }
          reported++;
          offer(InputOtpState.otpMessage.Changed({ value }));
        };
        const caret = (): OtpCaret => ({
          start: input.selectionStart,
          end: input.selectionEnd,
          direction: input.selectionDirection,
        });
        let previous = caret();
        let shown: string | undefined;
        const show = (start: number | null, end: number | null) => {
          const key = `${start}:${end}`;
          if (key !== shown) {
            shown = key;
            offer(InputOtpState.otpMessage.Selected({ start, end }));
          }
        };
        const onSelectionChange = () => {
          if (document.activeElement !== input) {
            show(null, null);
            return;
          }
          const next = InputOtpSelection.otpSelection(
            caret(),
            input.value,
            current.maxLength,
            previous,
          );
          if (next.select) {
            input.setSelectionRange(next.select.start, next.select.end, next.select.direction);
          }
          show(next.start, next.end);
          previous = { start: next.start, end: next.end, direction: next.direction };
        };
        document.addEventListener('selectionchange', onSelectionChange, { capture: true });

        const badge = trackBadge(
          input,
          () => (current.pushPasswordManagerStrategy ?? 'increase-width') !== 'none',
          offer,
        );
        const updateRootHeight = () => {
          input.parentElement?.parentElement?.style.setProperty(
            '--root-height',
            `${input.clientHeight}px`,
          );
          badge.measure();
        };
        const resizeObserver =
          typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateRootHeight);
        resizeObserver?.observe(input);

        const onInput = () => {
          const raw = input.value;
          if (raw === latest()) {
            return;
          }
          const next = InputOtpSelection.otpEdited(raw, current.maxLength, current.pattern);
          if (next === undefined) {
            input.value = latest();
            return;
          }
          // Cutting or deleting text doesn't fire `selectionchange`.
          if (next.length < latest().length) {
            document.dispatchEvent(new Event('selectionchange'));
          }
          report(next);
        };
        const onFocus = () => {
          const { start, end } = InputOtpSelection.otpFocusRange(input.value, current.maxLength);
          input.setSelectionRange(start, end);
          offer(InputOtpState.otpMessage.Focused({ start, end }));
        };
        const onBlur = () => offer(InputOtpState.otpMessage.Blurred());
        const isIOS = Boolean(window.CSS?.supports?.('-webkit-touch-callout', 'none'));
        const onPaste = (event: ClipboardEvent) => {
          const transform = current.pasteTransformer;
          if (transform === undefined && (!isIOS || !event.clipboardData)) {
            return;
          }
          const text = event.clipboardData?.getData('text/plain') ?? '';
          event.preventDefault();
          const range = { start: input.selectionStart ?? 0, end: input.selectionEnd ?? 0 };
          const next = InputOtpSelection.otpPasted(
            latest(),
            transform === undefined ? text : transform(text),
            range,
            current.maxLength,
            current.pattern,
          );
          if (next === undefined) {
            return;
          }
          input.value = next;
          report(next);
          const from = Math.min(next.length, current.maxLength - 1);
          input.setSelectionRange(from, next.length);
          show(from, next.length);
        };
        input.addEventListener('input', onInput);
        input.addEventListener('focus', onFocus);
        input.addEventListener('blur', onBlur);
        input.addEventListener('paste', onPaste);

        // Mount: set the initial mirror state.
        if (args.autoFocus === true && !input.disabled) {
          input.focus();
        }
        onSelectionChange();
        if (document.activeElement === input) {
          offer(
            InputOtpState.otpMessage.Focused({
              start: input.selectionStart ?? 0,
              end: input.selectionEnd ?? 0,
            }),
          );
          badge.focus();
        }

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            document.removeEventListener('selectionchange', onSelectionChange, { capture: true });
            input.removeEventListener('input', onInput);
            input.removeEventListener('focus', onFocus);
            input.removeEventListener('blur', onBlur);
            input.removeEventListener('paste', onPaste);
            resizeObserver?.disconnect();
            badge.dispose();
          }),
        );
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const before = current;
            current = next;
            if (
              next.error === true &&
              before.error !== true &&
              next.focusOnError === true &&
              !input.disabled &&
              document.activeElement !== input
            ) {
              input.focus();
            }
            if (next.value !== before.value) {
              const index = typed.indexOf(next.value);
              if (index === -1) {
                typed.length = 0;
                if (input.value !== next.value) {
                  input.value = next.value;
                }
              } else {
                typed.splice(0, index + 1);
              }
            }
            if (next.answered >= reported && (typed.length > 0 || input.value !== next.value)) {
              // Every reported change has been answered: the input shows the parent's value.
              typed.length = 0;
              if (input.value !== next.value) {
                input.value = next.value;
              }
            }
            if (next.value === before.value) {
              return;
            }
            // `onComplete`: the value reached `maxLength` from a shorter one.
            if (before.value.length < next.maxLength && next.value.length === next.maxLength) {
              offer(InputOtpState.otpMessage.Completed({ value: next.value }));
            }
            // A value set from outside moves the caret to its end without a `selectionchange`.
            onSelectionChange();
          }),
        ).pipe(Effect.forkScoped);
      });
    }),
);
