import type { Waiter } from '@repo/design-system/ui/web/internal/navigation-behavior';
import type { NavigationMessage } from '@repo/design-system/ui/web/internal/navigation-menu-model';

/** What the root behavior is given by the view. */
export type RootArgs = {
  readonly value: string;
  readonly delay: number;
  readonly skipDelay: number;
  readonly isRoot: boolean;
  readonly controlled: boolean;
  readonly vertical: boolean;
  readonly rtl: boolean;
  readonly manual: boolean;
  readonly disableToggle: boolean;
};

/**
 * What the pointer, key and dismissal handlers of one menu share. A sub menu
 * sits inside a panel of the root, so every handler first asks whether an
 * element belongs to its own menu: its closest `[data-nm-menu]`.
 */
export type NavScope = {
  readonly node: HTMLElement;
  readonly signal: AbortSignal;
  readonly args: () => RootArgs;
  readonly value: () => string;
  /** Whether the next hover waits `delay`: false for `skipDelay` after a panel opens. */
  readonly isOpenDelayed: () => boolean;
  /** Sends `SetValue` and runs the skip-delay bookkeeping of the root. */
  readonly setValue: (value: string) => void;
  readonly send: (message: NavigationMessage) => void;
  readonly waiter: () => Waiter;
  readonly own: (element: Element | null) => element is HTMLElement;
  readonly query: (selector: string) => ReadonlyArray<HTMLElement>;
  readonly contentOf: (value: string) => HTMLElement | null;
  readonly triggerOf: (value: string) => HTMLElement | null;
  readonly proxyOf: (value: string) => HTMLElement | null;
  readonly rootNav: () => HTMLElement | null;
  readonly layers: () => ReadonlyArray<HTMLElement>;
  /** Triggers whose open state came from a press. */
  readonly clickClosed: WeakSet<Element>;
  /** Values whose panel Escape closed. */
  readonly escapeClosed: Set<string>;
  /** The item's `restoreContentTabOrderRef`, by value. */
  readonly restores: Map<string, () => void>;
  readonly dismissEvent: (target: Element) => void;
};

export const ROOT_CONTENT_DISMISS = 'navigationMenu.rootContentDismiss';
export const ARROW_KEYS = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'];
