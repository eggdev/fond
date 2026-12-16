import * as BrowserExit from '@repo/design-system/ui/browser-exit';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

// Remember the last scroll event. By the time a smaller list renders, the browser
// may already have clamped scrollY to fit it. Keep these offsets local to this mount.
export const position = Mount.make(
  'WorkspacePosition',
  { args: { tab: Schema.String, page: Schema.Number, query: Schema.String, open: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement) || !node.ownerDocument.defaultView) {
        return Component.noop;
      }
      const win = node.ownerDocument.defaultView;
      const tabs = new Map<string, number>();
      const beforeSearch = new Map<string, number>();
      let last = args;
      let y = win.scrollY;
      const remember = () => {
        y = win.scrollY;
      };
      win.addEventListener('scroll', remember);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => win.removeEventListener('scroll', remember)),
      );
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          const previous = last;
          last = next;
          let top = y;
          if (previous.tab !== next.tab) {
            tabs.set(previous.tab, y);
            top = tabs.get(next.tab) ?? 0;
          } else if (previous.open && !next.open) {
            top = beforeSearch.get(next.tab) ?? 0;
          } else {
            if (!previous.open && next.open) {
              beforeSearch.set(next.tab, y);
            }
            if (previous.query !== next.query || previous.page !== next.page) {
              top = 0;
              if (previous.query === next.query) {
                node.querySelector<HTMLElement>('.workspace-open')?.focus({ preventScroll: true });
              }
            } else {
              return;
            }
          }
          win.scrollTo({ top, behavior: 'instant' });
          remember();
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

/** Keyboard search and touch search both focus the collection's single field. */
export const search = Mount.make(
  'WorkspaceSearch',
  { args: { open: Schema.Boolean, shortcut: Schema.String } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const field = node.querySelector('input');
      const doc = node.ownerDocument;
      const shortcut = (event: KeyboardEvent) => {
        if (
          event.key !== args.shortcut ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          doc.querySelector('dialog[open]') ||
          (event.target instanceof Element &&
            event.target.closest('input,textarea,[contenteditable]'))
        ) {
          return;
        }
        if (field?.getClientRects().length) {
          event.preventDefault();
          field.focus();
        }
      };
      const clear = (event: MouseEvent) => {
        if (event.target instanceof Element && event.target.closest('.workspace-clear')) {
          field?.focus();
        }
      };
      doc.addEventListener('keydown', shortcut);
      node.addEventListener('click', clear);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          doc.removeEventListener('keydown', shortcut);
          node.removeEventListener('click', clear);
        }),
      );
      let { open } = args;
      if (open) {
        field?.focus();
      }
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (open === next.open) {
            return;
          }
          ({ open } = next);
          if (open) {
            field?.focus();
          } else {
            const workspace = node.closest('.workspace');
            const finder = workspace?.querySelector<HTMLElement>('.workspace-finder');
            const target = finder?.getClientRects().length
              ? finder
              : workspace?.querySelector<HTMLElement>('#workspace-content');
            target?.focus({ preventScroll: true });
          }
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

function drag(panel: HTMLDialogElement, close: () => void, signal: AbortSignal) {
  const bar = panel.querySelector<HTMLElement>('.workspace-bar');
  const grip = panel.querySelector<HTMLElement>('.workspace-grip');
  if (!bar || !grip) {
    return;
  }
  const reset = () => {
    delete panel.dataset['dragging'];
    panel.style.removeProperty('transform');
  };
  let start: { id: number; y: number } | undefined;
  bar.addEventListener(
    'pointerdown',
    (event) => {
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        !grip.getClientRects().length ||
        (event.target instanceof Element && event.target.closest('button,a,input'))
      ) {
        return;
      }
      start = { id: event.pointerId, y: event.clientY };
      bar.setPointerCapture(event.pointerId);
      panel.dataset['dragging'] = '';
    },
    { signal },
  );
  bar.addEventListener(
    'pointermove',
    (event) => {
      if (start?.id === event.pointerId) {
        panel.style.transform = `translateY(${Math.max(0, event.clientY - start.y)}px)`;
      }
    },
    { signal },
  );
  bar.addEventListener(
    'pointerup',
    (event) => {
      if (start?.id !== event.pointerId) {
        return;
      }
      const moved = event.clientY - start.y;
      start = undefined;
      reset();
      if (moved > Math.min(144, panel.offsetHeight / 4)) {
        close();
      }
    },
    { signal },
  );
  bar.addEventListener(
    'lostpointercapture',
    () => {
      start = undefined;
      reset();
    },
    { signal },
  );
}

function focusPanel(node: HTMLDialogElement, menu: boolean) {
  const selector = menu
    ? '.workspace-popover button, .workspace-popover a'
    : '[autofocus], .workspace-reader button';
  const target =
    node.querySelector<HTMLElement>(selector) ??
    node.querySelector<HTMLElement>('.workspace-tools [aria-expanded]') ??
    node.querySelector<HTMLElement>('.workspace-close');
  target?.focus({ preventScroll: true });
}

/** The sheet owns a history entry while it covers the list. A refused close leaves that entry active. */
export const detail = Mount.make(
  'WorkspaceDetail',
  { args: { dirty: Schema.Boolean, title: Schema.String, menu: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLDialogElement)) {
        return Component.noop;
      }
      const win = node.ownerDocument.defaultView;
      if (!win) {
        return Component.noop;
      }
      const { history } = win;
      const abort = new AbortController();
      const { signal } = abort;
      const close = () => node.querySelector<HTMLButtonElement>('.workspace-close')?.click();
      const push = () => history.pushState({ ...history.state, workspaceDetail: true }, '');
      let current = args;
      push();
      if (args.menu) {
        focusPanel(node, true);
      }
      win.addEventListener(
        'popstate',
        () => {
          close();
          win.requestAnimationFrame(() => {
            if (!signal.aborted && !history.state?.workspaceDetail) {
              push();
            }
          });
        },
        { signal },
      );
      const guard = BrowserExit.guardExit(win);
      guard(args.dirty);
      node.addEventListener(
        'click',
        (event) => {
          if (event.target !== node) {
            return;
          }
          const box = node.getBoundingClientRect();
          if (
            event.clientY < box.top ||
            event.clientY > box.bottom ||
            event.clientX < box.left ||
            event.clientX > box.right
          ) {
            close();
          }
        },
        { signal },
      );
      drag(node, close, signal);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          guard(false);
          abort.abort();
          if (history.state?.workspaceDetail) {
            history.back();
          }
        }),
      );
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (current.menu !== next.menu || current.title !== next.title) {
            focusPanel(node, next.menu);
          }
          guard(next.dirty);
          current = next;
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);
