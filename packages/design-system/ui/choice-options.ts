import type { View } from 'effect/ui';

export type CheckboxValue = boolean | 'indeterminate';

export type SwitchOptions<M> = {
  readonly key?: string;
  readonly id?: string;
  readonly label?: string;
  readonly checked?: boolean;
  readonly defaultChecked?: boolean;
  readonly onToggle?: (checked: boolean) => M | undefined;
  readonly onCheckedChange?: (checked: boolean) => M | undefined;
  readonly disabled?: boolean;
  readonly required?: boolean;
  readonly name?: string;
  readonly value?: string;
  readonly className?: string;
  readonly attrs?: Readonly<globalThis.Record<string, string | undefined>>;
};

export type CheckboxOptions<M> = Omit<SwitchOptions<M>, 'checked' | 'defaultChecked'> & {
  readonly checked?: CheckboxValue;
  readonly defaultChecked?: CheckboxValue;
  readonly indeterminate?: boolean;
  /** The whole bordered row is the hit area: `label` is its title, `description` sits under it. A checked card takes the accent border. */
  readonly card?: boolean;
  readonly description?: string;
};

export type CheckboxGroupContent<M, R = never> =
  | View.Content<M, R>
  | string
  | number
  | null
  | false
  | undefined
  | ReadonlyArray<CheckboxGroupContent<M, R>>;

/**
 * The visible title of a choice group, which names it, and a note under the title. A caller that
 * draws its own title ties it through `attrs['aria-labelledby']` instead. Given both `label` and
 * `attrs['aria-label']`, the title names the group on both hosts.
 */
export type GroupCaption = {
  readonly label?: string;
  readonly description?: string;
};

export type CheckboxGroupOptions<M, R = never> = GroupCaption & {
  readonly key: string;
  readonly options: ReadonlyArray<{
    readonly value: string;
    readonly label: CheckboxGroupContent<M, R>;
    readonly description?: CheckboxGroupContent<M, R>;
    readonly disabled?: boolean;
  }>;
  readonly value: ReadonlyArray<string>;
  readonly onValueChange: (value: string[]) => M | undefined;
  readonly orientation?: 'vertical' | 'horizontal';
  readonly name?: string;
  readonly className?: string;
  readonly attrs?: Readonly<globalThis.Record<string, string | undefined>>;
};

type ChoiceRootOptions = {
  readonly className?: string;
};

export type ChoiceItemOptions = ChoiceRootOptions & {
  readonly id?: string;
  readonly label?: string;
  /** Under the label of an item in a `card` radio group. */
  readonly description?: string;
  readonly disabled?: boolean;
  readonly attrs?: Readonly<globalThis.Record<string, string | undefined>>;
};

type ChoiceGroupOptions<Value, Root, Item, Content> = {
  readonly key: string;
  readonly className?: string;
  readonly disabled?: boolean;
  readonly attrs?: Readonly<globalThis.Record<string, string | undefined>>;
  readonly view: (group: {
    readonly value: Value;
    readonly root: (options?: ChoiceRootOptions) => Root;
    readonly item: (value: string, options?: ChoiceItemOptions) => Item;
  }) => Content;
};

export type RadioGroupOptions<M, Root, Item, Content> = ChoiceGroupOptions<
  string | null,
  Root,
  Item,
  Content
> &
  GroupCaption & {
    readonly value?: string;
    readonly defaultValue?: string;
    readonly onValueChange?: (value: string) => M | undefined;
    readonly required?: boolean;
    readonly name?: string;
    /** `card` makes each item a bordered card with its label and description; the checked card takes the accent border. */
    readonly variant?: 'dot' | 'card';
  };

export type ToggleGroupOptions<M, Root, Item, Content> = ChoiceGroupOptions<
  ReadonlyArray<string>,
  Root,
  Item,
  Content
> & {
  readonly type?: 'single' | 'multiple';
  readonly multiple?: boolean;
  readonly spacing?: string;
  readonly value?: string | ReadonlyArray<string>;
  readonly defaultValue?: string | ReadonlyArray<string>;
  readonly onValueChange?: (value: string | string[]) => M | undefined;
  /** `toolbar` is a flat group of square icon buttons: a hairline frame, and a flat accent fill behind the pressed one. `pill` is a frameless rounded group that fits its choices, each a wide pill. */
  readonly variant?: 'default' | 'outline' | 'toolbar' | 'pill';
  readonly size?: 'default' | 'sm' | 'lg';
};

export type SliderOptions<M> = {
  readonly key: string;
  readonly className?: string;
  readonly value?: ReadonlyArray<number>;
  readonly defaultValue?: ReadonlyArray<number>;
  readonly onValueChange?: (value: number[]) => M | undefined;
  readonly onValueCommit?: (value: number[]) => M | undefined;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly minStepsBetweenThumbs?: number;
  readonly disabled?: boolean;
  readonly orientation?: 'horizontal' | 'vertical';
  readonly inverted?: boolean;
  readonly dir?: 'ltr' | 'rtl';
  readonly preserveThumbOrder?: boolean;
  /** How many thumbs to draw, from the first value. Left out, one, as the source draws it. */
  readonly thumbs?: number;
  readonly name?: string;
  readonly form?: string;
  readonly attrs?: Readonly<globalThis.Record<string, string | undefined>>;
};

export type SliderDetentsOptions<M> = {
  readonly key?: string;
  readonly value: number;
  readonly onValueChange: (value: number) => M | undefined;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly detents?: ReadonlyArray<number | { readonly value: number; readonly label?: string }>;
  readonly pull?: number;
  readonly label?: string;
  readonly format?: (value: number) => string;
  readonly disabled?: boolean;
  readonly haptic?: boolean;
  readonly className?: string;
};

export type RatingOptions<M> = {
  readonly key?: string;
  readonly value?: number;
  readonly max?: number;
  readonly size?: 'sm' | 'md' | 'lg';
  readonly readonly?: boolean;
  readonly onChange?: (value: number) => M | undefined;
  readonly className?: string;
};
export type ProgressOptions = {
  readonly value?: number | null;
  readonly max?: number;
  /** Track thickness: `sm` 4px, `md` 8px, `lg` 12px. Left out, the track is 16px. */
  readonly size?: 'sm' | 'md' | 'lg';
  readonly label?: string;
  readonly className?: string;
};
