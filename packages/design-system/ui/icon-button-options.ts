export type IconButtonVariant = 'default' | 'secondary' | 'ghost' | 'destructive' | 'outline';
export type IconButtonSize = 'xs' | 'sm' | 'default' | 'lg' | 'xl';
export type IconButtonCorners = 'square' | 'circle';

export type IconButtonOptions<M = never, Element = never> = {
  readonly variant?: IconButtonVariant;
  readonly size?: IconButtonSize;
  readonly corners?: IconButtonCorners;
  readonly className?: string | undefined;
  readonly href?: string;
  readonly disabled?: boolean | undefined;
  /** Accessible name for an icon-only button; screen readers announce it. */
  readonly ariaLabel?: string;
  readonly onPress?: M | undefined;
  /** Apply the button treatment to a caller-provided element (the `asChild` pattern). */
  readonly element?: Element | undefined;
};
