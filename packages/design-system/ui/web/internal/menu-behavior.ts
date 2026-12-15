import { Effect, Stream } from 'effect';
import { Mount } from 'effect/ui';

const menuItems = '[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio]';
const isDisabled = (element: HTMLElement) =>
  Object.hasOwn(element.dataset, 'disabled') || element.getAttribute('aria-disabled') === 'true';
/** How long after a navigation key a focus on a disabled item still counts as that key's. */
const keyWindowMs = 400;

/**
 * Radix's menu trigger opens on Enter, Space and ArrowDown only; the kit also
 * opens on ArrowUp, on the last item. This stops that key in the capture phase,
 * before the kit's handler sees it. It listens on the document, since the
 * runtime delegates from its root in the capture phase and the document runs
 * first, and acts for the triggers inside the node it is mounted on.
 */
function blockTriggerArrowUp(node: HTMLElement) {
  const doc = node.ownerDocument;
  const onKeyDown = (event: KeyboardEvent) => {
    const { target } = event;
    if (
      event.key === 'ArrowUp' &&
      target instanceof HTMLElement &&
      Object.hasOwn(target.dataset, 'menuTrigger') &&
      target.getAttribute('aria-expanded') !== 'true' &&
      node.contains(target)
    ) {
      event.stopPropagation();
    }
  };
  doc.addEventListener('keydown', onKeyDown, true);
  return () => doc.removeEventListener('keydown', onKeyDown, true);
}

/**
 * Radix leaves disabled items out of arrow, Home and End navigation; the kit
 * stops on them. When a navigation key lands focus on a disabled item and an
 * enabled one lies further in that direction, the same key goes on from there.
 * When none does, focus goes back to the item it came from, as Radix stays put
 * at the end of a menu that does not loop. It sits on the wrapper around a menu
 * and its submenus.
 */
function skipDisabledItems(node: HTMLElement) {
  let key = '';
  let at = 0;
  const onKeyDown = (event: KeyboardEvent) => {
    ({ key, timeStamp: at } = event);
  };
  const onFocusIn = (event: FocusEvent) => {
    const { target } = event;
    if (
      !(target instanceof HTMLElement) ||
      !target.matches(menuItems) ||
      !isDisabled(target) ||
      event.timeStamp - at > keyWindowMs
    ) {
      return;
    }
    const forward = key === 'ArrowDown' || key === 'Home';
    if (!forward && key !== 'ArrowUp' && key !== 'End') {
      return;
    }
    const menu = target.closest('[role=menu]');
    if (menu === null) {
      return;
    }
    const all = [...menu.querySelectorAll<HTMLElement>(menuItems)].filter(
      (element) => element.closest('[role=menu]') === menu,
    );
    const index = all.indexOf(target);
    const beyond = forward ? all.slice(index + 1) : all.slice(0, index);
    if (beyond.some((element) => !isDisabled(element))) {
      target.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: forward ? 'ArrowDown' : 'ArrowUp',
          bubbles: true,
          cancelable: true,
        }),
      );
      return;
    }
    const previous = event.relatedTarget;
    if (
      previous instanceof HTMLElement &&
      previous.matches(menuItems) &&
      !isDisabled(previous) &&
      previous.closest('[role=menu]') === menu
    ) {
      previous.focus();
    }
  };
  node.addEventListener('keydown', onKeyDown, true);
  node.addEventListener('focusin', onFocusIn);
  return () => {
    node.removeEventListener('keydown', onKeyDown, true);
    node.removeEventListener('focusin', onFocusIn);
  };
}

const behavior = (setup: (node: HTMLElement) => () => void) => (node: unknown) =>
  Stream.callback<never>(() =>
    Effect.gen(function* () {
      if (node instanceof HTMLElement) {
        const cleanup = setup(node);
        yield* Effect.addFinalizer(() => Effect.sync(cleanup));
      }
    }),
  );

/** Mounted on a menu's root: an ArrowUp on its closed trigger does not open it. */
export const menuTriggerKeys = Mount.makeStream(
  'MenuTriggerKeys',
  {},
  behavior(blockTriggerArrowUp),
);

/** Mounted on a menu's content: the arrow keys, Home and End skip disabled items. */
export const menuSkipDisabled = Mount.makeStream(
  'MenuSkipDisabled',
  {},
  behavior(skipDisabledItems),
);
