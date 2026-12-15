import * as AgentKit from '@repo/design-system/ui/agent-kit';
import type { App } from '@repo/design-system/ui/agent-kit';
import { agentKit as styles } from '@repo/design-system/ui/styles/agent-kit';
import { button } from '@repo/design-system/ui/styles/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { agentKitWeb as web } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { LoaderCircle } from 'lucide';

type Style = stylex.StyleXStyles | false | null | undefined;

/** The class names of some StyleX styles. */
export const css = (...parts: ReadonlyArray<Style>) => stylex.props(...parts).className ?? '';

export const srOnly = css(web.srOnly);

type PillTab = {
  readonly value: string;
  readonly label: string;
  readonly count?: number | undefined;
};

export type PillTabsOptions<M> = {
  /** Unique across the page: it names the radio group. */
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly tabs: ReadonlyArray<PillTab>;
  readonly onChange: (value: string) => M | undefined;
  /** Layout of the bar, such as the gap between its pills. */
  readonly bar?: Style;
  /** Extra styles for each pill, such as its height. */
  readonly pill?: ReadonlyArray<Style>;
  /** The checked pill sits on a raised wash instead of the page color. */
  readonly raised?: boolean;
  readonly disabled?: boolean;
};

/**
 * Pill tabs on native radio inputs, so the arrow keys, focus and screen readers
 * work as they do for any radio group. The checked tab is a darker pill, and a
 * count follows the label in small muted type.
 */
export const pillTabs = <M>(h: Html.H<M>, o: PillTabsOptions<M>) =>
  h.div
    .key(o.key)
    .attr('role', 'radiogroup')
    .attr('aria-label', o.label)
    .class(css(styles.tabs, o.bar))
    .children(
      o.tabs.map((t) => {
        const on = t.value === o.value;
        return h.label
          .key(`${o.key}-${t.value}`)
          .class(
            css(
              styles.pill,
              web.pill,
              ...(o.pill ?? []),
              on && (o.raised === true ? styles.pillOnRaised : styles.pillOn),
              o.disabled === true && styles.pillDisabled,
              o.disabled === true && web.pillDisabled,
            ),
          )
          .children(
            h.input
              .attr('type', 'radio')
              .attr('name', o.key)
              .attr('value', t.value)
              .class(srOnly)
              .attr('disabled', o.disabled === true ? '' : undefined)
              .checked(on)
              .on('change', () => o.onChange(t.value)),
            t.label,
            t.count !== undefined &&
              h.span.class(css(styles.pillCount, web.tabular)).children(String(t.count)),
          );
      }),
    );

/** The rounded square that stands for an app: its color and its icon. */
export const appTile = <M>(h: Html.H<M>, app: App, px: 5 | 6 = 6, dim = false, ring = false) => {
  const tile = px === 5 ? styles.tile5 : styles.tile6;
  return h.span
    .attr('aria-hidden', 'true')
    .class(css(styles.tile, tile))
    .style({
      backgroundColor: AgentKit.toneColors[app.tone].solid,
      color: AgentKit.tileInk,
      // A ringed tile draws a 2px card-colored rim inside its box, as the source's ring-2 over ring-inset does.
      boxShadow: ring ? 'inset 0 0 0 2px var(--surface)' : `inset 0 0 0 1px ${AgentKit.tileRing}`,
      ...(dim ? { opacity: '0.4' } : {}),
    })
    .children(icon(h, { icon: app.icon, size: Math.round(px * 4 * 0.58 * 10) / 10 }));
};

/** The colors a spinner and a status mark take from the theme. */
export const spinnerColor = {
  accent: 'var(--accent)',
  muted: 'var(--fg-muted)',
  fg: 'var(--fg)',
  onAccent: 'var(--on-accent)',
} as const;

/** A spinning ring: something is running. */
export const spinner = <M>(h: Html.H<M>, px = 16, tone: keyof typeof spinnerColor = 'accent') =>
  icon(h, { icon: LoaderCircle, size: px, color: spinnerColor[tone], className: css(web.spin) });

const stops = { 8: web.stop8, 10: web.stop10, 12: web.stop12 } as const;
type Height = 6 | 7 | 8 | 9 | 10;
type Pad = 2 | 3 | 3.5 | 4;
const heights = { 6: web.h6, 7: web.h7, 8: web.h8, 9: web.h9, 10: web.h10 } as const;
const widths = { 6: web.w6, 7: null, 8: web.w8, 9: null, 10: web.w10 } as const;
const pads = { 2: web.px2, 3: web.px3, 3.5: web.px35, 4: web.px4 } as const;

export type AgentButtonOptions = {
  readonly variant: 'primary' | 'outline' | 'ghost';
  readonly height: Height;
  /** Left out for a square button. */
  readonly pad?: Pad;
  /** An icon button: as wide as it is tall. Only heights 6, 8 and 10 have a width. */
  readonly square?: boolean;
  /** Show the label in the foreground color, as the source's ghost buttons do. */
  readonly ink?: boolean;
  readonly disabled?: boolean;
  readonly extra?: ReadonlyArray<Style>;
};

const sizing = (o: AgentButtonOptions): ReadonlyArray<Style> => {
  if (o.square === true) {
    return [web.square, widths[o.height]];
  }
  return [o.pad === undefined ? null : pads[o.pad]];
};

/** The classes of a button on the design system's button styles, with the source's size and weight. */
export const agentButtonClass = (o: AgentButtonOptions) =>
  stylex.props(
    button.base,
    o.variant === 'primary' && button.primary,
    o.variant === 'outline' && button.outline,
    o.variant === 'ghost' && button.ghost,
    web.btn,
    heights[o.height],
    ...sizing(o),
    o.ink === true && web.btnInk,
    o.disabled === true && button.disabled,
    ...(o.extra ?? []),
  ).className ?? '';

/** A button on the design system's button styles, with the source's size and weight. */
export const agentButton = <M>(h: Html.H<M>, o: AgentButtonOptions) =>
  h.button.attr('type', 'button').class(agentButtonClass(o));

/** A small solid square: Stop. */
export const stopGlyph = <M>(h: Html.H<M>, px: 8 | 10 | 12 = 10) =>
  h.span.attr('aria-hidden', 'true').class(css(web.stop, stops[px]));

/** The blinking bar after streamed text. Hidden from assistive technology. */
export const caret = <M>(h: Html.H<M>) =>
  h.span.key('caret').attr('aria-hidden', 'true').class(css(web.caret));
