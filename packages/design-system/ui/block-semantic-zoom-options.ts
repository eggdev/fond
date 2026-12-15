import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

export type WorkStatus = 'open' | 'done' | 'blocked';

/** One task: its owner is a person id, its due date ISO or none. */
export type WorkTask = {
  readonly id: string;
  readonly name: string;
  readonly status: WorkStatus;
  readonly due: string | null;
  readonly owner: string;
};

export type WorkProject = {
  readonly id: string;
  readonly name: string;
  readonly tasks: ReadonlyArray<WorkTask>;
};

/** A team and its projects; a team takes its categorical slot, in the order given. */
export type WorkTeam = {
  readonly id: string;
  readonly name: string;
  readonly projects: ReadonlyArray<WorkProject>;
};

export type WorkPerson = { readonly id: string; readonly name: string; readonly initials: string };

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockSemanticZoomLabels = BlockStatusLabels & {
  readonly company: string;
  readonly team: string;
  readonly project: string;
  readonly task: string;
  readonly progress: string;
  readonly openTasks: string;
  readonly openTask: string;
  readonly enterZooms: string;
  readonly nothingDue: string;
  readonly done: string;
  readonly due: string;
  readonly blockedDue: string;
  readonly open: string;
  readonly blocked: string;
  readonly nextDue: string;
  readonly people: string;
  readonly tour: string;
  readonly stopTour: string;
  readonly zoomIn: string;
  readonly zoomOut: string;
  readonly mapHelp: string;
  readonly path: string;
  readonly mapLevel: string;
  readonly openTasksLabel: string;
  readonly progressLabel: string;
  readonly outline: string;
};

export const semanticZoomLabels: BlockSemanticZoomLabels = {
  ...BlockAnalytics.blockStatusLabels,
  company: 'Company',
  team: 'Team',
  project: 'Project',
  task: 'Task',
  progress: '{done} of {total} done',
  openTasks: '{name}: {count} open tasks, {pct} done.',
  openTask: '{name}: 1 open task, {pct} done.',
  enterZooms: 'Enter zooms in.',
  nothingDue: 'Nothing due',
  done: 'Done',
  due: 'Due {date}',
  blockedDue: 'Blocked, due {date}',
  open: 'Open',
  blocked: 'Blocked',
  nextDue: 'Next due',
  people: 'People',
  tour: 'Take the tour',
  stopTour: 'Stop tour',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  mapHelp: 'Work map. Arrow keys move between items, Enter zooms in, Escape zooms out.',
  path: 'Where you are',
  mapLevel: 'Map level',
  openTasksLabel: 'Open tasks',
  progressLabel: 'Progress',
  outline: 'Outline of the map',
};

/**
 * The options of `BlockSemanticZoom`: a company's work as a map that shows
 * more as you zoom: teams, then projects, then tasks. The caller owns the
 * work; the camera, the selection and the tour stay inside. Web and native
 * take the same shape.
 */
export type BlockSemanticZoomOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  /** The map's top level, such as the company: `Fernhill`. */
  readonly rootName: string;
  readonly teams: ReadonlyArray<WorkTeam>;
  readonly people: ReadonlyArray<WorkPerson>;
  /** Something opened, so the caller can load it: a team, project or task id. */
  readonly onOpen?: ((id: string) => M | undefined) | undefined;
  readonly labels?: Partial<BlockSemanticZoomLabels> | undefined;
};
