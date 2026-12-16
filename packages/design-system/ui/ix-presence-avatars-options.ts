export type IxPresencePerson = {
  readonly id: string;
  readonly name: string;
  readonly src?: string | undefined;
};

export type IxPresenceAvatarsOptions<M> = {
  readonly key?: string | undefined;
  readonly people: ReadonlyArray<IxPresencePerson>;
  readonly max?: number | undefined;
  readonly size?: number | undefined;
  readonly overlap?: number | undefined;
  readonly label?: string | undefined;
  readonly onOverflowSelect?:
    | ((hidden: ReadonlyArray<IxPresencePerson>) => M | undefined)
    | undefined;
  readonly className?: string | undefined;
};
