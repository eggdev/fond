export type IxTagRejection = 'duplicate' | 'limit' | 'invalid';

export type IxTagValidator = (candidate: string, tags: ReadonlyArray<string>) => boolean;

export type IxTagInputOptions<M> = {
  /** Tells two instances in one view apart. */
  readonly key?: string | undefined;
  readonly value?: ReadonlyArray<string> | undefined;
  readonly defaultValue?: ReadonlyArray<string> | undefined;
  readonly onChange?: ((tags: string[]) => M | undefined) | undefined;
  readonly max?: number | undefined;
  readonly separators?: ReadonlyArray<string> | undefined;
  readonly allowDuplicates?: boolean | undefined;
  readonly validate?: IxTagValidator | undefined;
  readonly label?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly hint?: string | undefined;
  readonly className?: string | undefined;
};
