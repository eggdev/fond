import type {
  HelixVariant,
  LatticeVariant,
  LensVariant,
  MorphVariant,
  OrbOptions,
  OrbVariant,
  RingVariant,
} from '@repo/design-system/ui/orbs-options';
import * as OrbsState from '@repo/design-system/ui/orbs-state';
import { orbs as orbsStyles } from '@repo/design-system/ui/styles/orbs';
import { orbsWeb } from '@repo/design-system/ui/web/internal/orbs.stylex';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { Html } from 'effect/ui/html';

function inlineVars(entries: Readonly<globalThis.Record<string, string | undefined>>): string {
  return Object.entries(entries)
    .filter((entry): entry is [string, string] => entry[1] !== undefined)
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
}

function latticeCellStyle(still: boolean, isComet: boolean) {
  if (still) {
    return orbsWeb.cellStill;
  }
  return isComet ? orbsWeb.cellComet : orbsWeb.cellWave;
}

function latticeView<M>(h: Html.H<M>, variant: LatticeVariant) {
  const isComet = variant === 'S3' || variant === 'S5';
  return h.span
    .class(stylex.props(orbsWeb.latticeStage).className)
    .attr('data-variant', variant)
    .children(
      OrbsState.latticeCells(variant).map((cell) =>
        h.span
          .key(cell.key)
          .class(
            stylex.props(
              orbsWeb.cell,
              latticeCellStyle(cell.still, isComet),
              cell.mid && orbsWeb.cellMidReduced,
            ).className,
          )
          .style({
            left: cell.left === 0 ? '0' : `${cell.left}px`,
            top: cell.top === 0 ? '0' : `${cell.top}px`,
            animationDelay: `${cell.delay}ms`,
          }),
      ),
    );
}

function lensAnimation(variant: LensVariant, key: 'a' | 'b' | 'c' | 'd') {
  return Match.value(variant).pipe(
    Match.when('B1', () => orbsWeb.lensFocus),
    Match.when('B2', () => orbsWeb.lensRevolve),
    Match.when('B3', () => orbsWeb.lensBloom),
    Match.when('B4', () => (key === 'a' ? orbsWeb.lensConverge : orbsWeb.lensBreathe)),
    Match.when('B5', () => (key === 'b' ? orbsWeb.lensBreathe : orbsWeb.lensHandoff)),
    Match.exhaustive,
  );
}

function lensView<M>(h: Html.H<M>, variant: LensVariant) {
  return h.span
    .class(stylex.props(orbsWeb.stage).className)
    .attr('data-variant', variant)
    .children(
      OrbsState.lensShapes(variant).map((shape) =>
        h.span
          .key(shape.key)
          .class(
            stylex.props(
              orbsWeb.shape,
              variant === 'B1' && orbsWeb.shapeSmall,
              lensAnimation(variant, shape.key),
            ).className,
          )
          .attr(
            'style',
            inlineVars({
              'animation-delay': `${shape.delayMs}ms`,
              '--orb-ox': shape.ox === undefined ? undefined : `${shape.ox}px`,
              '--orb-oy': shape.oy === undefined ? undefined : `${shape.oy}px`,
            }),
          ),
      ),
    );
}

function ringAnimation(variant: RingVariant) {
  return Match.value(variant).pipe(
    Match.when('C1', () => orbsWeb.ringChase),
    Match.when('C2', () => orbsWeb.ringPulse),
    Match.whenOr('C3', 'C5', () => orbsWeb.ringComet),
    Match.when('C4', () => orbsWeb.ringStagger),
    Match.exhaustive,
  );
}

function ringView<M>(h: Html.H<M>, variant: RingVariant) {
  const anim = ringAnimation(variant);
  return h.span
    .class(stylex.props(orbsWeb.stage).className)
    .attr('data-variant', variant)
    .children(
      OrbsState.ringDots(variant).map((dot) =>
        h.span
          .key(String(dot.key))
          .class(stylex.props(orbsWeb.ringDot, anim).className)
          .attr(
            'style',
            inlineVars({
              '--orb-rx': `${dot.rx}px`,
              '--orb-ry': `${dot.ry}px`,
              'animation-delay': `${dot.delay}ms`,
            }),
          ),
      ),
    );
}

function helixView<M>(h: Html.H<M>, variant: HelixVariant) {
  return h.span
    .class(stylex.props(orbsWeb.stage).className)
    .attr('data-variant', variant)
    .children(
      OrbsState.globeDots(variant).map((dot) =>
        h.span
          .key(String(dot.key))
          .class(stylex.props(orbsWeb.helixDot).className)
          .attr('style', inlineVars(dot.vars)),
      ),
    );
}

function morphView<M>(h: Html.H<M>, variant: MorphVariant) {
  const twist = variant === 'M2' || variant === 'M4';
  const scatter = variant === 'M5';
  return h.span
    .class(stylex.props(orbsWeb.stage, twist && orbsWeb.morphTwist).className)
    .attr('data-variant', variant)
    .children(
      OrbsState.morphDots(variant).map((dot) =>
        h.span
          .key(String(dot.key))
          .class(stylex.props(orbsWeb.morphDot, scatter && orbsWeb.morphScatter).className)
          .attr(
            'style',
            inlineVars({
              '--m-1': dot.m1,
              '--m-2': dot.m2,
              '--m-3': dot.m3,
              '--m-4': dot.m4,
              'animation-delay': dot.delay,
              '--m-depth': dot.depth,
            }),
          ),
      ),
    );
}

function familyView<M>(h: Html.H<M>, variant: OrbVariant) {
  if (OrbsState.isLatticeVariant(variant)) {
    return latticeView(h, variant);
  }
  if (OrbsState.isRingVariant(variant)) {
    return ringView(h, variant);
  }
  if (OrbsState.isHelixVariant(variant)) {
    return helixView(h, variant);
  }
  if (OrbsState.isMorphVariant(variant)) {
    return morphView(h, variant);
  }
  return lensView(h, variant);
}

/** Dot-grid and shape loading indicators across five families (Lattice, Lens, Ring, Helix, Morph). */
function orb<M>(h: Html.H<M>, options: OrbOptions = {}) {
  const variant = options.variant ?? 'S1';
  const size = options.size ?? OrbsState.ORB_DEFAULT_SIZE;
  const pill = options.pill === true;
  const text = OrbsState.orbLabel(variant, options.label);
  const root = h.span
    .class(
      stylex.props(orbsStyles.root, orbsWeb.inline, pill && orbsStyles.pill).className,
      options.className,
    )
    .attr('role', pill ? 'status' : undefined)
    .attr('data-variant', variant)
    .attr('data-pill', pill ? 'true' : undefined);
  const keyed = options.key === undefined ? root : root.key(options.key);
  return keyed.children(
    h.span
      .class(stylex.props(orbsStyles.glyph, orbsWeb.glyph).className)
      .attrs({
        role: pill ? undefined : 'img',
        'aria-label': pill ? undefined : text,
        'aria-hidden': pill ? 'true' : undefined,
        style: inlineVars({
          width: `${size}px`,
          height: `${size}px`,
          '--orb-k': String(size / OrbsState.ORB_STAGE),
        }),
      })
      .children(familyView(h, variant)),
    pill &&
      h.span.class(stylex.props(orbsStyles.pillLabel, orbsWeb.pillLabel).className).children(text),
  );
}

export { orb, orb as orbs };
