import * as BlockColors from '@repo/design-system/ui/block-colors';

/** A single status row shown in `BlockProjectOverview`. */
export type ProjectCount = {
  readonly id: string;
  readonly label: string;
  readonly count: number;
  readonly color: string;
};

export const defaultProjectCounts: ReadonlyArray<ProjectCount> = [
  { id: 'in-progress', label: 'In Progress', count: 8, color: BlockColors.hueColors.violet.fill },
  { id: 'in-review', label: 'In Review', count: 3, color: BlockColors.hueColors.sky.fill },
  { id: 'completed', label: 'Completed', count: 24, color: BlockColors.hueColors.emerald.fill },
];
