export type GithubStarsOptions<M> = {
  /** Tells two controls in one view apart. */
  readonly key: string;
  /** `owner/name`, named in the control's accessible name. */
  readonly repo: string;
  /** The star count to start from. The control never reads the network. */
  readonly count?: number | undefined;
  /** Whether the viewer has starred the repository to start with. */
  readonly starred?: boolean | undefined;
  /** The visible label while the repository is not starred. */
  readonly label?: string | undefined;
  /** The visible label once the repository is starred. */
  readonly activeLabel?: string | undefined;
  readonly onToggle?: ((starred: boolean) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
