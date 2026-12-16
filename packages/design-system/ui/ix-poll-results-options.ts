export type IxPollOption = {
  readonly id: string;
  readonly label: string;
  readonly votes: number;
};

export type IxPollResultsOptions<M> = {
  /** Tells two polls in one view apart. */
  readonly key: string;
  readonly options: ReadonlyArray<IxPollOption>;
  readonly label: string;
  /** Controlled chosen option id. */
  readonly value?: string | null | undefined;
  readonly defaultValue?: string | null | undefined;
  readonly onVote?: ((id: string) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
