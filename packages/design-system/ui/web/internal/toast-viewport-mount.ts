import { Effect, Schema } from 'effect';
import { Component, Mount } from 'effect/ui';

/** What the viewport tells its toasts: hover or focus holds their clocks, leaving lets them run. */
export const VIEWPORT_PAUSE = 'toast-viewport-pause';
export const VIEWPORT_RESUME = 'toast-viewport-resume';

/** Radix's hotkey test: a modifier that is down, or a key code that was pressed. */
function pressed(event: KeyboardEvent, key: string) {
  if (key === 'altKey') {
    return event.altKey || event.code === key;
  }
  if (key === 'ctrlKey') {
    return event.ctrlKey || event.code === key;
  }
  if (key === 'metaKey') {
    return event.metaKey || event.code === key;
  }
  if (key === 'shiftKey') {
    return event.shiftKey || event.code === key;
  }
  return event.code === key;
}

const outside = (wrapper: HTMLElement, target: EventTarget | null) =>
  !(target instanceof Node && wrapper.contains(target));

function tabbable(container: HTMLElement) {
  const nodes: HTMLElement[] = [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => {
      if (!(node instanceof HTMLElement)) {
        return NodeFilter.FILTER_SKIP;
      }
      const hiddenInput = node instanceof HTMLInputElement && node.type === 'hidden';
      const disabled = 'disabled' in node && node.disabled === true;
      if (disabled || node.hidden || hiddenInput) {
        return NodeFilter.FILTER_SKIP;
      }
      return node.tabIndex >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    },
  });
  while (walker.nextNode()) {
    if (walker.currentNode instanceof HTMLElement) {
      nodes.push(walker.currentNode);
    }
  }
  return nodes;
}

function focusFirst(candidates: ReadonlyArray<HTMLElement>) {
  const previous = document.activeElement;
  return candidates.some((candidate) => {
    if (candidate === previous) {
      return true;
    }
    candidate.focus();
    return document.activeElement !== previous;
  });
}

/**
 * The viewport's DOM work, as Radix's `ToastViewport` does it: the F8 hotkey,
 * the pause on hover, focus and a blurred window, and the tab order through
 * the toasts with a hidden stop at each end. Whether the viewport is paused is
 * a `data-paused` attribute on its list, so the toasts that mount later can
 * start paused.
 */
export const toastViewportMount = Mount.make(
  'DesignSystemToastViewport',
  { args: { hotkey: Schema.String } },
  (node: unknown, args) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const wrapper = node;
      const hotkey = args.hotkey.split('+').filter((key) => key !== '');
      const list = () => wrapper.querySelector<HTMLElement>(':scope > ol');
      const head = () => {
        const first = wrapper.firstElementChild;
        return first instanceof HTMLElement && first.tagName === 'SPAN' ? first : undefined;
      };
      const tail = () => {
        const last = wrapper.lastElementChild;
        return last instanceof HTMLElement && last.tagName === 'SPAN' && last !== head()
          ? last
          : undefined;
      };

      const onHotkey = (event: KeyboardEvent) => {
        if (hotkey.length !== 0 && hotkey.every((key) => pressed(event, key))) {
          list()?.focus();
        }
      };
      const pause = () => {
        const ol = list();
        if (ol === null || ol.dataset['paused'] === 'true') {
          return;
        }
        ol.dataset['paused'] = 'true';
        ol.dispatchEvent(new CustomEvent(VIEWPORT_PAUSE));
      };
      const resume = () => {
        const ol = list();
        if (ol === null || ol.dataset['paused'] !== 'true') {
          return;
        }
        ol.dataset['paused'] = 'false';
        ol.dispatchEvent(new CustomEvent(VIEWPORT_RESUME));
      };
      const onFocusOut = (event: FocusEvent) => {
        if (outside(wrapper, event.relatedTarget)) {
          resume();
        }
      };
      const onPointerLeave = () => {
        if (!wrapper.contains(document.activeElement)) {
          resume();
        }
      };

      const sorted = (forwards: boolean) => {
        const items = [...(list()?.querySelectorAll<HTMLElement>(':scope > li') ?? [])];
        const candidates = items.map((item) => {
          const own = [item, ...tabbable(item)];
          return forwards ? own : own.toReversed();
        });
        return (forwards ? candidates.toReversed() : candidates).flat();
      };

      const onKeyDown = (event: KeyboardEvent) => {
        const ol = list();
        const meta = event.altKey || event.ctrlKey || event.metaKey;
        if (ol === null || event.key !== 'Tab' || meta) {
          return;
        }
        const backwards = event.shiftKey;
        if (event.target === ol && backwards) {
          head()?.focus();
          return;
        }
        const candidates = sorted(!backwards);
        const active = document.activeElement;
        const index = active instanceof HTMLElement ? candidates.indexOf(active) : -1;
        if (focusFirst(candidates.slice(index + 1))) {
          event.preventDefault();
          return;
        }
        (backwards ? head() : tail())?.focus();
      };

      // Focus that arrives at a hidden stop from outside the viewport goes to the toasts.
      const onFocusIn = (event: FocusEvent) => {
        const ol = list();
        const stop = event.target;
        if (ol === null || !(stop instanceof HTMLElement)) {
          return;
        }
        const isHead = stop === head();
        if ((isHead || stop === tail()) && outside(ol, event.relatedTarget)) {
          focusFirst(sorted(isHead));
        }
      };

      yield* Effect.acquireRelease(
        Effect.sync(() => {
          document.addEventListener('keydown', onHotkey);
          wrapper.addEventListener('focusin', pause);
          wrapper.addEventListener('focusout', onFocusOut);
          wrapper.addEventListener('pointermove', pause);
          wrapper.addEventListener('pointerleave', onPointerLeave);
          wrapper.addEventListener('keydown', onKeyDown);
          wrapper.addEventListener('focusin', onFocusIn);
          window.addEventListener('blur', pause);
          window.addEventListener('focus', resume);
        }),
        () =>
          Effect.sync(() => {
            document.removeEventListener('keydown', onHotkey);
            wrapper.removeEventListener('focusin', pause);
            wrapper.removeEventListener('focusout', onFocusOut);
            wrapper.removeEventListener('pointermove', pause);
            wrapper.removeEventListener('pointerleave', onPointerLeave);
            wrapper.removeEventListener('keydown', onKeyDown);
            wrapper.removeEventListener('focusin', onFocusIn);
            window.removeEventListener('blur', pause);
            window.removeEventListener('focus', resume);
          }),
      );
      return yield* Effect.never;
    }).pipe(Effect.scoped),
);
