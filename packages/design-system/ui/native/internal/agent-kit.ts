import { Pressable } from '@effect/ui-native/kit';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import type { App } from '@repo/design-system/ui/agent-kit';
import { icon } from '@repo/design-system/ui/native/icon';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { button } from '@repo/design-system/ui/native/styles/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { IconOptions } from '@repo/design-system/ui/options';

type PillTab = {
  readonly value: string;
  readonly label: string;
  readonly count?: number | undefined;
};

export type PillTabsOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly tabs: ReadonlyArray<PillTab>;
  readonly onChange: (value: string) => M | undefined;
  /** The checked pill sits on a raised wash instead of the page color. */
  readonly raised?: boolean;
  /** A square pill that holds one character. */
  readonly square?: boolean;
  readonly tall?: boolean;
  readonly disabled?: boolean;
};

/** Pill tabs on press targets with the radio role: the checked tab is a darker pill, and a count follows its label. */
export const pillTabs = <M>(h: ThemedH<M>, o: PillTabsOptions<M>) => {
  const s = agentKit(h.reads.theme);
  return h.view
    .key(o.key)
    .prop('accessibilityRole', 'radiogroup')
    .prop('accessibilityLabel', o.label)
    .style({ ...s.tabs.view, flexWrap: 'wrap' })
    .children(
      o.tabs.map((t) => {
        const on = t.value === o.value;
        const raised = o.raised === true ? s.pillOnRaised : s.pillOn;
        const wash = on ? raised : undefined;
        return Pressable(h, {
          onPress: o.onChange(t.value),
          props: { disabled: o.disabled === true, pressedStyle: { opacity: 0.8 } },
        })
          .key(`${o.key}-${t.value}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', t.label)
          .prop('accessibilityState', { checked: on, disabled: o.disabled === true })
          .style({
            ...s.pill.view,
            ...(o.tall === true && s.pillTall.view),
            ...(o.square === true && s.pillSquare.view),
            ...(o.disabled === true && s.pillDisabled.view),
            ...wash?.view,
          })
          .children(
            h.text.style({ ...s.pill.text, ...wash?.text }).children(t.label),
            t.count !== undefined && h.text.style(s.pillCount.text).children(String(t.count)),
          );
      }),
    );
};

/** The rounded square that stands for an app: its color and its icon. */
export const appTile = <M>(h: ThemedH<M>, app: App, px: 5 | 6 = 6, dim = false) => {
  const s = agentKit(h.reads.theme);
  return h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style({
      ...s.tile.view,
      ...(px === 5 ? s.tile5.view : s.tile6.view),
      backgroundColor: AgentKit.toneColors[app.tone].solid,
      opacity: dim ? 0.4 : 1,
    })
    .children(icon(h, { icon: app.icon, size: px * 4 * 0.58, color: AgentKit.tileInk }));
};

/** A small solid square: Stop. */
export const stopGlyph = <M>(h: ThemedH<M>, color: string, px = 10) =>
  h.view
    .prop('accessibilityElementsHidden', true)
    .style({ width: px, height: px, borderRadius: 2, backgroundColor: color });

/** The bar after streamed text. Hidden from assistive technology. */
export const caret = <M>(h: ThemedH<M>) =>
  h.text
    .key('caret')
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style({ color: h.reads.theme.accent })
    .children('|');

export type IconButtonOptions<M> = {
  readonly label: string;
  readonly onPress: M | undefined;
  readonly variant: 'primary' | 'outline' | 'ghost';
  /** The side of the square, in the design system's spacing: 6, 8 or 10. */
  readonly px: 6 | 8 | 10;
  readonly disabled?: boolean;
};

/** A square button that holds an icon: pass the icon as its child. */
export const iconButton = <M>(h: ThemedH<M>, o: IconButtonOptions<M>) => {
  const styles = button(h.reads.theme);
  const kit = agentKit(h.reads.theme);
  const disabled = o.disabled === true;
  const side = { 6: kit.sq6, 8: kit.sq8, 10: kit.sq10 }[o.px];
  return Pressable(h, {
    onPress: disabled ? undefined : o.onPress,
    props: { disabled, hitSlop: 8, pressedStyle: { opacity: 0.82 } },
  })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', o.label)
    .prop('accessibilityState', { disabled })
    .style({
      ...styles.base.view,
      ...styles[o.variant].view,
      ...side.view,
      ...(disabled && styles.disabled.view),
    });
};

export type TextButtonOptions<M> = {
  /** What a screen reader says: it can be longer than the text on the button. */
  readonly label: string;
  /** The text on the button; it defaults to the label. */
  readonly text?: string;
  readonly onPress: M | undefined;
  readonly variant: 'primary' | 'outline' | 'ghost';
  readonly disabled?: boolean;
  /** A spinner before the text; the button does not respond while it shows. */
  readonly loading?: boolean;
  readonly icon?: IconOptions['icon'];
  readonly iconColor?: string;
};

/**
 * A text button whose spoken label is its own: the library `Button` sets one
 * label on both the control and the text, so a row of buttons that say
 * "Install" could not be told apart by a screen reader.
 */
export const textButton = <M>(h: ThemedH<M>, o: TextButtonOptions<M>) => {
  const styles = button(h.reads.theme);
  const inert = o.disabled === true || o.loading === true;
  return Pressable(h, {
    onPress: inert ? undefined : o.onPress,
    props: { disabled: inert, pressedStyle: { opacity: 0.95 } },
  })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', o.label)
    .prop('accessibilityState', { disabled: inert, busy: o.loading === true })
    .style({
      ...styles.base.view,
      ...styles[o.variant].view,
      ...styles.regular.view,
      ...(inert && styles.disabled.view),
    })
    .children(
      o.loading === true && spinner(h, { size: 'sm' }),
      o.icon !== undefined &&
        icon(h, { icon: o.icon, size: 16, color: o.iconColor ?? h.reads.theme.fg }),
      h.text
        .style({ ...styles.base.text, ...styles[o.variant].text, ...styles.regular.text })
        .children(o.text ?? o.label),
    );
};
