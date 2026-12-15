import * as UiSankeyChartOptions from '@repo/design-system/ui/sankey-chart-options';
import type {
  SankeyChartOptions,
  SankeyHighlight,
} from '@repo/design-system/ui/sankey-chart-options';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';

const sameMark = (a: SankeyHighlight | null | undefined, b: SankeyHighlight) =>
  a?.kind === b.kind && a.index === b.index;

/** The column of each node: one past its deepest source, so every flow runs left to right. */
function columnsOf(count: number, links: ReadonlyArray<{ source: number; target: number }>) {
  const depth = globalThis.Array.from({ length: count }, () => 0);
  for (let pass = 0; pass < count; pass += 1) {
    for (const link of links) {
      depth[link.target] = Math.max(depth[link.target] ?? 0, (depth[link.source] ?? 0) + 1);
    }
  }
  return depth;
}

/** A point of a link's centerline at parameter t: an S-curve between its two ends. */
function curveAt(x0: number, y0: number, x1: number, y1: number, t: number) {
  const mid = (x0 + x1) / 2;
  const u = 1 - t;
  return {
    x: u ** 3 * x0 + 3 * u * u * t * mid + 3 * u * t * t * mid + t ** 3 * x1,
    y: u ** 3 * y0 + 3 * u * u * t * y0 + 3 * u * t * t * y1 + t ** 3 * y1,
  };
}

