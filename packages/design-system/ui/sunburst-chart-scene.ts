import * as PieGeometry from '@repo/design-system/ui/pie-geometry';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';
import * as UiSunburstChartOptions from '@repo/design-system/ui/sunburst-chart-options';
import type {
  SunburstChartOptions,
  SunburstNode,
} from '@repo/design-system/ui/sunburst-chart-options';
import { formatHex, interpolate } from 'culori';
import { arc as d3Arc } from 'd3-shape';

const TAU = Math.PI * 2;
/** How much a lit arc grows outward. */
const growth = 5;
const dark = '#08090a';

type Flat = {
  readonly id: string;
  readonly name: string;
  readonly value: number;
  readonly depth: number;
  readonly parent: string | null;
  readonly branch: number;
  readonly children: ReadonlyArray<string>;
};

/** Every node with its id, summed value, depth and top-level branch, root first. */
function flatten(root: SunburstNode) {
  const nodes = new Map<string, Flat>();
  const visit = (node: SunburstNode, parent: string | null, depth: number, branch: number) => {
    const id = parent === null ? node.name : `${parent}/${node.name}`;
    const kids = (node.children ?? []).map((child, index) =>
      visit(child, id, depth + 1, depth === 0 ? index : branch),
    );
    const value =
      kids.length > 0
        ? kids.reduce((sum, kid) => sum + kid.value, 0)
        : Math.max(0, node.value ?? 0);
    const flat: Flat = {
      id,
      name: node.name,
      value,
      depth,
      parent,
      branch,
      children: kids.map((kid) => kid.id),
    };
    nodes.set(id, flat);
    return flat;
  };
  return { rootId: visit(root, null, 0, -1).id, nodes };
}

/** A branch color, darker with depth so each ring reads as a level and white or dark text keeps contrast. */
function shade(branch: number, depth: number) {
  const base =
    SpecialtyChartShared.specialtyPalette[
      Math.max(0, branch) % SpecialtyChartShared.specialtyPalette.length
    ] ?? SpecialtyChartShared.specialtyPalette[0];
  return (
    formatHex(interpolate([base, dark], 'rgb')(Math.min(0.5, Math.max(0, depth - 1) * 0.16))) ??
    base
  );
}

function arcPath(inner: number, outer: number, start: number, end: number) {
  if (end - start < 1e-4 || !(outer > inner)) {
    return '';
  }
  return (
    d3Arc<{ readonly cx: number }>()
      .innerRadius(inner)
      .outerRadius(outer)
      .cornerRadius(2)
      .padAngle(0.012)
      .startAngle(start)
      .endAngle(end)({ cx: 0 }) ?? ''
  );
}

