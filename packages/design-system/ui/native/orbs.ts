import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { orbs as orbsStyles } from '@repo/design-system/ui/native/styles/orbs';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { OrbOptions, OrbVariant } from '@repo/design-system/ui/orbs-options';
import * as OrbsState from '@repo/design-system/ui/orbs-state';

type OrbDotPrimitive = {
  readonly key: string;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly opacity: number;
};

function orbPrimitives(variant: OrbVariant): ReadonlyArray<OrbDotPrimitive> {
  if (OrbsState.isLatticeVariant(variant)) {
    return OrbsState.latticeCells(variant).map((cell) => ({
      key: `lat-${cell.key}`,
      cx: 6.5 + cell.left + 1.5,
      cy: 6.5 + cell.top + 1.5,
      r: 1.5,
      opacity: cell.restOpacity,
    }));
  }
  if (OrbsState.isRingVariant(variant)) {
    return OrbsState.ringDots(variant).map((dot) => ({
      key: `ring-${dot.key}`,
      cx: 14 + dot.rx,
      cy: 14 + dot.ry,
      r: 1.5,
      opacity: dot.opacity,
    }));
  }
  if (OrbsState.isHelixVariant(variant)) {
    return OrbsState.globeDots(variant).map((dot) => ({
      key: `helix-${dot.key}`,
      cx: 14 + dot.x,
      cy: 14 + dot.y,
      r: 1,
      opacity: dot.opacity,
    }));
  }
  if (OrbsState.isMorphVariant(variant)) {
    return OrbsState.morphDots(variant).map((dot) => ({
      key: `morph-${dot.key}`,
      cx: 14 + dot.x,
      cy: 14 + dot.y,
      r: 1.5,
      opacity: 0.85,
    }));
  }
  return OrbsState.lensShapes(variant).map((shape) => ({
    key: `lens-${shape.key}`,
    cx: shape.cx,
    cy: shape.cy,
    r: shape.r,
    opacity: shape.opacity,
  }));
}

/** Dot-grid and shape loading indicators across five families (Lattice, Lens, Ring, Helix, Morph). */
function orb<M>(h: ThemedH<M>, options: OrbOptions = {}) {
  const variant = options.variant ?? 'S1';
  const size = options.size ?? OrbsState.ORB_DEFAULT_SIZE;
  const pill = options.pill === true;
  const text = OrbsState.orbLabel(variant, options.label);
  const s = orbsStyles(h.reads.theme);
  const ink = h.reads.theme.fg;
  const dots = orbPrimitives(variant);
  const base = h.view
    .prop('accessible', true)
    .prop('accessibilityRole', pill ? undefined : 'image')
    .prop('role', pill ? 'status' : undefined)
    .prop('accessibilityLabel', text)
    .style({ ...s.root.view, ...(pill ? s.pill.view : {}) });
  const root = options.key === undefined ? base : base.key(options.key);
  return root.children(
    h.view
      .prop('accessibilityElementsHidden', pill)
      .style({ ...s.glyph.view, width: size, height: size })
      .children(
        ChartSvg.chartSurface
          .style({ width: size, height: size })
          .prop('vbWidth', OrbsState.ORB_STAGE)
          .prop('vbHeight', OrbsState.ORB_STAGE)
          .prop('bbWidth', size)
          .prop('bbHeight', size)
          .children(
            dots.map((dot) =>
              ChartSvg.chartPath
                .key(dot.key)
                .prop('d', OrbsState.orbCirclePath(dot.cx, dot.cy, dot.r))
                .prop('fill', ink)
                .prop('fillOpacity', dot.opacity),
            ),
          ),
      ),
    pill && h.text.style(s.pillLabel.text).children(text),
  );
}

export { orb, orb as orbs };
