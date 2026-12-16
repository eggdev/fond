import type {
  WorkStatus,
  WorkTask,
  WorkTeam,
} from '@repo/design-system/ui/block-semantic-zoom-options';

export const WORLD_W = 1000;
export const WORLD_H = 620;
export const ASPECT = WORLD_H / WORLD_W;

export type Kind = 'root' | 'team' | 'project' | 'task';

type MapStats = {
  readonly open: number;
  readonly blocked: number;
  readonly done: number;
  readonly total: number;
  /** The earliest due date still open, as ISO, or empty. */
  readonly nextDue: string;
  readonly people: ReadonlyArray<string>;
};

export type MapNode = {
  readonly id: string;
  readonly kind: Kind;
  readonly name: string;
  readonly parent: string | null;
  readonly children: string[];
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly team: number;
  readonly stats: MapStats;
  readonly task?: { readonly status: WorkStatus; readonly due: string | null };
};

const statsOf = (list: ReadonlyArray<WorkTask>): MapStats => {
  const pending = list.filter((t) => t.status !== 'done');
  const dues = pending.flatMap((t) => (t.due === null ? [] : [t.due])).toSorted();
  const who: string[] = [];
  for (const t of list) {
    if (!who.includes(t.owner)) {
      who.push(t.owner);
    }
  }
  return {
    open: pending.length,
    blocked: list.filter((t) => t.status === 'blocked').length,
    done: list.length - pending.length,
    total: list.length,
    nextDue: dues[0] ?? '',
    people: who,
  };
};

/** `count` equal boxes across one row of the world, 12 apart. */
const rowBoxes = (count: number, row: number) => {
  const w = (WORLD_W - 40 - 12 * (count - 1)) / Math.max(1, count);
  return globalThis.Array.from(
    { length: count },
    (_, i) => [20 + i * (w + 12), 20 + row * 300, w, 280] as const,
  );
};

/** Each team's box: three across the top, the rest sharing the bottom row. */
const teamRects = (n: number): ReadonlyArray<readonly [number, number, number, number]> => {
  const top = Math.min(3, n);
  return [...rowBoxes(top, 0), ...rowBoxes(n - top, 1)];
};

/**
 * The map of the caller's work: a node per company, team, project and task,
 * each with its box in the world and its counts, worked out once per teams list.
 */
function buildWorld(input: ReadonlyArray<WorkTeam>, rootName: string) {
  const nodes = new Map<string, MapNode>();
  const teams: MapNode[] = [];
  const projects: MapNode[] = [];
  const tasks: MapNode[] = [];

  {
    const everything = input.flatMap((team) => team.projects.flatMap((p) => p.tasks));
    const TEAM_RECTS = teamRects(input.length);
    const root: MapNode = {
      id: 'root',
      kind: 'root',
      name: rootName,
      parent: null,
      children: [],
      x: 0,
      y: 0,
      w: WORLD_W,
      h: WORLD_H,
      team: 0,
      stats: statsOf(everything),
    };
    nodes.set('root', root);
    for (const [ti, source] of input.entries()) {
      const rect = TEAM_RECTS[ti];
      if (!rect) {
        continue;
      }
      const [tx, ty, tw, th] = rect;
      const team: MapNode = {
        id: `team-${ti}`,
        kind: 'team',
        name: source.name,
        parent: 'root',
        children: [],
        x: tx,
        y: ty,
        w: tw,
        h: th,
        team: ti,
        stats: statsOf(source.projects.flatMap((p) => p.tasks)),
      };
      nodes.set(team.id, team);
      teams.push(team);
      root.children.push(team.id);
      const pw = (tw - 36) / 2;
      for (const [pi, { name: pname, tasks: list2 }] of source.projects.entries()) {
        const px = tx + 12 + (pi % 2) * (pw + 12);
        const py = ty + 56 + Math.floor(pi / 2) * 112;
        const project: MapNode = {
          id: `${team.id}-p${pi}`,
          kind: 'project',
          name: pname,
          parent: team.id,
          children: [],
          x: px,
          y: py,
          w: pw,
          h: 100,
          team: ti,
          stats: statsOf(list2),
        };
        nodes.set(project.id, project);
        projects.push(project);
        team.children.push(project.id);
        const step = 56 / list2.length;
        for (const [k, taskRow] of list2.entries()) {
          const { name: tname, status, due } = taskRow;
          const task: MapNode = {
            id: `${project.id}-t${k}`,
            kind: 'task',
            name: tname,
            parent: project.id,
            children: [],
            x: px + 0.06 * pw,
            y: py + 30 + k * step,
            w: 0.88 * pw,
            h: step * 0.82,
            team: ti,
            stats: statsOf([taskRow]),
            task: { status, due },
          };
          nodes.set(task.id, task);
          tasks.push(task);
          project.children.push(task.id);
        }
      }
    }
  }

  const mapNode = (id: string): MapNode => {
    const found = nodes.get(id) ?? nodes.get('root');
    if (found === undefined) {
      throw new Error(`Missing map node: ${id}`);
    }
    return found;
  };
  const pathTo = (id: string): ReadonlyArray<MapNode> => {
    const path: MapNode[] = [];
    for (
      let n: MapNode | undefined = mapNode(id);
      n !== undefined;
      n = n.parent === null ? undefined : mapNode(n.parent)
    ) {
      path.unshift(n);
    }
    return path;
  };
  return { nodes, teams, projects, tasks, mapNode, pathTo };
}
export type SemanticWorld = ReturnType<typeof buildWorld>;

const worlds = new WeakMap<object, Map<string, SemanticWorld>>();
export const semanticWorldOf = (
  teams: ReadonlyArray<WorkTeam>,
  rootName: string,
): SemanticWorld => {
  const byName = worlds.get(teams) ?? new Map<string, SemanticWorld>();
  worlds.set(teams, byName);
  let world = byName.get(rootName);
  if (world === undefined) {
    world = buildWorld(teams, rootName);
    byName.set(rootName, world);
  }
  return world;
};

export const mapPercent = (n: MapNode) =>
  n.stats.total === 0 ? 0 : Math.round((n.stats.done / n.stats.total) * 100);
