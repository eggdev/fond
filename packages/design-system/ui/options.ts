import type { CompoundTabsOptions } from '@repo/design-system/ui/tabs-options';
import type { TextAreaFieldOptions } from '@repo/design-system/ui/text-area-options';
/** The semantic tone of an inline status element such as a Badge or Alert. */
export type Tone = 'neutral' | 'accent' | 'danger';

/**
 * The visual variant of a Button. Left out, a button is `primary`; pass it
 * explicitly in product code, with one `primary` per view (DESIGN.md rule 3).
 */
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'destructive' | 'ghost' | 'link';

/**
 * The result of a button's last action, which the caller sets and clears; the
 * button keeps no timer. `success` shows a check and `successLabel`, `error` an
 * alert icon in the error color and `errorLabel`. Each result names what
 * happened, such as `Draft saved` or `Retry save`, so its label is required.
 */
export type ButtonResult =
  | {
      readonly status?: 'idle' | undefined;
      readonly successLabel?: string | undefined;
      readonly errorLabel?: string | undefined;
    }
  | {
      readonly status: 'success';
      readonly successLabel: string;
      readonly errorLabel?: string | undefined;
    }
  | {
      readonly status: 'error';
      readonly errorLabel: string;
      readonly successLabel?: string | undefined;
    };

/** The options of the design-system components. Web and native take the same shape. */
export type ButtonOptions<M, Element = never> = ButtonResult & {
  readonly element?: Element | undefined;
  readonly className?: string | undefined;
  readonly loading?: boolean | undefined;
  readonly size?: 'sm' | 'default' | 'lg' | 'icon' | 'icon-sm' | undefined;
  readonly label?: string | undefined;
  /**
   * The name a screen reader speaks, when the visible label alone cannot tell
   * repeated buttons apart (a row of "Install" buttons). Start it with the
   * visible label, so speech input still finds the button (WCAG 2.5.3).
   * Defaults to the label.
   */
  readonly accessibleName?: string | undefined;
  /** A 16px icon drawn before the label, in the label's color. A loading spinner takes its place. */
  readonly icon?: IconOptions['icon'] | undefined;
  readonly onPress?: M | undefined;
  readonly disabled?: boolean | undefined;
  /** The label while `loading`, such as `Saving…`; a screen reader hears it too. Default: the label. */
  readonly loadingLabel?: string | undefined;
  readonly variant?: ButtonVariant;
  /** A shorter control for a fine pointer. A touch screen keeps the full control height. */
  readonly small?: boolean;
  /** Optional keyboard shortcut hint shown in the button tooltip and `aria-keyshortcuts`. */
  readonly shortcut?: string;
  /** Native HTML button type (`"button"` by default). */
  readonly type?: 'button' | 'submit' | 'reset' | undefined;
};

export type InputKeyboardType =
  | 'default'
  | 'number-pad'
  | 'decimal-pad'
  | 'numeric'
  | 'email-address'
  | 'phone-pad'
  | 'url'
  | 'ascii-capable'
  | 'ascii-capable-number-pad'
  | 'numbers-and-punctuation'
  | 'name-phone-pad'
  | 'twitter'
  | 'web-search'
  | 'visible-password';

export type InputReturnKeyType =
  | 'done'
  | 'go'
  | 'next'
  | 'search'
  | 'send'
  | 'none'
  | 'previous'
  | 'default'
  | 'emergency-call'
  | 'google'
  | 'join'
  | 'route'
  | 'yahoo'
  | 'continue';

export type InputAutoCapitalize = 'none' | 'sentences' | 'words' | 'characters';

export type TextFieldOptions<M> = {
  readonly label: string;
  readonly value: string;
  readonly onUpdate: (value: string) => M;
  readonly maxLength?: number;
  readonly kind?: 'text' | 'email' | 'password';
  readonly disabled?: boolean;
  readonly keyboardType?: InputKeyboardType | undefined;
  readonly textContentType?: string | undefined;
  readonly autoComplete?: string | undefined;
  readonly autoCorrect?: boolean | undefined;
  readonly autoCapitalize?: InputAutoCapitalize | undefined;
  readonly returnKeyType?: InputReturnKeyType | undefined;
  readonly onSubmit?: ((value: string) => M) | undefined;
};

/** The options of `TextArea`, declared with its count helper in text-area-options.ts. */
export type TextAreaOptions<M> = TextAreaFieldOptions<M>;

export type CheckboxOptions<M> = {
  readonly key?: string;
  readonly label: string;
  readonly checked: boolean;
  readonly onToggle: (checked: boolean) => M;
  readonly indeterminate?: boolean;
  readonly disabled?: boolean;
  readonly name?: string;
};

export type SwitchOptions<M> = {
  readonly label: string;
  readonly checked: boolean;
  readonly onToggle: (checked: boolean) => M;
  readonly disabled?: boolean;
  readonly name?: string;
};

