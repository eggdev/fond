import * as InputOtpState from '@repo/design-system/ui/input-otp-state';

/*
 * The password-manager badge of a one-time code field, as the `input-otp`
 * library tracks it. A password manager draws a badge at the right edge of an
 * input it fills. When one does, and 40 px are free to the right of the
 * container, the field grows by 40 px and clips the input back, so the badge
 * sits outside the slots. The library finds the badge with timers; here an
 * observer of the page finds it, and a resize of the field or the window
 * measures the free space again.
 */
const badgeMarginRight = 18;
const badgeGutter = 40;
/** The elements that LastPass, 1Password, Dashlane and Bitwarden add to a page. */
const passwordManagers = [
  '[data-lastpass-icon-root]',
  'com-1password-button',
  '[data-dashlanecreated]',
  '[style$="2147483647 !important;"]',
].join(',');

/** The free space between the container's right edge and the nearest box that clips what overflows to the right. */
function availableSpace(container: HTMLElement): number {
  const containerRight = container.getBoundingClientRect().right;
  let element: HTMLElement | null = container;
  while (element) {
    if (getComputedStyle(element).overflowX !== 'visible') {
      const rect = element.getBoundingClientRect();
      return rect.left + element.clientLeft + element.clientWidth - containerRight;
    }
    element = element.parentElement;
  }
  return container.ownerDocument.documentElement.clientWidth - containerRight;
}

type Message = typeof InputOtpState.otpMessage.Type;

/**
 * Starts tracking for `input`. `enabled` says whether the field makes room for a badge
 * (strategy `increase-width`), and `offer` sends the messages that say so.
 */
export function trackBadge(
  input: HTMLInputElement,
  enabled: () => boolean,
  offer: (message: Message) => void,
) {
  const { ownerDocument: document } = input;
  const containerOf = () => input.closest<HTMLElement>('[data-input-otp-container]');
  const hasSpace = () => {
    const container = containerOf();
    return container !== null && availableSpace(container) >= badgeGutter;
  };
  let found = false;
  let space: boolean | undefined;
  const measure = () => {
    if (!enabled()) {
      return;
    }
    const next = hasSpace();
    if (next !== space) {
      space = next;
      offer(InputOtpState.otpMessage.BadgeSpace({ space: next }));
    }
  };
  const look = () => {
    const container = containerOf();
    if (container === null || found || !enabled() || document.activeElement !== input) {
      return;
    }
    const rect = container.getBoundingClientRect();
    const x = rect.left + container.offsetWidth - badgeMarginRight;
    const y = rect.top + container.offsetHeight / 2;
    if (
      document.querySelectorAll(passwordManagers).length === 0 &&
      document.elementFromPoint(x, y) === container
    ) {
      return;
    }
    found = true;
    space = hasSpace();
    offer(InputOtpState.otpMessage.BadgeFound({ space }));
  };
  const watcher = new MutationObserver(look);
  const onFocus = () => {
    measure();
    look();
    if (!found && enabled()) {
      watcher.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style'],
      });
    }
  };
  const onBlur = () => watcher.disconnect();
  input.addEventListener('focus', onFocus);
  input.addEventListener('blur', onBlur);
  window.addEventListener('resize', measure);
  return {
    measure,
    focus: onFocus,
    dispose: () => {
      watcher.disconnect();
      input.removeEventListener('focus', onFocus);
      input.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', measure);
    },
  };
}
