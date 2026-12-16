import { Pressable } from '@effect/ui-native/kit';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import type { Source } from '@repo/design-system/ui/block-reply-data';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockReply } from '@repo/design-system/ui/native/styles/block-reply';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { IconOptions } from '@repo/design-system/ui/options';
import { ArrowUp, Check, ChevronDown, Copy, Database, Lightbulb } from 'lucide';

export type CopyActionOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly copied: boolean;
  readonly onPress: M;
  /** Show "Copy" or "Copied" beside the icon, on a pill. */
  readonly labelled?: boolean | undefined;
};

/** A press target with an icon, and a label of its own for a screen reader. */
const iconTarget = <M>(
  h: ThemedH<M>,
  o: {
    readonly key: string;
    readonly label: string;
    readonly onPress: M | undefined;
    readonly disabled?: boolean;
  },
) =>
  Pressable(h, {
    onPress: o.disabled === true ? undefined : o.onPress,
    props: { disabled: o.disabled === true, hitSlop: 8, pressedStyle: { opacity: 0.7 } },
  })
    .key(o.key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', o.label)
    .prop('accessibilityState', { disabled: o.disabled === true });

/** An icon button that copies a reply and shows a check for a moment. */
export const copyAction = <M>(h: ThemedH<M>, o: CopyActionOptions<M>) => {
  const s = blockReply(h.reads.theme);
  const { theme } = h.reads;
  const labelled = o.labelled === true;
  const target = iconTarget(h, {
    key: o.key,
    label: o.copied ? `Copied: ${o.label}` : o.label,
    onPress: o.onPress,
  });
  return target.style(labelled ? s.copyPill.view : s.action.view).children(
    uiIcon(h, {
      icon: o.copied ? Check : Copy,
      size: 14,
      color: labelled ? theme.fg : theme.fgMuted,
    }),
    labelled && h.text.style(s.copyPill.text).children(o.copied ? 'Copied' : 'Copy'),
  );
};

export type IconActionOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly icon: IconOptions['icon'];
  readonly onPress: M;
  readonly pressed?: boolean | undefined;
  readonly disabled?: boolean | undefined;
};

/** A 28 point icon button under a reply. */
export const iconAction = <M>(h: ThemedH<M>, o: IconActionOptions<M>) => {
  const s = blockReply(h.reads.theme);
  const { theme } = h.reads;
  return iconTarget(h, {
    key: o.key,
    label: o.label,
    onPress: o.onPress,
    disabled: o.disabled === true,
  })
    .prop('accessibilityState', { disabled: o.disabled === true, selected: o.pressed === true })
    .style({ ...s.action.view, ...(o.disabled === true ? s.actionOff.view : {}) })
    .children(
      uiIcon(h, { icon: o.icon, size: 14, color: o.pressed === true ? theme.fg : theme.fgMuted }),
    );
};

/** The sparkle disc beside an assistant message. */
export const assistantDisc = <M>(h: ThemedH<M>, icon: IconOptions['icon']) => {
  const s = blockReply(h.reads.theme);
  return h.view
    .prop('accessibilityElementsHidden', true)
    .style({
      ...s.disc.view,
      backgroundColor: nativeColor(BlockColors.withAlpha(BlockReplyData.SUCCESS, 0.15)),
    })
    .children(uiIcon(h, { icon, size: 14, color: nativeColor(BlockReplyData.SUCCESS) }));
};

export type SourceStripOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly sources: ReadonlyArray<Source>;
  readonly open: boolean;
  readonly onToggle: M;
  readonly lit: number;
};