/** Renderer-neutral geometry of a Sankey diagram: columns of nodes, ribbons between them, the highlight and the inspection card. */
export function sankeyChartScene(options: SankeyChartOptions = {}) {
  const data = options.data ?? UiSankeyChartOptions.sankeyData;
  const width = Math.max(200, options.width ?? 640);
  const height = Math.max(160, options.height ?? 360);
  const nodeWidth = Math.max(4, options.nodeWidth ?? 12);
  const padding = Math.max(0, options.nodePadding ?? 14);
  const inset = 8;
  const links = data.links.filter(
    (link) => link.value > 0 && data.nodes[link.source] && data.nodes[link.target],
  );
  const depth = columnsOf(data.nodes.length, links);
  const columnCount = Math.max(...depth, 0) + 1;
  const sum = (index: number, side: 'source' | 'target') =>
    links.filter((link) => link[side] === index).reduce((total, link) => total + link.value, 0);
  const values = data.nodes.map((_, index) => Math.max(sum(index, 'source'), sum(index, 'target')));
  const columns = globalThis.Array.from({ length: columnCount }, (_, column) =>
    data.nodes.map((_node, index) => index).filter((index) => depth[index] === column),
  );
  const room = height - inset * 2;
  const scale = Math.min(
    ...columns.map((column) => {
      const total = column.reduce((acc, index) => acc + (values[index] ?? 0), 0);
      return total > 0 ? (room - padding * (column.length - 1)) / total : Number.POSITIVE_INFINITY;
    }),
  );
  const unit = Number.isFinite(scale) ? Math.max(0, scale) : 0;
  const span = columnCount > 1 ? (width - nodeWidth - inset * 2) / (columnCount - 1) : 0;
  const nodes = data.nodes.map((datum, index) => {
    const column = depth[index] ?? 0;
    const members = columns[column] ?? [];
    const used =
      members.reduce((acc, member) => acc + (values[member] ?? 0) * unit, 0) +
      padding * (members.length - 1);
    const before = members
      .slice(0, members.indexOf(index))
      .reduce((acc, member) => acc + (values[member] ?? 0) * unit + padding, 0);
    const x = SpecialtyChartShared.round(inset + column * span);
    const y = SpecialtyChartShared.round(inset + (room - used) / 2 + before);
    const nodeHeight = Math.max(2, SpecialtyChartShared.round((values[index] ?? 0) * unit));
    const last = column === columnCount - 1;
    return {
      index,
      name: datum.name,
      color:
        datum.color ??
        SpecialtyChartShared.specialtyPalette[
          column % SpecialtyChartShared.specialtyPalette.length
        ] ??
        '',
      column,
      value: values[index] ?? 0,
      incoming: sum(index, 'target'),
      outgoing: sum(index, 'source'),
      x,
      y,
      width: nodeWidth,
      height: nodeHeight,
      last,
      path: `M${x},${y} L${x + nodeWidth},${y} L${x + nodeWidth},${y + nodeHeight} L${x},${y + nodeHeight} Z`,
      labelX: last ? x - 6 : x + nodeWidth + 6,
      labelY: SpecialtyChartShared.round(y + nodeHeight / 2),
      anchor: last ? ('end' as const) : ('start' as const),
    };
  });
  // Each node hands out its ribbons' slots from the top, ordered by where the other end sits.
  const outOffset = nodes.map(() => 0);
  const inOffset = nodes.map(() => 0);
  const order = links.map((link, index) => ({ link, index }));
  const byEnd =
    (side: 'source' | 'target') => (a: (typeof order)[number], b: (typeof order)[number]) => {
      const other = side === 'source' ? 'target' : 'source';
      return (nodes[a.link[other]]?.y ?? 0) - (nodes[b.link[other]]?.y ?? 0);
    };
  const slots = new Map<number, { sy: number; ty: number }>();
  for (const side of ['source', 'target'] as const) {
    for (const { link, index } of order.toSorted(byEnd(side))) {
      const node = nodes[link[side]];
      const offsets = side === 'source' ? outOffset : inOffset;
      const slot = slots.get(index) ?? { sy: 0, ty: 0 };
      const at = (node?.y ?? 0) + (offsets[link[side]] ?? 0);
      slots.set(index, side === 'source' ? { ...slot, sy: at } : { ...slot, ty: at });
      offsets[link[side]] = (offsets[link[side]] ?? 0) + link.value * unit;
    }
  }
  const ribbons = links.map((link, index) => {
    const from = nodes[link.source];
    const to = nodes[link.target];
    const slot = slots.get(index) ?? { sy: 0, ty: 0 };
    const thickness = Math.max(1, link.value * unit);
    const x0 = (from?.x ?? 0) + nodeWidth;
    const x1 = to?.x ?? 0;
    const mid = (x0 + x1) / 2;
    const sy0 = SpecialtyChartShared.round(slot.sy);
    const sy1 = SpecialtyChartShared.round(slot.sy + thickness);
    const ty0 = SpecialtyChartShared.round(slot.ty);
    const ty1 = SpecialtyChartShared.round(slot.ty + thickness);
    const share = Math.round((link.value / Math.max(1, from?.outgoing ?? 1)) * 100);
    return {
      index,
      source: link.source,
      target: link.target,
      value: link.value,
      share,
      thickness,
      x0,
      x1,
      sy: slot.sy,
      ty: slot.ty,
      color: from?.color ?? '',
      path: `M${SpecialtyChartShared.round(x0)},${sy0} C${SpecialtyChartShared.round(mid)},${sy0} ${SpecialtyChartShared.round(mid)},${ty0} ${SpecialtyChartShared.round(x1)},${ty0} L${SpecialtyChartShared.round(x1)},${ty1} C${SpecialtyChartShared.round(mid)},${ty1} ${SpecialtyChartShared.round(mid)},${sy1} ${SpecialtyChartShared.round(x0)},${sy1} Z`,
      summary: `${from?.name ?? ''} to ${to?.name ?? ''}: ${SpecialtyChartShared.formatCount(link.value)}`,
    };
  });
  const marks: ReadonlyArray<SankeyHighlight> = [
    ...nodes.map((node) => ({ kind: 'node' as const, index: node.index })),
    ...ribbons.map((ribbon) => ({ kind: 'link' as const, index: ribbon.index })),
  ];
  const highlight = options.highlight ?? null;
  const touches = (mark: SankeyHighlight) => {
    if (highlight === null) {
      return true;
    }
    if (highlight.kind === 'node') {
      return mark.kind === 'node'
        ? mark.index === highlight.index ||
            ribbons.some(
              (r) =>
                (r.source === highlight.index && r.target === mark.index) ||
                (r.target === highlight.index && r.source === mark.index),
            )
        : ribbons[mark.index]?.source === highlight.index ||
            ribbons[mark.index]?.target === highlight.index;
    }
    const link = ribbons[highlight.index];
    return mark.kind === 'link'
      ? mark.index === highlight.index
      : mark.index === link?.source || mark.index === link?.target;
  };
  const box = { width, height };
  return {
    width,
    height,
    nodeWidth,
    nodes,
    ribbons,
    marks,
    highlight,
    ariaLabel: options.ariaLabel ?? 'Sankey diagram',
    /** Whether a node or a link stays full strength under the current highlight. */
    lit: touches,
    isHighlighted: (mark: SankeyHighlight) => sameMark(highlight, mark),
    /** A ribbon's fill opacity: strongest when it is the inspected link, faint when the highlight does not touch it. */
    ribbonOpacity(mark: SankeyHighlight) {
      if (sameMark(highlight, mark)) {
        return 0.7;
      }
      return touches(mark) ? 0.38 : 0.08;
    },
    summary: (mark: SankeyHighlight) =>
      mark.kind === 'node'
        ? `${nodes[mark.index]?.name ?? ''}: ${SpecialtyChartShared.formatCount(nodes[mark.index]?.value ?? 0)}`
        : (ribbons[mark.index]?.summary ?? ''),
    tooltip(mark: SankeyHighlight | null | undefined) {
      if (!mark) {
        return null;
      }
      if (mark.kind === 'node') {
        const node = nodes[mark.index];
        if (!node) {
          return null;
        }
        return SpecialtyChartShared.placeTip(
          {
            title: node.name,
            rows: [
              ...(node.incoming > 0
                ? [
                    {
                      label: 'Inflow',
                      value: SpecialtyChartShared.formatCount(node.incoming),
                      color: node.color,
                    },
                  ]
                : []),
              ...(node.outgoing > 0
                ? [
                    {
                      label: 'Outflow',
                      value: SpecialtyChartShared.formatCount(node.outgoing),
                      color: node.color,
                    },
                  ]
                : []),
            ],
          },
          { x: node.x + node.width, y: node.y + node.height / 2 },
          box,
        );
      }
      const ribbon = ribbons[mark.index];
      const [from, to] = [nodes[ribbon?.source ?? -1], nodes[ribbon?.target ?? -1]];
      if (!ribbon || !from || !to) {
        return null;
      }
      return SpecialtyChartShared.placeTip(
        {
          title: `${from.name} → ${to.name}`,
          rows: [
            {
              label: 'Flow',
              value: SpecialtyChartShared.formatCount(ribbon.value),
              color: ribbon.color,
            },
            { label: `Of ${from.name}`, value: `${ribbon.share}%` },
          ],
        },
        {
          x: (ribbon.x0 + ribbon.x1) / 2,
          y: (ribbon.sy + ribbon.ty) / 2 + ribbon.thickness / 2,
        },
        box,
      );
    },
    /** The node or link under a point: nodes first, then the ribbon whose centerline is nearest. null for none. */
    hit(x: number, y: number): SankeyHighlight | null {
      const node = nodes.find(
        (item) =>
          x >= item.x - 4 &&
          x <= item.x + item.width + 4 &&
          y >= item.y &&
          y <= item.y + item.height,
      );
      if (node) {
        return { kind: 'node', index: node.index };
      }
      const ribbon = ribbons.find((item) => {
        if (x < item.x0 || x > item.x1) {
          return false;
        }
        let [low, high] = [0, 1];
        for (let step = 0; step < 24; step += 1) {
          const middle = (low + high) / 2;
          if (curveAt(item.x0, item.sy, item.x1, item.ty, middle).x < x) {
            low = middle;
          } else {
            high = middle;
          }
        }
        const center = curveAt(item.x0, item.sy, item.x1, item.ty, (low + high) / 2).y;
        return Math.abs(y - (center + item.thickness / 2)) <= Math.max(item.thickness / 2, 3);
      });
      return ribbon ? { kind: 'link', index: ribbon.index } : null;
    },
    /** The mark an arrow key moves to; null clears. false when the key is no step. */
    step(key: string): SankeyHighlight | null | false {
      const current =
        highlight === null ? -1 : marks.findIndex((mark) => sameMark(highlight, mark));
      const next = SpecialtyChartShared.stepIndex(current < 0 ? null : current, key, marks.length);
      return next === false || next === null ? next : (marks[next] ?? null);
    },
  };
}
