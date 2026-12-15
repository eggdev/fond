import type { ProjectCount } from '@repo/design-system/ui/block-project-overview-data';

/** The options of `BlockProjectOverview`. Web and native take the same shape. */
export type BlockProjectOverviewOptions = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly counts?: ReadonlyArray<ProjectCount> | undefined;
  readonly className?: string | undefined;
};
