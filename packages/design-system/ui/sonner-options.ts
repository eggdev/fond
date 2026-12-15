/**
 * The options of the Sonner toaster, shared by both hosts. There is no JSX to
 * hold a node, so wherever Sonner takes a React node (`title`, `description`,
 * `icon`, `toast.custom`) a caller gives a string or a view function of the
 * host's `h`, and `action` and `cancel` take either `{ label, onClick }` or a
 * view function that draws the button. Handlers in such a view return
 * `undefined`.
 */
export type SonnerType =
  | 'normal'
  | 'action'
  | 'success'
  | 'info'
  | 'warning'
  | 'error'
  | 'loading'
  | 'default';
export type SonnerPosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-center'
  | 'bottom-center';
export type SonnerSwipeDirection = 'top' | 'right' | 'bottom' | 'left';
export type SonnerId = number | string;

/** A string, or a view function of the host's `h`. */
export type SonnerContent<H> = string | ((h: H) => unknown);
/** What the store keeps of a view function: the host that draws it narrows it. */
export type SonnerStored = string | ((h: never) => unknown);

export type SonnerActionEvent = {
  readonly defaultPrevented: boolean;
  readonly preventDefault: () => void;
};
export type SonnerButton = {
  readonly label: string;
  readonly onClick?: ((event: SonnerActionEvent) => void) | undefined;
};
/** `{ label, onClick }`, or a view function that draws the whole button. */
export type SonnerAction<H> = SonnerButton | ((h: H) => unknown);

export type SonnerIcons<H> = {
  readonly success?: SonnerContent<H> | null | undefined;
  readonly info?: SonnerContent<H> | null | undefined;
  readonly warning?: SonnerContent<H> | null | undefined;
  readonly error?: SonnerContent<H> | null | undefined;
  readonly loading?: SonnerContent<H> | undefined;
  readonly close?: SonnerContent<H> | undefined;
};

/** What a toast holds, as the store and the Toaster keep it. */
export type SonnerToast = {
  readonly id: SonnerId;
  readonly toasterId?: string | undefined;
  readonly title?: SonnerStored | undefined;
  readonly type?: SonnerType | undefined;
  readonly icon?: SonnerStored | null | undefined;
  /** What `toast.custom` draws in place of the title. */
  readonly jsx?: SonnerStored | undefined;
  readonly richColors?: boolean | undefined;
  readonly invert?: boolean | undefined;
  readonly closeButton?: boolean | undefined;
  readonly dismissible?: boolean | undefined;
  readonly description?: SonnerStored | undefined;
  readonly duration?: number | undefined;
  readonly action?: SonnerButton | SonnerStored | undefined;
  readonly cancel?: SonnerButton | SonnerStored | undefined;
  readonly onDismiss?: ((toast: SonnerToast) => void) | undefined;
  readonly onAutoClose?: ((toast: SonnerToast) => void) | undefined;
  readonly promise?: boolean | undefined;
  readonly className?: string | undefined;
  readonly descriptionClassName?: string | undefined;
  readonly position?: SonnerPosition | undefined;
  readonly testId?: string | undefined;
};

/** The data of `toast(message, data)`. */
export type SonnerData<H = never> = {
  readonly id?: SonnerId | undefined;
  readonly toasterId?: string | undefined;
  readonly icon?: SonnerContent<H> | null | undefined;
  readonly richColors?: boolean | undefined;
  readonly invert?: boolean | undefined;
  readonly closeButton?: boolean | undefined;
  readonly dismissible?: boolean | undefined;
  readonly description?: SonnerContent<H> | undefined;
  readonly duration?: number | undefined;
  readonly action?: SonnerAction<H> | undefined;
  readonly cancel?: SonnerAction<H> | undefined;
  readonly onDismiss?: ((toast: SonnerToast) => void) | undefined;
  readonly onAutoClose?: ((toast: SonnerToast) => void) | undefined;
  readonly className?: string | undefined;
  readonly descriptionClassName?: string | undefined;
  readonly position?: SonnerPosition | undefined;
  readonly testId?: string | undefined;
};

export type SonnerPromiseData<T, H = never> = Omit<SonnerData<H>, 'description'> & {
  readonly loading?: string | undefined;
  readonly success?:
    | string
    | ((data: T) => string | (SonnerData<H> & { readonly message: string }))
    | undefined;
  readonly error?:
    | string
    | ((error: unknown) => string | (SonnerData<H> & { readonly message: string }))
    | undefined;
  /** Text, or text made from what the promise gave. A view function does not fit here. */
  readonly description?: string | ((data: unknown) => string) | undefined;
  readonly finally?: (() => void) | undefined;
};

export type SonnerOffset =
  | string
  | number
  | {
      readonly top?: string | number;
      readonly right?: string | number;
      readonly bottom?: string | number;
      readonly left?: string | number;
    };

/** The options of the Toaster (Sonner's `ToasterProps`). */
export type SonnerToasterOptions<H = never> = {
  readonly id?: string | undefined;
  readonly invert?: boolean | undefined;
  readonly position?: SonnerPosition | undefined;
  /** The keys that expand the stack and focus it. Default `["altKey", "KeyT"]`. */
  readonly hotkey?: ReadonlyArray<string> | undefined;
  /** Keep every toast of the stack open. */
  readonly expand?: boolean | undefined;
  readonly closeButton?: boolean | undefined;
  readonly className?: string | undefined;
  readonly offset?: SonnerOffset | undefined;
  /** The native host's offset from the screen's edge. The web host uses `offset` at every width. */
  readonly mobileOffset?: SonnerOffset | undefined;
  readonly richColors?: boolean | undefined;
  /** Milliseconds a toast stays. Default 4000. */
  readonly duration?: number | undefined;
  readonly visibleToasts?: number | undefined;
  readonly gap?: number | undefined;
  readonly customAriaLabel?: string | undefined;
  readonly containerAriaLabel?: string | undefined;
  readonly closeButtonAriaLabel?: string | undefined;
  readonly swipeDirections?: ReadonlyArray<SonnerSwipeDirection> | undefined;
  readonly icons?: SonnerIcons<H> | undefined;
  readonly toastOptions?:
    | {
        readonly className?: string | undefined;
        readonly descriptionClassName?: string | undefined;
        readonly closeButton?: boolean | undefined;
        readonly duration?: number | undefined;
      }
    | undefined;
};

/** The options of the `Toaster` component: its own and a key for two in one view. */
export type SonnerToasterProps<H = never> = SonnerToasterOptions<H> & {
  readonly key?: string | undefined;
};