/** The "n sources" toggle and the cards it opens. */
export const sourceStrip = <M>(h: ThemedH<M>, o: SourceStripOptions<M>) => {
  const s = blockReply(h.reads.theme);
  const { theme } = h.reads;
  const cards = h.view
    .key(`${o.key}-panel`)
    .style(s.cards.view)
    .children(
      o.sources.map((src) => {
        const colors = BlockReplyData.SOURCE_COLORS[src.tone];
        return h.view
          .key(`${o.key}-card-${src.n}`)
          .prop('accessible', true)
          .prop('accessibilityLabel', `Source ${src.n}: ${src.title}, ${src.where}`)
          .style({ ...s.card.view, ...(o.lit === src.n ? s.cardLit.view : {}) })
          .children(
            h.view
              .style({ ...s.cardTile.view, backgroundColor: nativeColor(colors.wash) })
              .children(
                h.text
                  .style({ ...s.cardTile.text, color: nativeColor(colors.ink) })
                  .children(String(src.n)),
              ),
            h.view
              .style(s.cardText.view)
              .children(
                h.text.prop('numberOfLines', 1).style(s.cardTitle.text).children(src.title),
                h.text.prop('numberOfLines', 1).style(s.cardWhere.text).children(src.where),
              ),
          );
      }),
    );
  const stack = h.view
    .prop('accessibilityElementsHidden', true)
    .style(s.stack.view)
    .children(
      o.sources.map((src, i) =>
        h.view.key(`stack-${src.n}`).style({
          ...s.stackDisc.view,
          ...(i > 0 ? s.stackOverlap.view : {}),
          backgroundColor: nativeColor(BlockReplyData.SOURCE_COLORS[src.tone].dot),
        }),
      ),
    );
  return h.view
    .key(o.key)
    .style(s.sources.view)
    .children(
      Pressable(h, { onPress: o.onToggle, props: { pressedStyle: { opacity: 0.8 } } })
        .key(`${o.key}-toggle`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${o.label}, ${o.sources.length} sources`)
        .prop('accessibilityState', { expanded: o.open })
        .style({ ...s.sourceToggle.view, ...(o.open ? s.sourceToggleOpen.view : {}) })
        .children(
          uiIcon(h, { icon: Database, size: 14, color: nativeColor(BlockReplyData.SUCCESS) }),
          h.text.style(s.sourceLabel.text).children(o.label),
          stack,
          h.text.style(s.sourceCount.text).children(`${o.sources.length} sources`),
          uiIcon(h, { icon: ChevronDown, size: 14, color: theme.fgMuted }),
        ),
      o.open && cards,
    );
};

export type ThoughtOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly open: boolean;
  readonly onToggle: M;
  readonly text: string;
  readonly pending?: boolean | undefined;
};

/** The "Thought for" disclosure. */
export const thought = <M>(h: ThemedH<M>, o: ThoughtOptions<M>) => {
  const s = blockReply(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .key(o.key)
    .style(s.thought.view)
    .children(
      o.pending === true
        ? h.view
            .prop('accessibilityRole', 'text')
            .prop('accessibilityLabel', o.label)
            .style(s.thoughtPending.view)
            .children(
              uiIcon(h, { icon: Lightbulb, size: 14, color: theme.fgMuted }),
              h.text.style(s.thoughtPending.text).children(o.label),
            )
        : Pressable(h, { onPress: o.onToggle, props: { pressedStyle: { opacity: 0.8 } } })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', o.label)
            .prop('accessibilityState', { expanded: o.open })
            .style(s.thoughtButton.view)
            .children(
              uiIcon(h, { icon: Lightbulb, size: 14, color: o.open ? theme.fg : theme.fgMuted }),
              h.text
                .style({ ...s.thoughtButton.text, ...(o.open ? s.thoughtOpen.text : {}) })
                .children(o.label),
              uiIcon(h, { icon: ChevronDown, size: 12, color: o.open ? theme.fg : theme.fgMuted }),
            ),
      o.open &&
        o.pending !== true &&
        h.text.style({ ...s.thoughtText.view, ...s.thoughtText.text }).children(o.text),
    );
};

export type SendButtonOptions<M> = {
  readonly key: string;
  readonly label: string;
  readonly busy: boolean;
  readonly disabled: boolean;
  readonly onSend: M;
  readonly onStop: M;
  readonly small?: boolean | undefined;
};

/** The arrow that sends, which becomes the stop square while a reply streams. */
export const sendButton = <M>(h: ThemedH<M>, o: SendButtonOptions<M>) => {
  const s = blockReply(h.reads.theme);
  const { theme } = h.reads;
  const size = o.small === true ? s.small.view : {};
  if (o.busy) {
    return iconTarget(h, { key: `${o.key}-stop`, label: 'Stop the reply', onPress: o.onStop })
      .style({ ...s.send.view, ...s.sendStop.view, ...size })
      .children(AgentKit.stopGlyph(h, theme.fgMuted, 10));
  }
  return iconTarget(h, {
    key: `${o.key}-send`,
    label: o.label,
    onPress: o.onSend,
    disabled: o.disabled,
  })
    .style({
      ...s.send.view,
      backgroundColor: theme.accent,
      ...(o.disabled ? s.sendOff.view : {}),
      ...size,
    })
    .children(uiIcon(h, { icon: ArrowUp, size: 16, color: theme.onAccent }));
};
