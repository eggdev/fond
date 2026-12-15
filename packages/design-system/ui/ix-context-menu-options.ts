export type IxContextMenuItem<M = never> =
  | { readonly id: string; readonly type: 'separator' }
  | {
      readonly id: string;
      readonly type?: 'item' | undefined;
      readonly label: string;
      readonly shortcut?: string | undefined;
      readonly disabled?: boolean | undefined;
      /** Runs before the menu's own `onSelect` when this row is chosen. */
      readonly onSelect?: ((id: string) => M | undefined) | undefined;
    };

export type IxContextMenuOptions<M, C> = {
  /** Tells two context menus in one view apart. */
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<IxContextMenuItem<M>>;
  readonly onSelect?: ((id: string) => M | undefined) | undefined;
  readonly label?: string | undefined;
  readonly width?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
  readonly children: C;
};
