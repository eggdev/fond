import type { SurfacePartOptions } from '@repo/design-system/ui/options';

/** The side of the trigger a popup shows on. */
export type PopoverSide = 'top' | 'right' | 'bottom' | 'left';
/** How a popup lines up with its trigger along the side it shows on. */
export type PopoverAlign = 'start' | 'center' | 'end';

/**
 * Where a popup sits against its trigger. Web places the popup and flips or
 * shifts it to fit; native draws the popup in a modal and ignores these.
 */
export type PopoverPlacement = {
  readonly side?: PopoverSide | undefined;
  readonly align?: PopoverAlign | undefined;
  /** The gap between the trigger and the popup, in pixels. */
  readonly sideOffset?: number | undefined;
  /** How far the popup moves along the side, in pixels. */
  readonly alignOffset?: number | undefined;
  /** The space, in pixels, the popup keeps from the edges of the screen as it flips and shifts. Default 0. */
  readonly collisionPadding?: number | undefined;
};

/** The controllable open state every popup shares. */
export type PopoverOpenOptions<M> = {
  /** Tells two popups in one view apart. */
  readonly key?: string | undefined;
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined;
};

/**
 * What a popover's or a hover card's popup takes. `width` replaces the default
 * width in pixels; a class cannot, because two StyleX classes that set the same
 * property leave the winner to the order of the stylesheet.
 */
export type PopupContentOptions = SurfacePartOptions & {
  readonly width?: number | undefined;
  /** Web: a small arrow on the edge that faces the trigger, which follows a flip. Native draws a modal without one. */
  readonly arrow?: boolean | undefined;
};

export type PopoverTriggerOptions = {
  /** The trigger takes no press. */
  readonly disabled?: boolean | undefined;
};

export type PopoverParts<Box, Trigger> = {
  readonly open: boolean;
  /** The button that opens the popover. Pass the builder to use, a button by default. */
  readonly trigger: (element?: Trigger, options?: PopoverTriggerOptions) => Trigger;
  /** The popup. Chain its children. `undefined` while the popover is closed. */
  readonly content: (options?: PopupContentOptions) => Box | undefined;
};

export type PopoverOptions<M, Parts, Content> = PopoverPlacement &
  PopoverOpenOptions<M> & {
    readonly modal?: boolean | 'trap-focus' | undefined;
    readonly view: (parts: Parts) => Content;
  };

export type HoverCardParts<Box, Trigger> = {
  readonly open: boolean;
  /** The link the card previews. Pass the builder to use, a link by default. */
  readonly trigger: (element?: Trigger) => Trigger;
  /** The card. Chain its children. `undefined` while the card is closed. */
  readonly content: (options?: PopupContentOptions) => Box | undefined;
};

export type HoverCardOptions<M, Parts, Content> = PopoverPlacement &
  PopoverOpenOptions<M> & {
    /** Milliseconds the pointer rests on the trigger before the card opens, 700 by default. */
    readonly openDelay?: number | undefined;
    /** Milliseconds after the pointer leaves before the card closes, 300 by default. */
    readonly closeDelay?: number | undefined;
    readonly view: (parts: Parts) => Content;
  };

/**
 * What opened the tooltip, as the trigger's `data-state` reports it: focus or a
 * provider's skip window opens it `instant-open`, the hover delay `delayed-open`.
 */
export type TooltipOpenState = 'closed' | 'delayed-open' | 'instant-open';

export type TooltipContentOptions = SurfacePartOptions & {
  /** Fade over the drawer's duration, 500 ms, in place of the quick fade. */
  readonly slow?: boolean | undefined;
};

export type TooltipParts<Box, Trigger> = {
  readonly open: boolean;
  readonly state: TooltipOpenState;
  /** The button the tooltip describes. Pass the builder to use, a button by default. */
  readonly trigger: (element?: Trigger) => Trigger;
  /** The tooltip. Chain its children. */
  readonly content: (options?: TooltipContentOptions) => Box;
};

export type TooltipOptions<M, Parts, Content> = PopoverPlacement &
  PopoverOpenOptions<M> & {
    /** Milliseconds the pointer rests on the trigger before the tooltip opens, 700 by default. */
    readonly delayDuration?: number | undefined;
    readonly disableHoverableContent?: boolean | undefined;
    readonly view: (parts: Parts) => Content;
  };

export type TooltipProviderOptions<Content> = {
  /** After one tooltip closes, how long the next opens at once, 300 ms by default. */
  readonly skipDelayDuration?: number | undefined;
  readonly view: () => Content;
};
