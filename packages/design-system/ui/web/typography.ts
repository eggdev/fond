import type { MetricOptions, SurfacePartOptions } from '@repo/design-system/ui/options';
import { typography } from '@repo/design-system/ui/styles/typography';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** Tabular figures keep adjacent content still as a timer or count changes. */
export function metric<M>(h: Html.H<M>, options: MetricOptions = {}) {
  const sizes = {
    hero: 'text-hero font-semibold tracking-display text-fg',
    display: 'text-display font-semibold tracking-display text-fg',
    body: stylex.props(typography.large).className,
    muted: stylex.props(typography.muted).className,
  };
  return h.span.class(sizes[options.size ?? 'display'], 'tabular-nums', options.className);
}

export function h1<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.h1.class(stylex.props(typography.h1).className, options.className);
}

export function h2<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.h2.class(stylex.props(typography.h2).className, options.className);
}

export function h3<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.h3.class(stylex.props(typography.h3).className, options.className);
}

export function h4<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.h4.class(stylex.props(typography.h4).className, options.className);
}

export function p<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.p.class(stylex.props(typography.p).className, options.className);
}

export function lead<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.p.class(stylex.props(typography.lead).className, options.className);
}

export function large<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.div.class(stylex.props(typography.large).className, options.className);
}

export function small<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.small.class(stylex.props(typography.small).className, options.className);
}

export function muted<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.p.class(stylex.props(typography.muted).className, options.className);
}

export function blockquote<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.blockquote.class(stylex.props(typography.blockquote).className, options.className);
}

export function code<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.code.class(stylex.props(typography.code).className, options.className);
}

export function inlineCode<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.code.class(stylex.props(typography.inlineCode).className, options.className);
}
