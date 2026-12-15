export type AvatarGroupItem = {
  readonly src?: string | undefined;
  readonly alt?: string | undefined;
  readonly fallback?: string | undefined;
};

export type AvatarGroupOptions = {
  /** Separates two groups in one view, as `key` does for a component. */
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<AvatarGroupItem>;
  readonly max?: number | undefined;
  readonly size?: 'sm' | 'md' | 'lg' | undefined;
  readonly className?: string | undefined;
};
