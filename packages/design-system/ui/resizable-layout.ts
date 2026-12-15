// The layout math of react-resizable-panels (3.0.6), shared by the web and native panel groups.
// A layout is a list of percentages, one per panel, that adds up to 100.

const PRECISION = 10;

export type ResizableConstraints = {
  readonly collapsedSize?: number | undefined;
  readonly collapsible?: boolean | undefined;
  readonly defaultSize?: number | undefined;
  readonly maxSize?: number | undefined;
  readonly minSize?: number | undefined;
};

type ResizableTrigger = 'keyboard' | 'mouse-or-touch' | 'imperative-api';

type Layout = ReadonlyArray<number>;

function compare(actual: number, expected: number) {
  if (actual.toFixed(PRECISION) === expected.toFixed(PRECISION)) {
    return 0;
  }
  return actual > expected ? 1 : -1;
}

export function fuzzyEqual(actual: number, expected: number) {
  return compare(actual, expected) === 0;
}

function layoutsFuzzyEqual(actual: Layout, expected: Layout) {
  return (
    actual.length === expected.length &&
    actual.every((size, index) => fuzzyEqual(size, expected[index] ?? Number.NaN))
  );
}

/** Two layouts with the same sizes. */
export function sameLayout(a: Layout, b: Layout) {
  return a.length === b.length && a.every((size, index) => size === b[index]);
}

/** A panel's size, held to its constraints. */
function resizePanel(
  constraints: ReadonlyArray<ResizableConstraints>,
  index: number,
  size: number,
) {
  const { collapsedSize = 0, collapsible, maxSize = 100, minSize = 0 } = constraints[index] ?? {};
  let next = size;
  if (compare(next, minSize) < 0) {
    if (collapsible) {
      // A collapsible panel snaps closed or open only past halfway between its collapsed and min size.
      const halfway = (collapsedSize + minSize) / 2;
      next = compare(next, halfway) < 0 ? collapsedSize : minSize;
    } else {
      next = minSize;
    }
  }
  return Number(Math.min(maxSize, next).toFixed(PRECISION));
}

const at = (layout: Layout, index: number) => layout[index] ?? 0;

/** A keyboard step opens or closes a collapsible panel at once, with no halfway point. */
function keyboardDelta(
  delta: number,
  initial: Layout,
  constraints: ReadonlyArray<ResizableConstraints>,
  [first, second]: readonly [number, number],
) {
  let next = delta;
  const grow = constraints[next < 0 ? second : first] ?? {};
  if (grow.collapsible) {
    const before = at(initial, next < 0 ? second : first);
    if (fuzzyEqual(before, grow.collapsedSize ?? 0)) {
      const local = (grow.minSize ?? 0) - before;
      if (compare(local, Math.abs(next)) > 0) {
        next = next < 0 ? -local : local;
      }
    }
  }
  const shrink = constraints[next < 0 ? first : second] ?? {};
  if (shrink.collapsible) {
    const before = at(initial, next < 0 ? first : second);
    if (fuzzyEqual(before, shrink.minSize ?? 0)) {
      const local = before - (shrink.collapsedSize ?? 0);
      if (compare(local, Math.abs(next)) > 0) {
        next = next < 0 ? -local : local;
      }
    }
  }
  return next;
}

type Constraints = ReadonlyArray<ResizableConstraints>;
const step = (delta: number) => (delta < 0 ? -1 : 1);
const inside = (index: number, count: number) => index >= 0 && index < count;

/** The delta held to what the panels on the growing side of the pivot can take. */
function limitDelta(delta: number, initial: Layout, constraints: Constraints, from: number) {
  let available = 0;
  for (let index = from; inside(index, constraints.length); index -= step(delta)) {
    available += resizePanel(constraints, index, 100) - at(initial, index);
  }
  const limited = Math.min(Math.abs(delta), Math.abs(available));
  return delta < 0 ? -limited : limited;
}

/** Takes the delta from the panels on the shrinking side, nearest first; returns what they gave. */
function takeDelta(delta: number, next: number[], constraints: Constraints, from: number) {
  let applied = 0;
  for (let index = from; inside(index, constraints.length); index += step(delta)) {
    const before = next[index] ?? 0;
    const safe = resizePanel(constraints, index, before - (Math.abs(delta) - Math.abs(applied)));
    if (!fuzzyEqual(before, safe)) {
      applied += before - safe;
      next[index] = safe;
      const done = applied
        .toFixed(3)
        .localeCompare(Math.abs(delta).toFixed(3), undefined, { numeric: true });
      if (done >= 0) {
        break;
      }
    }
  }
  return applied;
}

/** Spreads what a panel changing its collapsed state could not take over its neighbours. */
function spreadRemainder(
  remainder: number,
  next: number[],
  constraints: Constraints,
  from: number,
  direction: number,
) {
  let remaining = remainder;
  for (let index = from; inside(index, constraints.length); index += direction) {
    const before = next[index] ?? 0;
    const held = resizePanel(constraints, index, before + remaining);
    if (!fuzzyEqual(before, held)) {
      remaining -= held - before;
      next[index] = held;
    }
    if (fuzzyEqual(remaining, 0)) {
      break;
    }
  }
}

