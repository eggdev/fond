export type IxScrollSpySection = {
  readonly id: string;
  readonly label: string;
};

export type IxScrollSpyOptions<M> = {
  readonly key?: string | undefined;
  readonly sections: ReadonlyArray<IxScrollSpySection>;
  readonly activeId?: string | undefined;
  readonly offset?: number | undefined;
  readonly rootId?: string | undefined;
  readonly onChange?: ((id: string) => M | undefined) | undefined;
  readonly label?: string | undefined;
  readonly className?: string | undefined;
};
