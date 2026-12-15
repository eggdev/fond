import * as NavigationDom from '@repo/design-system/ui/web/internal/navigation-dom';
import * as NavigationScope from '@repo/design-system/ui/web/internal/navigation-scope';
import type { NavScope } from '@repo/design-system/ui/web/internal/navigation-scope';

/**
 * Each panel is a Radix `DismissableLayer`: Escape, a press outside and focus
 * leaving the menu close it, and the focus that was inside returns to its
 * trigger. The listeners are on the document.
 */
export function installDismiss(scope: NavScope) {
  const { node, signal, own } = scope;
  const listen = { signal };
  const doc = node.ownerDocument;
  /** Per content: `isFocusInsideReactTreeRef` of its layer. */
  const inside = new WeakMap<Element, boolean>();

  // The item's `handleContentExit`: its panel's stops leave the Tab order.
  const exitTabs = (value: string) => {
    const content = scope.contentOf(value);
    if (content === null) {
      return;
    }
    const candidates = NavigationDom.tabbables(content);
    if (candidates.length > 0) {
      scope.restores.set(value, NavigationDom.removeFromTabOrder(candidates));
    }
  };

  if (scope.args().isRoot) {
    node.addEventListener(
      NavigationScope.ROOT_CONTENT_DISMISS,
      (event) => {
        let content: HTMLElement | null = NavigationDom.closest(event.target, '[data-nm-content]');
        while (content !== null && content.closest('[data-nm-menu]') !== node) {
          content = content.parentElement?.closest<HTMLElement>('[data-nm-content]') ?? null;
        }
        if (content === null) {
          return;
        }
        const value = content.dataset['nmContent'] ?? '';
        scope.setValue('');
        exitTabs(value);
        if (content.contains(document.activeElement)) {
          scope.triggerOf(value)?.focus();
        }
      },
      listen,
    );
  }
  doc.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape') {
        return;
      }
      const open = [
        ...document.querySelectorAll<HTMLElement>('[data-nm-content][data-state=open]'),
      ];
      const highest = open.at(-1);
      if (highest === undefined || !own(highest)) {
        return;
      }
      scope.escapeClosed.add(highest.dataset['nmContent'] ?? '');
      event.preventDefault();
      scope.dismissEvent(highest);
    },
    { signal, capture: true },
  );
  doc.addEventListener(
    'pointerdown',
    (event) => {
      const target = event.target instanceof Node ? event.target : null;
      for (const layer of scope.layers()) {
        if (layer.contains(target) || !scope.args().isRoot) {
          continue;
        }
        const trigger = NavigationDom.closest(target, '[data-nm-trigger]');
        if (trigger !== null && own(trigger)) {
          continue;
        }
        if (own(NavigationDom.closest(target, '[data-nm-viewport]'))) {
          continue;
        }
        scope.dismissEvent(layer);
      }
    },
    { signal, capture: true },
  );
  doc.addEventListener(
    'focusin',
    (event) => {
      for (const layer of scope.layers()) {
        if (event.target instanceof Node && layer.contains(event.target)) {
          inside.set(layer, true);
        }
      }
    },
    { signal, capture: true },
  );
  doc.addEventListener(
    'focusout',
    (event) => {
      for (const layer of scope.layers()) {
        if (event.target instanceof Node && layer.contains(event.target)) {
          inside.set(layer, false);
        }
      }
    },
    { signal, capture: true },
  );
  doc.addEventListener(
    'focusin',
    (event) => {
      const target = event.target instanceof Node ? event.target : null;
      const related = event.relatedTarget instanceof Node ? event.relatedTarget : null;
      const nav = scope.rootNav();
      for (const layer of scope.layers()) {
        if (inside.get(layer) === true) {
          continue;
        }
        exitTabs(layer.dataset['nmContent'] ?? '');
        const movedIntoMenu = nav?.contains(target) ?? false;
        const cameFromMenu = related !== null && (nav?.contains(related) ?? false);
        if (!(movedIntoMenu || !cameFromMenu)) {
          scope.dismissEvent(layer);
        }
      }
    },
    listen,
  );
}
