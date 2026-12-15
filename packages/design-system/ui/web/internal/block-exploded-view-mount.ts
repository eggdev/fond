import * as BlockExplodedViewData from '@repo/design-system/ui/block-exploded-view-data';
import * as BlockExplodedViewState from '@repo/design-system/ui/block-exploded-view-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/**
 * Reads the frame's scroll position and updates the scene's CSS custom properties
 * straight onto the stage and layers, emitting `Scrolled` when step or focus changes.
 */
export const explodedSceneMount = Mount.makeStream(
  'BlockExplodedViewScene',
  { args: { requestN: Schema.Number, requestP: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockExplodedViewState.BlockExplodedViewMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const stage = node.querySelector('[data-stage]');
        if (!(stage instanceof HTMLElement)) {
          return;
        }
        const items = [...node.querySelectorAll('[data-layer]')].filter(
          (el): el is HTMLElement => el instanceof HTMLElement,
        );
        const chips = items
          .map((item) => item.querySelector('[data-chip]'))
          .filter((el): el is HTMLElement => el instanceof HTMLElement);
        const labels = items
          .map((item) => item.querySelector('[data-label]'))
          .filter((el): el is HTMLElement => el instanceof HTMLElement);
        let step = -1;
        let focus = -2;
        let lastRequestN = first.requestN;

        const range = () => Math.max(1, node.scrollHeight - node.clientHeight);
        const fraction = () => node.scrollTop / range();

        const paint = () => {
          const scene = BlockExplodedViewData.explodedSceneAt(fraction());
          stage.style.setProperty('--tilt', `${scene.tilt}deg`);
          stage.style.setProperty('--turn', `${scene.turn}deg`);
          stage.style.setProperty('--size', String(scene.size));
          for (const [i, item] of items.entries()) {
            item.style.setProperty('--lift', `${scene.lift[i] ?? 0}rem`);
            item.style.setProperty('--shade', String(scene.shade[i] ?? 1));
            const labelEl = labels[i];
            if (labelEl !== undefined) {
              labelEl.style.setProperty('--label', String(scene.label[i] ?? 0));
            }
            const chipEl = chips[i];
            if (chipEl !== undefined) {
              chipEl.tabIndex = (scene.label[i] ?? 0) > 0.5 ? 0 : -1;
            }
          }
          if (scene.step !== step || scene.focus !== focus) {
            ({ step, focus } = scene);
            Queue.offerUnsafe(
              queue,
              BlockExplodedViewState.BlockExplodedViewMessage.Scrolled({ step, focus }),
            );
          }
        };

        const goTo = (p: number) => {
          const top = BlockExplodedViewData.explodedClamp(p, 0, 1) * range();
          const reduce =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          node.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
        };

        const onKey = (event: KeyboardEvent) => {
          if (!(event.target instanceof HTMLElement)) {
            return;
          }
          const i = chips.indexOf(event.target);
          if (i === -1 || event.altKey || event.ctrlKey || event.metaKey) {
            return;
          }
          let next = -1;
          if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
            next = Math.min(chips.length - 1, i + 1);
          } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
            next = Math.max(0, i - 1);
          } else if (event.key === 'Home') {
            next = 0;
          } else if (event.key === 'End') {
            next = chips.length - 1;
          } else if (event.key === 'Enter' || event.key === ' ') {
            next = i;
          }
          if (next < 0) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          const chip = chips[next];
          const at = BlockExplodedViewData.LAYER_AT[next];
          if (chip !== undefined) {
            chip.tabIndex = 0;
            chip.focus({ preventScroll: true });
          }
          if (at !== undefined) {
            goTo(at);
          }
        };

        const onFocusIn = (event: FocusEvent) => {
          if (!(event.target instanceof HTMLElement)) {
            return;
          }
          const i = chips.indexOf(event.target);
          if (i === -1) {
            return;
          }
          const now = BlockExplodedViewData.explodedSceneAt(fraction());
          const at = BlockExplodedViewData.LAYER_AT[i];
          if (at !== undefined && (i === 0 ? (now.label[0] ?? 0) < 0.5 : now.focus !== i)) {
            goTo(at);
          }
        };

        const abort = new AbortController();
        const listen = { signal: abort.signal };
        node.addEventListener('scroll', paint, { passive: true, signal: abort.signal });
        node.addEventListener('keydown', onKey, listen);
        node.addEventListener('focusin', onFocusIn, listen);
        paint();

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            if (next.requestN !== lastRequestN) {
              lastRequestN = next.requestN;
              goTo(next.requestP);
            }
          }),
        );
      }),
    ),
);

/** Focuses `selector` whenever `token` increments. */
export const explodedFocusWhen = Mount.make(
  'BlockExplodedViewFocusWhen',
  { args: { token: Schema.Number, selector: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      let lastToken = first.token;
      const focusEl = (token: number, selector: string) => {
        if (token === lastToken || selector === '') {
          return;
        }
        lastToken = token;
        const el = node.querySelector(selector);
        if (el instanceof HTMLElement) {
          el.focus({ preventScroll: true });
        }
      };
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => focusEl(next.token, next.selector)),
      );
    }).pipe(Effect.as(Component.noop)),
);