/** Renderer-neutral geometry of a sunburst: the arcs below the focused node, its center, trail, and inspection card. */
export function sunburstScene(options: SunburstChartOptions = {}) {
  const size = Math.max(120, options.size ?? 420);
  const { rootId, nodes } = flatten(options.data ?? UiSunburstChartOptions.sunburstData);
  const focus = nodes.get(options.focusId ?? rootId) ?? nodes.get(rootId);
  if (!focus) {
    throw new Error('A sunburst needs a root node.');
  }
  const cx = size / 2;
  const cy = size / 2;
  const outerEdge = size / 2 - growth - 1;
  const hole = outerEdge * 0.3;
  const spans: { node: Flat; start: number; end: number; rel: number }[] = [];
  const partition = (node: Flat, start: number, end: number, rel: number) => {
    let cursor = start;
    for (const id of node.children) {
      const kid = nodes.get(id);
      if (kid) {
        const sweep = node.value > 0 ? ((end - start) * kid.value) / node.value : 0;
        spans.push({ node: kid, start: cursor, end: cursor + sweep, rel });
        partition(kid, cursor, cursor + sweep, rel + 1);
        cursor += sweep;
      }
    }
  };
  partition(focus, 0, TAU, 1);
  const levels = Math.max(1, ...spans.map((span) => span.rel));
  const thickness = (outerEdge - hole) / levels;
  const labels = options.showLabels ?? true;
  const arcs = spans.map(({ node, start, end, rel }, index) => {
    const inner = hole + (rel - 1) * thickness + 1;
    const outer = hole + rel * thickness - 1;
    const mid = (start + end) / 2;
    const middle = (inner + outer) / 2;
    const length = middle * (end - start);
    const fill = shade(node.branch, node.depth);
    const width = node.name.length * 6.4 + 8;
    const fits =
      labels &&
      width <= (outer - inner) * Math.abs(Math.sin(mid)) + length * Math.abs(Math.cos(mid)) - 4 &&
      (outer - inner) * Math.abs(Math.cos(mid)) + length * Math.abs(Math.sin(mid)) - 2 >= 16;
    const share = focus.value > 0 ? Math.round((node.value / focus.value) * 100) : 0;
    return {
      index,
      id: node.id,
      name: node.name,
      value: node.value,
      rel,
      depth: node.depth,
      hasChildren: node.children.length > 0,
      share,
      color: fill,
      textColor: SpecialtyChartShared.readableOn(fill),
      start,
      end,
      innerRadius: inner,
      outerRadius: outer,
      path: PieGeometry.translatePath(arcPath(inner, outer, start, end), cx, cy),
      grownPath: PieGeometry.translatePath(arcPath(inner, outer + growth, start, end), cx, cy),
      centroid: SpecialtyChartShared.polar(cx, cy, middle, mid),
      label: { show: fits, ...SpecialtyChartShared.polar(cx, cy, middle, mid) },
      summary: `${node.name}: ${SpecialtyChartShared.formatCount(node.value)}, ${share}% of ${focus.name}`,
    };
  });
  const trail: { id: string; label: string; current: boolean }[] = [];
  for (
    let at: Flat | undefined = focus;
    at;
    at = at.parent === null ? undefined : nodes.get(at.parent)
  ) {
    trail.unshift({ id: at.id, label: at.name, current: at.id === focus.id });
  }
  const box = { width: size, height: size };
  return {
    size,
    width: size,
    height: size,
    cx,
    cy,
    holeRadius: hole,
    outerRadius: outerEdge,
    arcs,
    focusId: focus.id,
    focusName: focus.name,
    focusValue: focus.value,
    /** The id a press on the center zooms out to, or null at the root. */
    parentId: focus.parent,
    trail,
    showLabels: labels,
    showBreadcrumb: options.showBreadcrumb ?? true,
    showHint: options.showHint ?? true,
    ariaLabel: options.ariaLabel ?? 'Sunburst chart',
    /** What the hole says: the inspected arc, or the focused node. */
    center(index: number | null | undefined) {
      const arc = index === null || index === undefined ? undefined : arcs[index];
      return {
        label: arc?.name ?? focus.name,
        value: SpecialtyChartShared.formatCount(arc?.value ?? focus.value),
        strong: arc !== undefined,
      };
    },
    hint(index: number | null | undefined) {
      const arc = index === null || index === undefined ? undefined : arcs[index];
      if (!arc) {
        return 'Hover a segment';
      }
      return `${arc.name}: ${SpecialtyChartShared.formatCount(arc.value)} (${arc.share}%)${arc.hasChildren ? ' · select again to zoom in' : ''}`;
    },
    tooltip(index: number | null | undefined) {
      const arc = index === null || index === undefined ? undefined : arcs[index];
      if (!arc) {
        return null;
      }
      return SpecialtyChartShared.placeTip(
        {
          title: arc.name,
          rows: [
            {
              label: 'Value',
              value: SpecialtyChartShared.formatCount(arc.value),
              color: arc.color,
            },
            { label: `Of ${focus.name}`, value: `${arc.share}%` },
          ],
        },
        arc.centroid,
        box,
      );
    },
    /** What a point is over: an arc, the center, or nothing. */
    hit(x: number, y: number): { kind: 'arc'; index: number } | { kind: 'center' } | null {
      const radius = Math.hypot(x - cx, y - cy);
      if (radius < hole) {
        return { kind: 'center' };
      }
      const angle = (Math.atan2(x - cx, cy - y) + TAU) % TAU;
      const found = arcs.find(
        (arc) =>
          radius >= arc.innerRadius - 1 &&
          radius <= arc.outerRadius + 1 &&
          angle >= arc.start &&
          angle <= arc.end,
      );
      return found ? { kind: 'arc', index: found.index } : null;
    },
  };
}
