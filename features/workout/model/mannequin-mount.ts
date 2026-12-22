import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

export const audioCoachMount = Mount.make(
  'WorkoutAudioCoach',
  {
    args: {
      cueKey: Schema.String,
      text: Schema.String,
      enabled: Schema.Boolean,
    },
  },
  (node: unknown, initialArgs, changes) =>
    Effect.gen(function* () {
      const win = node instanceof HTMLElement ? node.ownerDocument.defaultView : null;
      let lastKey = '';

      const speak = (next: {
        readonly cueKey: string;
        readonly text: string;
        readonly enabled: boolean;
      }) => {
        if (!next.enabled || !next.text || next.cueKey === lastKey) {
          return;
        }
        lastKey = next.cueKey;
        if (
          !win ||
          !('speechSynthesis' in win) ||
          typeof win.SpeechSynthesisUtterance !== 'function'
        ) {
          return;
        }
        try {
          win.speechSynthesis.cancel();
          const utterance = new win.SpeechSynthesisUtterance(next.text);
          utterance.rate = 1.02;
          win.speechSynthesis.speak(utterance);
        } catch {
          // Headless browsers or muted environments silently skip speech output.
        }
      };

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          if (win && 'speechSynthesis' in win) {
            try {
              win.speechSynthesis.cancel();
            } catch {
              // Ignore cleanup errors on unsupported hosts.
            }
          }
        }),
      );

      speak(initialArgs);

      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (!next.enabled && win && 'speechSynthesis' in win) {
            try {
              win.speechSynthesis.cancel();
            } catch {
              // Ignore cancel errors when muting.
            }
          }
          speak(next);
        }),
      );

      return Component.noop;
    }).pipe(Effect.scoped),
);

// These screens share a route, so browser navigation cannot reset the scroll position.
export const revealView = Mount.make(
  'WorkoutRevealView',
  { args: { mode: Schema.String } },
  (node: unknown, _args, changes) =>
    Stream.runForEach(changes, () =>
      Effect.sync(() => {
        if (node instanceof HTMLElement) {
          node.scrollIntoView({ block: 'start', behavior: 'instant' });
          node.focus({ preventScroll: true });
        }
      }),
    ).pipe(Effect.as(Component.noop)),
);
