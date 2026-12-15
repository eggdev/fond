import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { DataSlot } from '@repo/design-system/ui/block-colors';
import type { BlockModelPickerOptions } from '@repo/design-system/ui/block-model-picker-options';
import * as BlockModelPickerState from '@repo/design-system/ui/block-model-picker-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import { popover } from '@repo/design-system/ui/native/popover';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;

const Control = Native.component({
  ...BlockModelPickerState.blockModelPickerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockModelPickerState.blockModelPickerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { props } = h;
    const v = BlockModelPickerState.blockModelPickerView(props);
    const { l, mdl, eff } = v;
    const dot = (slot: DataSlot) => theme[`data${slot}Fill`];

    const caption = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: NativeTokens.nativeMetrics.textCaption,
      lineHeight: NativeTokens.nativeMetrics.captionLineHeight,
      color: theme.fgMuted,
    };
    const label = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: NativeTokens.nativeMetrics.textLabel,
      lineHeight: NativeTokens.nativeMetrics.labelLineHeight,
      color: theme.fg,
    };

    const modelRow = (m: (typeof props.models)[number]) => {
      const selected = m.id === props.modelId;
      return Pressable(h, {
        onPress: BlockModelPickerState.BlockModelPickerMessage.PickedModel({ id: m.id }),
        props: { disabled: props.pending, pressedStyle: { backgroundColor: theme.press } },
      })
        .key(`model-${m.id}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'radio')
        .prop('accessibilityLabel', `${m.name}: ${m.blurb}`)
        .prop('accessibilityState', { checked: selected, disabled: props.pending })
        .style({
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: sp * 3,
          minHeight: NativeTokens.nativeMetrics.controlHeight,
          paddingHorizontal: sp * 3,
          paddingVertical: sp * 2,
          borderRadius: NativeTokens.nativeMetrics.radiusControl,
          backgroundColor: selected ? theme.press : 'transparent',
        })
        .children(
          h.view.style({
            width: sp * 2,
            height: sp * 2,
            borderRadius: NativeTokens.nativeMetrics.radiusPill,
            marginTop: sp * 2,
            backgroundColor: dot(v.slotOf(m.id)),
          }),
          h.view.style({ flex: 1, minWidth: 0 }).children(
            h.text
              .style({
                ...label,
                fontWeight: '500',
                color: props.pending ? theme.fgMuted : theme.fg,
              })
              .children(m.name),
            h.text.prop('numberOfLines', 1).style(caption).children(m.blurb),
          ),
          selected &&
            icon(h, { icon: Check, size: 16, color: props.pending ? theme.fgMuted : theme.fg }),
        );
    };

    const effortRow = h.view
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: sp * 3,
        paddingHorizontal: sp * 4,
        paddingVertical: sp * 2,
        borderTopWidth: NativeTokens.nativeMetrics.hairline,
        borderColor: theme.line,
      })
      .children(
        h.text.style(caption).children(l.effort),
        h.view
          .prop('accessibilityRole', 'radiogroup')
          .prop('accessibilityLabel', l.effort)
          .style({
            flexDirection: 'row',
            gap: sp,
            padding: sp,
            borderRadius: NativeTokens.nativeMetrics.radiusControl,
            backgroundColor: theme.press,
          })
          .children(
            props.efforts.map((e) => {
              const on = props.effort === e.id;
              return Pressable(h, {
                onPress: BlockModelPickerState.BlockModelPickerMessage.PickedEffort({ id: e.id }),
                props: { disabled: props.pending, pressedStyle: { opacity: 0.85 } },
              })
                .key(`effort-${e.id}`)
                .prop('accessible', true)
                .prop('accessibilityRole', 'radio')
                .prop('accessibilityLabel', `${e.label}, ${e.note}`)
                .prop('accessibilityState', { checked: on, disabled: props.pending })
                .style({
                  minHeight: NativeTokens.nativeMetrics.controlHeight,
                  minWidth: NativeTokens.nativeMetrics.controlHeight,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: sp * 3,
                  borderRadius: NativeTokens.nativeMetrics.radiusControl,
                  backgroundColor: on ? theme.bg : 'transparent',
                })
                .children(
                  h.text
                    .style({
                      ...caption,
                      fontWeight: '500',
                      color: on && !props.pending ? theme.fg : theme.fgMuted,
                    })
                    .children(e.label),
                );
            }),
          ),
      );

    const picker = popover(h, {
      key: 'model-picker-popover',
      open: model.open,
      onOpenChange: (open) => BlockModelPickerState.BlockModelPickerMessage.Opened({ open }),
      view: (p) =>
        h.view.children(
          p
            .trigger(
              h.view
                .prop('accessibilityLabel', v.trigger)
                .prop('accessibilityState', { busy: props.pending })
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: sp * 2,
                  minHeight: NativeTokens.nativeMetrics.controlHeight,
                  paddingHorizontal: sp * 3,
                  borderRadius: NativeTokens.nativeMetrics.radiusControl,
                  borderWidth: NativeTokens.nativeMetrics.hairline,
                  borderColor: theme.line,
                  alignSelf: 'flex-start',
                  maxWidth: '100%',
                }),
            )
            .children(
              h.view.style({
                width: sp * 2,
                height: sp * 2,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                backgroundColor: dot(v.slotOf(mdl?.id ?? '')),
              }),
              h.text
                .prop('numberOfLines', 1)
                .style({ ...label, fontWeight: '500', flexShrink: 1 })
                .children(mdl?.name ?? ''),
              h.text.style({ ...label, color: theme.fgMuted }).children(eff?.label ?? ''),
              props.pending
                ? spinner(h, { size: 'sm', label: l.saving })
                : icon(h, { icon: ChevronDown, size: 14, color: theme.fgMuted }),
            ),
          p.content()?.children(
            h.scroll
              .prop('accessibilityRole', 'radiogroup')
              .prop('accessibilityLabel', l.model)
              .style({ maxHeight: sp * 80, width: sp * 80, padding: sp * 2 })
              .children(
                ...v.makers.flatMap((maker) => [
                  h.text
                    .key(`maker-${maker}`)
                    .style({
                      ...caption,
                      paddingHorizontal: sp * 3,
                      paddingTop: sp * 2,
                      paddingBottom: sp,
                    })
                    .children(maker),
                  ...props.models.filter((m) => m.maker === maker).map(modelRow),
                ]),
              ),
            effortRow,
            props.pending &&
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: sp * 2,
                  paddingHorizontal: sp * 4,
                  paddingVertical: sp * 2,
                  borderTopWidth: NativeTokens.nativeMetrics.hairline,
                  borderColor: theme.line,
                })
                .children(
                  spinner(h, { size: 'sm' })
                    .prop('accessible', false)
                    .prop('accessibilityElementsHidden', true),
                  h.text
                    .prop('accessibilityLiveRegion', 'polite')
                    .style(caption)
                    .children(l.saving),
                ),
          ),
        ),
    });

    const ready = () =>
      h.view.style({ gap: sp * 4 }).children(
        h.text.style({ ...label, color: theme.fgMuted }).children(v.about),
        h.view
          .style({
            borderRadius: NativeTokens.nativeMetrics.radiusSurface,
            borderWidth: NativeTokens.nativeMetrics.hairline,
            borderColor: theme.line,
            overflow: 'hidden',
          })
          .children(
            v.stats.map((s, i) =>
              h.view
                .key(s.key)
                .style({
                  paddingHorizontal: sp * 4,
                  paddingVertical: sp * 3,
                  gap: sp,
                  borderBottomWidth:
                    i < v.stats.length - 1 ? NativeTokens.nativeMetrics.hairline : 0,
                  borderColor: theme.line,
                })
                .children(
                  h.text.style(caption).children(s.label),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textTitle,
                      lineHeight: NativeTokens.nativeMetrics.titleLineHeight,
                      fontWeight: '600',
                      fontVariant: ['tabular-nums'],
                      color: theme.fg,
                    })
                    .children(rollingNumber(h, { key: `${s.key}-value`, text: s.value })),
                  h.text.style(caption).children(s.sub),
                ),
            ),
          ),
        props.note !== '' && h.text.style(chrome.mutedSmall.text).children(props.note),
      );

    return h.view
      .prop('accessibilityLabel', props.title)
      .style({ ...chrome.card.view, padding: sp * 5, gap: sp * 4 })
      .children(
        h.view
          .style({ gap: sp * 3 })
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(chrome.title.text)
              .children(props.title),
            props.status === 'ready' && mdl !== undefined && picker,
          ),
        statusBody(h, {
          status: props.status,
          errorMessage: props.errorMessage,
          retry: props.canRetry
            ? BlockModelPickerState.BlockModelPickerMessage.Retried()
            : undefined,
          empty: props.empty,
          isEmpty: mdl === undefined,
          labels: l,
          rows: 3,
          ready,
        }),
      );
  },
});

/**
 * Model picker: pick the model and effort an assistant uses, and compare the
 * context window and prices. The caller owns the choice and answers
 * `onModelChange` and `onEffortChange`.
 */
export function blockModelPicker<M>(h: ThemedH<M>, options: BlockModelPickerOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockModelPickerState.blockModelPickerProps(options),
    onEmit: BlockModelPickerState.blockModelPickerEmit(options),
  });
}
