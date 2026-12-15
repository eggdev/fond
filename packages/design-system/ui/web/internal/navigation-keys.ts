import * as NavigationDom from '@repo/design-system/ui/web/internal/navigation-dom';
import * as NavigationScope from '@repo/design-system/ui/web/internal/navigation-scope';
import type { NavScope } from '@repo/design-system/ui/web/internal/navigation-scope';

/**
 * Radix's keys for a menu: ArrowDown (ArrowRight when vertical) from the open
 * trigger enters its panel, the arrows, Home and End move within a focus
 * group, and Tab leaves a panel through the proxy next to its trigger.
 */
export function installKeys(scope: NavScope) {
  const { node, signal, own } = scope;
  const listen = { signal };
  const focusLater = scope.waiter();

  // handleContentEntry of the item: focus its first, or its last, stop.
  const enter = (value: string, side: 'start' | 'end') => {
    const content = scope.contentOf(value);
    if (content === null) {
      return;
    }
    scope.restores.get(value)?.();
    const candidates = NavigationDom.tabbables(content);
    if (candidates.length > 0) {
      NavigationDom.focusFirst(side === 'start' ? candidates : candidates.toReversed());
    }
  };

  // The trigger of the open panel: ArrowDown (ArrowRight when vertical) enters it.
  const onTrigger = (event: KeyboardEvent, target: HTMLElement): boolean => {
    const trigger = NavigationDom.closest(target, '[data-nm-trigger]');
    if (!own(trigger) || trigger !== target) {
      return false;
    }
    const value = trigger.dataset['nmTrigger'] ?? '';
    const { vertical, rtl } = scope.args();
    let entryKey = 'ArrowDown';
    if (vertical) {
      entryKey = rtl ? 'ArrowLeft' : 'ArrowRight';
    }
    if (scope.value() !== value || event.key !== entryKey) {
      return false;
    }
    enter(value, 'start');
    event.preventDefault();
    return true;
  };

  // An item of a focus group: Home, End and the arrows move to a sibling.
  const onItem = (event: KeyboardEvent, target: HTMLElement) => {
    const item = NavigationDom.closest(target, '[data-radix-collection-item]');
    if (item === null || item !== target) {
      return;
    }
    const group = item.closest<HTMLElement>('[data-nm-group]');
    if (!own(group) || !['Home', 'End', ...NavigationScope.ARROW_KEYS].includes(event.key)) {
      return;
    }
    let candidates = [
      ...group.querySelectorAll<HTMLElement>('[data-radix-collection-item]'),
    ].filter((element) => element.closest('[data-nm-group]') === group);
    const previousKey = scope.args().rtl ? 'ArrowRight' : 'ArrowLeft';
    if ([previousKey, 'ArrowUp', 'End'].includes(event.key)) {
      candidates = candidates.toReversed();
    }
    if (NavigationScope.ARROW_KEYS.includes(event.key)) {
      candidates = candidates.slice(candidates.indexOf(item) + 1);
    }
    focusLater.start(0, () => NavigationDom.focusFirst(candidates));
    event.preventDefault();
  };

  // The layer's own Tab handler: Tab moves within the panel, or leaves it by its proxy.
  const onTab = (event: KeyboardEvent, content: HTMLElement) => {
    const candidates = NavigationDom.tabbables(content);
    const active = document.activeElement;
    const index = active instanceof HTMLElement ? candidates.indexOf(active) : -1;
    const next = event.shiftKey
      ? candidates.slice(0, index).toReversed()
      : candidates.slice(index + 1);
    if (NavigationDom.focusFirst(next)) {
      event.preventDefault();
    } else {
      scope.proxyOf(content.dataset['nmContent'] ?? '')?.focus();
    }
  };

  // The handlers mirror the nested focus groups in Radix's menu.
  node.addEventListener(
    'keydown',
    (event) => {
      if (!(event.target instanceof HTMLElement)) {
        return;
      }
      const { target } = event;
      if (onTrigger(event, target)) {
        return;
      }
      onItem(event, target);
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      // Each layer of this menu around the target.
      for (
        let content = NavigationDom.closest(target, '[data-nm-content]');
        content !== null;
        content = content.parentElement?.closest<HTMLElement>('[data-nm-content]') ?? null
      ) {
        if (own(content)) {
          onTab(event, content);
        }
      }
    },
    listen,
  );
  node.addEventListener(
    'focusin',
    (event) => {
      const proxy = NavigationDom.closest(event.target, '[data-nm-proxy]');
      if (!own(proxy)) {
        return;
      }
      const value = proxy.dataset['nmProxy'] ?? '';
      const previous = event.relatedTarget instanceof Node ? event.relatedTarget : null;
      const wasTrigger = previous !== null && previous === scope.triggerOf(value);
      const fromContent =
        previous !== null && (scope.contentOf(value)?.contains(previous) ?? false);
      if (wasTrigger || !fromContent) {
        enter(value, wasTrigger ? 'start' : 'end');
      }
    },
    listen,
  );
}