export type SelectOption = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
};

export type SelectOptions<M> = {
  readonly key?: string;
  readonly label: string;
  readonly open: boolean;
  readonly value: string | null;
  readonly options: ReadonlyArray<SelectOption>;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly onOpenChange: (open: boolean) => M;
  readonly onSelect: (value: string) => M;
};

export type DialogOptions<M, Content = undefined> = {
  readonly key?: string;
  readonly open: boolean;
  readonly title: string;
  readonly description?: string;
  readonly closeLabel?: string;
  readonly onClose: M;
  readonly confirmLabel?: string;
  readonly onConfirm?: M;
  readonly destructive?: boolean;
  readonly content?: Content;
};

export type TabItem<Content = undefined> = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly content?: Content;
};

export type TabsOptions<M, Content = undefined, Parts = never, Result = never> =
  | CompoundTabsOptions<M, Parts, Result>
  | {
      readonly key?: string;
      readonly value: string | null;
      readonly tabs: ReadonlyArray<TabItem<Content>>;
      readonly onSelect: (value: string) => M;
    };

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'secondary'
  | 'destructive'
  | 'error'
  | 'info'
  | 'destructive-light'
  | 'success'
  | 'success-light'
  | 'warning'
  | 'warning-light'
  | 'outline';

export type BadgeOptions = {
  readonly variant?: BadgeVariant | undefined;
  readonly size?: 'sm' | 'default' | 'lg' | undefined;
  readonly className?: string | undefined;
  readonly label?: string | undefined;
  /** A decorative dot before the label, in the badge's text color. */
  readonly dot?: boolean | undefined;
  readonly tone?: Tone;
};

export type CardOptions = {
  readonly className?: string | undefined;
  readonly raised?: boolean;
  /** `row` lays the children out in one line, centred across, with a list row's padding. */
  readonly layout?: 'stack' | 'row' | undefined;
  /** `flat` keeps the border and drops the elevation. Native never draws elevation. */
  readonly flat?: boolean | undefined;
  /** `sm` is the compact card: the card pads 12px, and its `CardContent` pads 10px with 8px at the top. */
  readonly size?: 'default' | 'sm' | undefined;
};

/** An alert title takes the compact size when the alert it sits in does. */
export type AlertTitleOptions = SurfacePartOptions & {
  readonly size?: 'default' | 'sm' | undefined;
};

export type AlertOptions = SurfacePartOptions & {
  readonly variant?: 'default' | 'destructive' | undefined;
  /** `sm` is the compact box: tighter padding, a 14px title and a higher icon. */
  readonly size?: 'default' | 'sm' | undefined;
  readonly icon?: IconOptions['icon'] | undefined;
  /** Stroke width of the leading icon. Left out, the icon uses 2. */
  readonly iconStrokeWidth?: number | undefined;
  readonly title?: string | undefined;
  readonly description?: string;
  readonly tone?: Tone;
};

/** Shared content and state options for a notification surface. */
export type NotificationOptions<M, Content = undefined> = SurfacePartOptions & {
  readonly id?: string;
  readonly dismissed?: ReadonlyArray<string>;
  readonly icon?: Content;
  readonly title: string;
  readonly description?: string;
  readonly action?: Content;
  readonly onDismiss?: (() => M | undefined) | undefined;
  readonly variant?: 'default' | 'success' | 'warning' | 'destructive' | undefined;
  readonly unread?: boolean | undefined;
  /** The generic words, in English by default: `Dismiss`. */
  readonly labels?: { readonly dismiss?: string | undefined } | undefined;
};

export type MenuItemOption = {
  readonly value: string;
  readonly label: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  readonly destructive?: boolean;
};

export type MenuOptions<M> = {
  readonly key?: string;
  readonly label: string;
  readonly open: boolean;
  readonly items: ReadonlyArray<MenuItemOption>;
  readonly disabled?: boolean;
  readonly onOpenChange: (open: boolean) => M;
  readonly onSelect: (value: string) => M;
};

export type SpinnerOptions = {
  readonly label?: string;
  readonly size?: 'sm' | 'md' | 'lg' | 'xl' | 'small' | 'large';
  readonly className?: string | undefined;
};

/** Width divided by height. The default is a square. */
export type AspectRatioOptions = {
  readonly ratio?: number | undefined;
  readonly className?: string | undefined;
};

export type SeparatorOptions = {
  readonly orientation?: 'horizontal' | 'vertical' | undefined;
  readonly decorative?: boolean | undefined;
  readonly className?: string | undefined;
};

export type SidebarGroupLabelOptions = { readonly className?: string | undefined };

