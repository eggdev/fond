/**
 * The options of the shadcn toast (a Radix toast), shared by both hosts. There
 * is no JSX to hold an element, so wherever the original takes a node (`title`,
 * `description`, `action`) a caller gives a string or a view function of the
 * host's `h`; `action` is also either a description of the action button or a
 * view function that gets the toast's parts.
 */
export type ToastSwipeDirection = 'up' | 'down' | 'left' | 'right';
export type ToastVariant = 'default' | 'destructive';
/**
 * What a toast reports, as Sonner types it: each tone draws its icon before
 * the text. `error` is announced at once; `loading` spins and never closes
 * by itself until it is updated.
 */
export type ToastTone = 'success' | 'info' | 'warning' | 'error' | 'loading';
/** Where the Toaster stacks its toasts. */
export type ToastPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';
/** How a toast is announced: `foreground` assertively, `background` politely. */
export type ToastKind = 'foreground' | 'background';

export type ToastProviderOptions = {
  /** Announced before each toast's text. Default `"Notification"`. */
  readonly label?: string | undefined;
  /** Milliseconds before a toast closes by itself. Default 5000. */
  readonly duration?: number | undefined;
  readonly swipeDirection?: ToastSwipeDirection | undefined;
  /** Points a swipe must travel to dismiss. Default 50. */
  readonly swipeThreshold?: number | undefined;
};

export type ToastProviderConfig = {
  readonly label: string;
  readonly duration: number;
  readonly swipeDirection: ToastSwipeDirection;
  readonly swipeThreshold: number;
};

/** A string, or a view function of the host's `h`. */
export type ToastContent<H> = string | ((h: H) => unknown);
/** What the store keeps of a view function: the host that draws it narrows it. */
export type ToastStoredContent = string | ((h: never) => unknown);

/** Radix's `altText` is what a screen reader announces for the action. */
export type ToastActionSpec = {
  readonly altText: string;
  readonly label: string;
  readonly className?: string | undefined;
  readonly onClick?: (() => void) | undefined;
};

/** The view of an action: it draws a button of the toast's parts, and anything beside it. */
export type ToastActionView<H, P> = (h: H, toast: P) => unknown;

export type ToasterToast<H = never, P = never> = {
  readonly id: string;
  readonly title?: ToastContent<H> | undefined;
  readonly description?: ToastContent<H> | undefined;
  readonly action?: ToastActionSpec | ToastActionView<H, P> | undefined;
  readonly type?: ToastKind | undefined;
  readonly variant?: ToastVariant | null | undefined;
  /** The icon and the announcement, as `toast.success(...)` and the others set it. */
  readonly tone?: ToastTone | undefined;
  readonly className?: string | undefined;
  readonly duration?: number | undefined;
  readonly open?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
};

/** What `toast(...)` takes: a toast without its id. */
export type ToastInput<H = never, P = never> = Omit<ToasterToast<H, P>, 'id'>;

export type ToastPartOptions = { readonly className?: string | undefined };

/**
 * What a toast's view gets to draw: the title and the description (one
 * element each), the action button and the close button. `Text` and `Button`
 * are the element builders of the host that draws them. `action` closes the
 * toast; Radix announces `altText` in its place.
 */
export type ToastParts<Text, Button> = {
  readonly open: boolean;
  readonly title: (options?: ToastPartOptions) => Text;
  readonly description: (options?: ToastPartOptions) => Text;
  readonly action: (
    options: ToastPartOptions & {
      readonly altText: string;
      /** Runs when the button is pressed, before the toast closes. */
      readonly onClick?: (() => void) | undefined;
    },
  ) => Button;
  readonly close: (options?: ToastPartOptions) => Button;
};

export type ToastViewportOptions<Children> = {
  readonly className?: string | undefined;
  /** Radix's `hotkey`, default `["F8"]`. */
  readonly hotkey?: ReadonlyArray<string> | undefined;
  /** Radix's `label`, default `"Notifications ({hotkey})"`. */
  readonly label?: string | undefined;
  /** The toasts, as the builders `Toast` gives. */
  readonly children: Children;
};

export type ToastOptions<M, Children, Parts> = {
  /** Tells two toasts in one view apart. */
  readonly key?: string | undefined;
  readonly variant?: ToastVariant | null | undefined;
  readonly className?: string | undefined;
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined;
  /** The exit animation ended: draw the toast no more. */
  readonly onExited?: (() => M | undefined) | undefined;
  /** Milliseconds, in place of the provider's. */
  readonly duration?: number | undefined;
  readonly type?: ToastKind | undefined;
  /** A failed result: the card's border takes the error color, beside the error icon and text. */
  readonly error?: boolean | undefined;
  /** The toast's children. */
  readonly view: (toast: Parts) => Children;
};

export type ToasterOptions = {
  readonly key?: string | undefined;
  /** Where the toasts stack from a tablet up; a phone keeps them full width at the top. Default `bottom-right`. Native: top or bottom, start, center or end. */
  readonly position?: ToastPosition | undefined;
  /** How many toasts show at once, newest first; a new one past the count drops the oldest. Default 1, as shadcn's toast; Sonner shows 3. */
  readonly visibleToasts?: number | undefined;
  /**
   * Default `false`: on web the older toasts stack behind the newest one and
   * spread out while the pointer or focus is on them, as Sonner does. `true`
   * always shows them as a list. Native always shows a list.
   */
  readonly expand?: boolean | undefined;
};

/** What `toast.promise` shows while the promise waits, and once it settles. */
export type ToastPromiseInput<T, H = never, P = never> = {
  readonly loading: ToastInput<H, P>;
  readonly success: ToastInput<H, P> | ((value: T) => ToastInput<H, P>);
  readonly error: ToastInput<H, P> | ((error: unknown) => ToastInput<H, P>);
};
