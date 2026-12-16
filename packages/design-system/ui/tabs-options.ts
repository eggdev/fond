import type { SurfacePartOptions } from '@repo/design-system/ui/options';

export type TabParts<Root, Trigger> = {
  readonly value: string | null;
  readonly root: (options?: SurfacePartOptions) => Root;
  readonly list: (options?: SurfacePartOptions) => Root;
  readonly trigger: (value: string, options?: SurfacePartOptions) => Trigger;
  readonly content: (value: string, options?: SurfacePartOptions) => Root | undefined;
};
/** `underline` is a transparent list on a bottom border, with a bar that slides under the active tab. */
export type TabsVariant = 'default' | 'underline';
export type CompoundTabsOptions<Message, Parts, Content> = {
  readonly key?: string;
  readonly variant?: TabsVariant;
  readonly tabs: ReadonlyArray<string | { readonly value: string; readonly disabled?: boolean }>;
  readonly value?: string | null;
  readonly defaultValue?: string;
  readonly orientation?: 'horizontal' | 'vertical';
  readonly activationMode?: 'automatic' | 'manual';
  readonly onValueChange?: (value: string) => Message | undefined;
  readonly view: (parts: Parts) => Content;
};
/** Tabs with a pill that slides under the active tab. */
export type TabsSubtleOptions<Message, Parts, Content> = Omit<
  CompoundTabsOptions<Message, Parts, Content>,
  'variant'
>;
/** A subtle trigger draws `icon` before its label. */
export type TabsSubtleTriggerOptions<Icon> = SurfacePartOptions & { readonly icon?: Icon };
export type TabsSubtleParts<Root, Trigger, Icon> = Omit<TabParts<Root, Trigger>, 'trigger'> & {
  readonly trigger: (value: string, options?: TabsSubtleTriggerOptions<Icon>) => Trigger;
};