const variants = {
  default: 'neutral',
  primary: 'primary',
  secondary: 'info',
  info: 'info',
  destructive: 'destructive',
  error: 'error',
  'destructive-light': 'error',
  success: 'success',
  'success-light': 'successLight',
  warning: 'warning',
  'warning-light': 'warningLight',
  outline: 'outline',
} as const satisfies globalThis.Record<BadgeVariant, string>;
export function badgeParts(options: BadgeOptions) {
  const legacy = { accent: 'primary', danger: 'destructive', neutral: 'default' } as const;
  return {
    variant: variants[options.variant ?? legacy[options.tone ?? 'neutral']],
    size: options.size === 'default' || !options.size ? 'regular' : options.size,
  } as const;
}

export type SurfacePartOptions = {
  readonly className?: string | undefined;
  readonly label?: string | undefined;
};

export type ColorSwatchOptions = SurfacePartOptions & {
  readonly color: string;
  readonly label?: string | undefined;
  readonly size?: 'sm' | 'md' | 'lg' | undefined;
  readonly showHex?: boolean | undefined;
};
export type ColorPaletteOptions = Pick<ColorSwatchOptions, 'size' | 'showHex' | 'className'> & {
  readonly colors: ReadonlyArray<Pick<ColorSwatchOptions, 'color' | 'label'>>;
};

export type EmptyOptions<Content> = SurfacePartOptions & {
  readonly title: string;
  readonly description?: string | undefined;
  readonly action?: Content | undefined;
  readonly icon?: Content | undefined;
  /** EmptyState: the title is a heading of this level, for a state that stands for a section. Default: a paragraph. */
  readonly headingLevel?: 1 | 2 | 3 | 4 | undefined;
  /** EmptyState: `error` for a load that failed, in the error colors and spoken at once. Default `neutral`. */
  readonly tone?: 'neutral' | 'error' | undefined;
};
export type SectionHeaderOptions<Content> = Omit<EmptyOptions<Content>, 'icon'> & {
  readonly size?: 'sm' | 'md' | 'lg' | undefined;
};

export function spinnerSize(options: SpinnerOptions) {
  if (options.size === 'large') {
    return 'xl';
  }
  return options.size === 'small' ? 'md' : (options.size ?? 'md');
}

export type ToggleOptions<M, Content> = SurfacePartOptions & {
  readonly key: string;
  readonly pressed?: boolean | undefined;
  readonly defaultPressed?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly onPressedChange?: ((pressed: boolean) => M | undefined) | undefined;
  readonly variant?: 'default' | 'outline' | undefined;
  readonly size?: 'default' | 'sm' | 'lg' | undefined;
  readonly attrs?: Readonly<globalThis.Record<string, string | undefined>> | undefined;
  readonly children?: Content | undefined;
};

export function buttonParts(options: Pick<ButtonOptions<never>, 'size' | 'small' | 'variant'>) {
  const variant = options.variant ?? 'primary';
  const size = options.size ?? (options.small ? 'sm' : 'default');
  const sizes = {
    default: 'regular',
    sm: 'sm',
    lg: 'lg',
    icon: 'icon',
    'icon-sm': 'iconSmall',
  } as const;
  return { variant, size: sizes[size] };
}

export type InputOptions<M = never> = SurfacePartOptions & {
  readonly size?: 'default' | 'sm' | undefined;
  readonly disabled?: boolean | undefined;
  readonly keyboardType?: InputKeyboardType | undefined;
  readonly textContentType?: string | undefined;
  readonly autoComplete?: string | undefined;
  readonly autoCorrect?: boolean | undefined;
  readonly autoCapitalize?: InputAutoCapitalize | undefined;
  readonly returnKeyType?: InputReturnKeyType | undefined;
  readonly onSubmit?: ((value: string) => M) | undefined;
};

export type IconShape = readonly [
  tag: string,
  attributes: Readonly<globalThis.Record<string, string | number | undefined>>,
];
export type IconOptions = SurfacePartOptions & {
  readonly icon: ReadonlyArray<IconShape>;
  readonly size?: number | undefined;
  readonly color?: string | undefined;
  readonly strokeWidth?: number | undefined;
  readonly absoluteStrokeWidth?: boolean | undefined;
  readonly label?: string | undefined;
};

export type BreadcrumbLinkOptions<M> = SurfacePartOptions & {
  readonly href?: string;
  readonly onPress?: M;
};
export type BreadcrumbSeparatorOptions<Content> = SurfacePartOptions & {
  readonly children?: Content;
};

export type ButtonGroupOptions = SurfacePartOptions & {
  readonly orientation?: 'horizontal' | 'vertical';
  readonly attached?: boolean;
};

export type TableRowOptions = SurfacePartOptions & { readonly selected?: boolean };
export type TableCellOptions = SurfacePartOptions & {
  readonly colSpan?: number;
  readonly checkbox?: boolean;
};
