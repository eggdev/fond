import { behaviorOf } from '@repo/design-system/ui/web/internal/navigation-behavior';
import { installDismiss } from '@repo/design-system/ui/web/internal/navigation-dismiss';
import { installKeys } from '@repo/design-system/ui/web/internal/navigation-keys';
import * as NavigationMenuModel from '@repo/design-system/ui/web/internal/navigation-menu-model';
import type { NavigationMessage } from '@repo/design-system/ui/web/internal/navigation-menu-model';
import { installPointer } from '@repo/design-system/ui/web/internal/navigation-pointer';
import * as NavigationScope from '@repo/design-system/ui/web/internal/navigation-scope';
import type { NavScope, RootArgs } from '@repo/design-system/ui/web/internal/navigation-scope';
import { Schema } from 'effect';

/**
 * A menu's timers, pointer, keys and dismissal, as `NavigationMenu` (root) or a
 * sub menu (`isRoot: false`), its triggers, links and panels do them in Radix.
 * One instance handles what belongs to its own menu.
 */
export const navigationRoot = behaviorOf<NavigationMessage>()(
  'DesignSystemNavigationRoot',
  {
    value: Schema.String,
    delay: Schema.Number,
    skipDelay: Schema.Number,
    isRoot: Schema.Boolean,
    controlled: Schema.Boolean,
    vertical: Schema.Boolean,
    rtl: Schema.Boolean,
    manual: Schema.Boolean,
    disableToggle: Schema.Boolean,
  },
  ({ args, node, send, waiter }) => {
    let current: RootArgs = args;
    let { value } = args;
    let openDelayed = true;
    const skip = waiter();
    const abort = new AbortController();

    const own = (element: Element | null): element is HTMLElement =>
      element !== null && element.closest('[data-nm-menu]') === node;
    const query = (selector: string): ReadonlyArray<HTMLElement> =>
      [...node.querySelectorAll<HTMLElement>(selector)].filter((element) => own(element));
    const scope: NavScope = {
      node,
      signal: abort.signal,
      args: () => current,
      value: () => value,
      isOpenDelayed: () => openDelayed,
      setValue: (next) => {
        if (next === value) {
          return;
        }
        if (!current.controlled) {
          value = next;
        }
        if (current.isRoot) {
          skip.cancel();
          if (next === '') {
            skip.start(current.skipDelay, () => {
              openDelayed = true;
            });
          } else if (current.skipDelay > 0) {
            openDelayed = false;
          }
        }
        send(NavigationMenuModel.navigationMessage.SetValue({ value: next }));
      },
      send,
      waiter,
      own,
      query,
      contentOf: (id) =>
        query('[data-nm-content]').find((el) => el.dataset['nmContent'] === id) ?? null,
      triggerOf: (id) =>
        query('[data-nm-trigger]').find((el) => el.dataset['nmTrigger'] === id) ?? null,
      proxyOf: (id) => query('[data-nm-proxy]').find((el) => el.dataset['nmProxy'] === id) ?? null,
      rootNav: () => node.closest<HTMLElement>('[data-nm-root]'),
      layers: () => query('[data-nm-content]'),
      clickClosed: new WeakSet(),
      escapeClosed: new Set(),
      restores: new Map(),
      dismissEvent: (target) =>
        target.dispatchEvent(
          new CustomEvent(NavigationScope.ROOT_CONTENT_DISMISS, {
            bubbles: true,
            cancelable: true,
          }),
        ),
    };
    installPointer(scope);
    installKeys(scope);
    installDismiss(scope);

    const cleanup = () => abort.abort();
    cleanup.update = (next: RootArgs) => {
      current = next;
      const { value: nextValue } = next;
      if (nextValue !== value) {
        value = nextValue;
        // A controlled value that moved: the state follows it.
        if (next.controlled) {
          send(NavigationMenuModel.navigationMessage.Synced({ value: nextValue }));
        }
      }
    };
    return cleanup;
  },
  { restart: 'update' },
);
