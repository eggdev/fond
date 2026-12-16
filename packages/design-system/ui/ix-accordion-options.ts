export type IxAccordionType = 'single' | 'multiple';

export type IxAccordionItem<Content = unknown> = {
  readonly id: string;
  readonly title: Content;
  readonly content: Content;
  readonly meta?: Content | undefined;
};

export type IxAccordionOptions<M, Content = unknown> = {
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<IxAccordionItem<Content>>;
  readonly type?: IxAccordionType | undefined;
  readonly defaultOpen?: ReadonlyArray<string> | undefined;
  readonly open?: ReadonlyArray<string> | undefined;
  readonly onOpenChange?: ((open: ReadonlyArray<string>) => M | undefined) | undefined;
  readonly collapsible?: boolean | undefined;
  readonly maxPanelHeight?: number | undefined;
  readonly headingLevel?: number | undefined;
  readonly className?: string | undefined;
};
