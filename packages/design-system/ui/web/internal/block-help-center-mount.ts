import * as BlockHelpCenterState from '@repo/design-system/ui/block-help-center-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

export const SCROLLER_ID = 'help-center-scroll';

/** Moves focus to `[data-focus="<target>"]` when `seq` changes. */
export const helpCenterFocus = Mount.make(
  'BlockHelpCenterFocus',
  { args: { seq: Schema.Number, target: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.sync(() => {
      if (node instanceof HTMLElement) {
        node.dataset['focusSeq'] = String(first.seq);
      }
    }).pipe(
      Effect.andThen(
        Stream.runForEach(changes, (args) =>
          Effect.sync(() => {
            if (!(node instanceof HTMLElement)) {
              return;
            }
            const seen = Number(node.dataset['focusSeq'] ?? '0');
            if (args.seq === seen) {
              return;
            }
            node.dataset['focusSeq'] = String(args.seq);
            if (args.target === '') {
              return;
            }
            requestAnimationFrame(() => {
              for (const item of node.querySelectorAll<HTMLElement>('[data-focus]')) {
                if (item.dataset['focus'] === args.target) {
                  item.focus();
                  return;
                }
              }
            });
          }),
        ),
      ),
      Effect.as(Component.noop),
    ),
);

/** Resets scrollTop to 0 whenever `view` changes. */
export const helpCenterScrollTop = Mount.make(
  'BlockHelpCenterScrollTop',
  { args: { view: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.sync(() => {
      if (node instanceof HTMLElement) {
        node.dataset['scrollView'] = first.view;
      }
    }).pipe(
      Effect.andThen(
        Stream.runForEach(changes, (args) =>
          Effect.sync(() => {
            if (node instanceof HTMLElement && node.dataset['scrollView'] !== args.view) {
              node.dataset['scrollView'] = args.view;
              node.scrollTop = 0;
            }
          }),
        ),
      ),
      Effect.as(Component.noop),
    ),
);

/** Article section scroll spy and outline jump handler. */
export const helpCenterSpy = Mount.makeStream(
  'BlockHelpCenterSpy',
  { args: { ids: Schema.String, jumpSeq: Schema.Number, jumpId: Schema.String } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockHelpCenterState.BlockHelpCenterMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const ids = first.ids.split('\n');
        const root = document.querySelector(`#${SCROLLER_ID}`);
        const visible = new Set<string>();
        let last = '';
        let locked = false;
        let { jumpSeq } = first;

        const report = (id: string | undefined) => {
          if (id === undefined || id === last) {
            return;
          }
          last = id;
          Queue.offerUnsafe(queue, BlockHelpCenterState.BlockHelpCenterMessage.Spied({ id }));
        };

        const pick = () => {
          if (locked) {
            return;
          }
          if (
            root !== null &&
            root.scrollTop + root.clientHeight >= root.scrollHeight - 2 &&
            root.scrollTop > 0
          ) {
            report(ids.at(-1));
            return;
          }
          report(ids.find((id) => visible.has(id)));
        };

        const observer =
          typeof IntersectionObserver === 'undefined'
            ? null
            : new IntersectionObserver(
                (entries) => {
                  for (const entry of entries) {
                    const el = entry.target;
                    const id = el instanceof HTMLElement ? (el.dataset['sectionId'] ?? '') : '';
                    if (entry.isIntersecting) {
                      visible.add(id);
                    } else {
                      visible.delete(id);
                    }
                  }
                  pick();
                },
                { root, rootMargin: '0px 0px -66% 0px', threshold: [0, 1] },
              );

        if (observer !== null) {
          for (const el of node.querySelectorAll<HTMLElement>('[data-section-id]')) {
            observer.observe(el);
          }
        }
        const abort = new AbortController();
        const listen = { passive: true, signal: abort.signal } as const;
        root?.addEventListener('scroll', pick, listen);
        const release = (event: Event) => {
          if (event.type === 'pointerdown' && event.target !== root) {
            return;
          }
          locked = false;
          pick();
        };
        for (const name of ['wheel', 'touchstart', 'pointerdown'] as const) {
          root?.addEventListener(name, release, listen);
        }

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            observer?.disconnect();
            abort.abort();
          }),
        );

        yield* Stream.runForEach(changes, ({ jumpId, jumpSeq: nextSeq }) =>
          Effect.sync(() => {
            if (nextSeq === jumpSeq) {
              return;
            }
            jumpSeq = nextSeq;
            last = jumpId;
            locked = true;
            const reduce =
              typeof window !== 'undefined' &&
              window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            node
              .querySelector<HTMLElement>(`[data-section-id="${jumpId}"]`)
              ?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
          }),
        );
      }),
    ),
);
