import * as IxScrollSpyState from '@repo/design-system/ui/ix-scroll-spy-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function findById(id: string): HTMLElement | null {
  if (id === '' || typeof document === 'undefined') {
    return null;
  }
  const escaped =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(id)
      : id.replaceAll(/[^\w-]/gu, String.raw`\$&`);
  const found = document.querySelector(`#${escaped}`);
  return found instanceof HTMLElement ? found : null;
}

export const watchScrollSpy = Mount.makeStream(
  'IxScrollSpyWatch',
  { args: { ids: Schema.Array(Schema.String), offset: Schema.Number, rootId: Schema.String } },
  (node: unknown, args) =>
    Stream.callback<typeof IxScrollSpyState.ixScrollSpyMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          if (!(node instanceof HTMLElement) || typeof document === 'undefined') {
            return null;
          }
          const ids = [...args.ids];
          const { offset, rootId } = args;
          const rootOf = () => findById(rootId);
          let frame = 0;
          let lock: string | null = null;
          let lockTimer: ReturnType<typeof setTimeout> | null = null;
          let reported = ids[0] ?? '';

          const measure = () => {
            if (ids.length === 0) {
              return '';
            }
            const container = rootOf();
            const viewport = container ? container.clientHeight : window.innerHeight;
            const scrollTop = container ? container.scrollTop : window.scrollY;
            const maxScroll = container
              ? container.scrollHeight - container.clientHeight
              : document.documentElement.scrollHeight - window.innerHeight;
            const containerTop = container ? container.getBoundingClientRect().top : 0;
            const line = IxScrollSpyState.ixScrollSpyReadingLine(
              containerTop,
              viewport,
              scrollTop,
              maxScroll,
              offset,
            );
            const entries: { id: string; top: number }[] = [];
            for (const id of ids) {
              const target = findById(id);
              if (target) {
                entries.push({ id, top: target.getBoundingClientRect().top });
              }
            }
            const atEnd = container
              ? container.scrollTop + container.clientHeight >= container.scrollHeight - 2
              : window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
            return IxScrollSpyState.ixScrollSpyActiveSection(entries, line, atEnd);
          };

          const release = () => {
            lock = null;
            if (lockTimer !== null) {
              clearTimeout(lockTimer);
              lockTimer = null;
            }
          };

          const setActive = (id: string) => {
            if (reported === id) {
              return;
            }
            reported = id;
            Queue.offerUnsafe(queue, IxScrollSpyState.ixScrollSpyMessage.Active({ id }));
          };

          const sync = () => {
            if (frame !== 0) {
              return;
            }
            frame = requestAnimationFrame(() => {
              frame = 0;
              const next = measure();
              if (next === '') {
                return;
              }
              if (lock !== null) {
                if (lock === next) {
                  release();
                }
                return;
              }
              setActive(next);
            });
          };

          const scrollToSection = (id: string) => {
            const target = findById(id);
            if (!target) {
              return;
            }
            lock = id;
            setActive(id);
            const container = rootOf();
            const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
            const rect = target.getBoundingClientRect();
            const viewport = container ? container.clientHeight : window.innerHeight;
            const maxScroll = container
              ? Math.max(0, container.scrollHeight - container.clientHeight)
              : Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            const sectionOffsetTop = container
              ? rect.top - container.getBoundingClientRect().top + container.scrollTop
              : rect.top + window.scrollY;
            const top = IxScrollSpyState.ixScrollSpyScrollTarget(
              sectionOffsetTop,
              viewport,
              maxScroll,
              offset,
            );
            if (container) {
              container.scrollTo({ top, behavior });
            } else {
              window.scrollTo({ top, behavior });
            }
            if (!target.hasAttribute('tabindex')) {
              target.setAttribute('tabindex', '-1');
            }
            target.focus({ preventScroll: true });
            if (lockTimer !== null) {
              clearTimeout(lockTimer);
            }
            lockTimer = setTimeout(() => {
              lock = null;
              lockTimer = null;
              sync();
            }, IxScrollSpyState.IX_SCROLL_SPY_RELEASE_MS);
          };

          const onClick = (event: MouseEvent) => {
            const link =
              event.target instanceof Element ? event.target.closest("a[href^='#']") : null;
            if (!link || !node.contains(link)) {
              return;
            }
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
              return;
            }
            const id = (link.getAttribute('href') ?? '').slice(1);
            if (!ids.includes(id)) {
              return;
            }
            event.preventDefault();
            scrollToSection(id);
          };

          const container = rootOf();
          const scroller: EventTarget = container ?? window;
          const abandon = () => {
            if (lock !== null) {
              release();
            }
          };
          node.addEventListener('click', onClick);
          scroller.addEventListener('scroll', sync, { passive: true });
          window.addEventListener('resize', sync);
          window.addEventListener('wheel', abandon, { passive: true });
          window.addEventListener('touchstart', abandon, { passive: true });
          const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null;
          if (observer) {
            observer.observe(container ?? document.documentElement);
            for (const id of ids) {
              const target = findById(id);
              if (target) {
                observer.observe(target);
              }
            }
          }
          Queue.offerUnsafe(queue, IxScrollSpyState.ixScrollSpyMessage.Started());
          sync();
          return () => {
            node.removeEventListener('click', onClick);
            scroller.removeEventListener('scroll', sync);
            window.removeEventListener('resize', sync);
            window.removeEventListener('wheel', abandon);
            window.removeEventListener('touchstart', abandon);
            observer?.disconnect();
            if (frame !== 0) {
              cancelAnimationFrame(frame);
            }
            if (lockTimer !== null) {
              clearTimeout(lockTimer);
            }
          };
        }),
        (cleanup) => Effect.sync(() => cleanup?.()),
      ),
    ),
);

export const keepChipInView = Mount.make(
  'IxScrollSpyKeepChip',
  { args: { index: Schema.Number } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const run = (index: number) => {
        const chip = node.children[index];
        if (!(chip instanceof HTMLElement)) {
          return;
        }
        const listRect = node.getBoundingClientRect();
        const chipRect = chip.getBoundingClientRect();
        let delta = 0;
        if (chipRect.left < listRect.left) {
          delta = chipRect.left - listRect.left;
        } else if (chipRect.right > listRect.right) {
          delta = chipRect.right - listRect.right;
        }
        if (Math.abs(delta) < 1) {
          return;
        }
        node.scrollTo({
          left: node.scrollLeft + delta,
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      };
      run(args.index);
      let lastIndex = args.index;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.index !== lastIndex) {
            run(next.index);
            lastIndex = next.index;
          }
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);