/** Moves the boundary between the pivot panels by `delta` percent, as far as the constraints allow. */
export function adjustLayoutByDelta(options: {
  readonly delta: number;
  readonly initialLayout: Layout;
  readonly panelConstraints: Constraints;
  readonly pivotIndices: readonly [number, number];
  readonly prevLayout: Layout;
  readonly trigger: ResizableTrigger;
}): Layout {
  const { initialLayout, panelConstraints: constraints, pivotIndices, prevLayout } = options;
  if (fuzzyEqual(options.delta, 0)) {
    return initialLayout;
  }
  const [first, second] = pivotIndices;
  const keyed =
    options.trigger === 'keyboard'
      ? keyboardDelta(options.delta, initialLayout, constraints, pivotIndices)
      : options.delta;
  const delta = limitDelta(keyed, initialLayout, constraints, keyed < 0 ? second : first);
  const next = [...initialLayout];
  const applied = takeDelta(delta, next, constraints, delta < 0 ? first : second);
  // No panel could give: a move past a boundary is ignored.
  if (layoutsFuzzyEqual(prevLayout, next)) {
    return prevLayout;
  }
  const pivot = delta < 0 ? second : first;
  const unsafe = at(initialLayout, pivot) + applied;
  const safe = resizePanel(constraints, pivot, unsafe);
  next[pivot] = safe;
  if (!fuzzyEqual(safe, unsafe)) {
    spreadRemainder(unsafe - safe, next, constraints, pivot, delta > 0 ? -1 : 1);
  }
  const total = next.reduce((sum, size) => sum + size, 0);
  return fuzzyEqual(total, 100) ? next : prevLayout;
}

/** The ARIA range of the handle between the pivot panels. */
export function ariaValues(
  layout: Layout,
  constraints: ReadonlyArray<ResizableConstraints>,
  pivot: number,
) {
  let min = 0;
  let max = 100;
  let othersMin = 0;
  let othersMax = 0;
  for (const [index, { maxSize = 100, minSize = 0 }] of constraints.entries()) {
    if (index === pivot) {
      min = minSize;
      max = maxSize;
    } else {
      othersMin += minSize;
      othersMax += maxSize;
    }
  }
  return {
    valueMax: Math.min(max, 100 - othersMin),
    valueMin: Math.max(min, 100 - othersMax),
    valueNow: layout[pivot],
  };
}

/** The default sizes, with what is left split evenly among the panels without one. */
export function defaultLayout(constraints: ReadonlyArray<ResizableConstraints>) {
  const layout: number[] = [];
  let sized = 0;
  let remaining = 100;
  for (const [index, { defaultSize }] of constraints.entries()) {
    if (defaultSize !== undefined) {
      sized++;
      layout[index] = defaultSize;
      remaining -= defaultSize;
    }
  }
  for (const [index, { defaultSize }] of constraints.entries()) {
    if (defaultSize === undefined) {
      const share = remaining / (constraints.length - sized);
      sized++;
      layout[index] = share;
      remaining -= share;
    }
  }
  return layout;
}

/** A layout scaled to 100 and held to the constraints, with what is left given to whichever panel takes it. */
export function validateLayout(prev: Layout, constraints: ReadonlyArray<ResizableConstraints>) {
  const next = [...prev];
  const total = next.reduce((sum, size) => sum + size, 0);
  if (!fuzzyEqual(total, 100) && next.length > 0) {
    for (let index = 0; index < constraints.length; index++) {
      next[index] = (100 / total) * at(next, index);
    }
  }
  let remaining = 0;
  for (let index = 0; index < constraints.length; index++) {
    const unsafe = at(next, index);
    const safe = resizePanel(constraints, index, unsafe);
    if (unsafe !== safe) {
      remaining += unsafe - safe;
      next[index] = safe;
    }
  }
  if (!fuzzyEqual(remaining, 0)) {
    for (let index = 0; index < constraints.length; index++) {
      const before = at(next, index);
      const safe = resizePanel(constraints, index, before + remaining);
      if (before !== safe) {
        remaining -= safe - before;
        next[index] = safe;
        if (fuzzyEqual(remaining, 0)) {
          break;
        }
      }
    }
  }
  return next;
}

/** How far a key moves a handle, in percent: the splitter pattern's arrows, Home and End. */
export function keyDelta(key: string, shift: boolean, horizontal: boolean, by: number) {
  const size = shift ? 100 : by;
  const across = horizontal ? size : 0;
  const along = horizontal ? 0 : size;
  const deltas: Readonly<globalThis.Record<string, number>> = {
    ArrowDown: along,
    ArrowLeft: -across,
    ArrowRight: across,
    ArrowUp: -along,
    End: 100,
    Home: -100,
  };
  return deltas[key] ?? 0;
}

type PanelIdentity = ResizableConstraints & {
  readonly id: string;
  /** The caller gave the id, so it keys the saved layout. */
  readonly given: boolean;
  readonly order: number | null;
};

const constraintNames = [
  'collapsedSize',
  'collapsible',
  'defaultSize',
  'maxSize',
  'minSize',
] as const;

/** The key a layout is saved under: the panels' ids, or their order and constraints, sorted. */
export function panelKey(panels: ReadonlyArray<PanelIdentity>) {
  return panels
    .map((panel) => {
      const constraints = JSON.stringify(
        Object.fromEntries(constraintNames.map((name) => [name, panel[name]])),
      );
      if (panel.given) {
        return panel.id;
      }
      return panel.order === null ? constraints : `${panel.order}:${constraints}`;
    })
    .toSorted((a, b) => a.localeCompare(b))
    .join(',');
}

/** The panels in layout order: by `order`, those without one first. */
export function sortPanels<P extends { readonly order: number | null }>(panels: ReadonlyArray<P>) {
  return panels.toSorted((a, b) => {
    if (a.order === null || b.order === null) {
      return (a.order === null ? 0 : 1) - (b.order === null ? 0 : 1);
    }
    return a.order - b.order;
  });
}

/** Two lists of panels with the same ids in the same order. */
export const sameIds = (
  a: ReadonlyArray<{ readonly id: string }>,
  b: ReadonlyArray<{ readonly id: string }>,
) => a.length === b.length && a.every((panel, index) => b[index]?.id === panel.id);
