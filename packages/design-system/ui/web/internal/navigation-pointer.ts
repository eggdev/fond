import * as NavigationDom from '@repo/design-system/ui/web/internal/navigation-dom';
import type { NavScope } from '@repo/design-system/ui/web/internal/navigation-scope';

/**
 * Radix's trigger and viewport pointer handling: the delay before the first
 * panel opens, panels that switch at once while one is open, the delay before
 * a panel closes, and a press on a trigger.
 */
const mouse = (event: PointerEvent) => event.pointerType === 'mouse';

export function installPointer(scope: NavScope) {
  const { node, signal, own } = scope;
  const listen = { signal };
  const open = scope.waiter();
  const close = scope.waiter();
  const moved = new WeakSet<Element>();

  const startCloseTimer = () => close.start(150, () => scope.setValue(''));
  const handleOpen = (value: string) => {
    close.cancel();
    scope.setValue(value);
  };
  const handleDelayedOpen = (value: string) => {
    if (scope.value() === value) {
      close.cancel();
      return;
    }
    open.start(scope.args().delay, () => {
      close.cancel();
      scope.setValue(value);
    });
  };
  const triggerEnter = (value: string) => {
    const args = scope.args();
    if (args.manual) {
      return;
    }
    if (!args.isRoot) {
      scope.setValue(value);
      return;
    }
    open.cancel();
    if (scope.isOpenDelayed()) {
      handleDelayedOpen(value);
    } else {
      handleOpen(value);
    }
  };
  const triggerLeave = () => {
    const args = scope.args();
    if (args.manual || !args.isRoot) {
      return;
    }
    open.cancel();
    startCloseTimer();
  };
  const contentEnter = () => {
    const args = scope.args();
    if (!args.manual && args.isRoot) {
      close.cancel();
    }
  };
  const contentLeave = () => {
    const args = scope.args();
    if (!args.manual && args.isRoot) {
      startCloseTimer();
    }
  };

  node.addEventListener(
    'pointerover',
    (event) => {
      const trigger = NavigationDom.closest(event.target, '[data-nm-trigger]');
      if (
        own(trigger) &&
        !trigger.contains(event.relatedTarget instanceof Node ? event.relatedTarget : null)
      ) {
        scope.clickClosed.delete(trigger);
        scope.escapeClosed.delete(trigger.dataset['nmTrigger'] ?? '');
      }
      const viewport = NavigationDom.closest(event.target, '[data-nm-viewport]');
      if (
        own(viewport) &&
        !viewport.contains(event.relatedTarget instanceof Node ? event.relatedTarget : null)
      ) {
        contentEnter();
      }
    },
    listen,
  );
  node.addEventListener(
    'pointermove',
    (event) => {
      if (!mouse(event)) {
        return;
      }
      const trigger = NavigationDom.closest(event.target, '[data-nm-trigger]');
      if (!own(trigger)) {
        return;
      }
      const value = trigger.dataset['nmTrigger'] ?? '';
      if (scope.clickClosed.has(trigger) || scope.escapeClosed.has(value) || moved.has(trigger)) {
        return;
      }
      triggerEnter(value);
      moved.add(trigger);
    },
    listen,
  );
  node.addEventListener(
    'pointerout',
    (event) => {
      if (!mouse(event)) {
        return;
      }
      const trigger = NavigationDom.closest(event.target, '[data-nm-trigger]');
      if (
        own(trigger) &&
        !trigger.contains(event.relatedTarget instanceof Node ? event.relatedTarget : null)
      ) {
        triggerLeave();
        moved.delete(trigger);
      }
      const viewport = NavigationDom.closest(event.target, '[data-nm-viewport]');
      if (
        own(viewport) &&
        !viewport.contains(event.relatedTarget instanceof Node ? event.relatedTarget : null)
      ) {
        contentLeave();
      }
    },
    listen,
  );
  node.addEventListener(
    'click',
    (event) => {
      const trigger = NavigationDom.closest(event.target, '[data-nm-trigger]');
      if (own(trigger)) {
        const value = trigger.dataset['nmTrigger'] ?? '';
        const isOpen = scope.value() === value;
        const args = scope.args();
        if (args.isRoot) {
          scope.setValue(isOpen ? '' : value);
        } else {
          scope.setValue(args.disableToggle || !isOpen ? value : '');
        }
        if (isOpen) {
          scope.clickClosed.add(trigger);
        } else {
          scope.clickClosed.delete(trigger);
        }
        return;
      }
      const link = NavigationDom.closest(event.target, '[data-nm-link]');
      if (own(link) && !event.metaKey && event.target instanceof Element) {
        scope.dismissEvent(event.target);
      }
    },
    listen,
  );
}
