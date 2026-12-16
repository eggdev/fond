import { Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockExplodedViewData from '@repo/design-system/ui/block-exploded-view-data';
import type { BlockExplodedViewOptions } from '@repo/design-system/ui/block-exploded-view-options';
import * as BlockExplodedViewState from '@repo/design-system/ui/block-exploded-view-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check } from 'lucide';

const Control = Native.component({
  ...BlockExplodedViewState.blockExplodedViewSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockExplodedViewState.blockExplodedViewState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const scene = BlockExplodedViewData.explodedSceneAt(model.requestP);
    const p = h.props;
    const { screen } = p;
    const v = BlockExplodedViewState.blockExplodedViewView(p, model);
    const { labels: words, current } = v;

    const mutedSmall = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: NativeTokens.nativeMetrics.textCaption,
      color: theme.fgMuted,
    };

    const faces = [
      h.view
        .style({
          width: '100%',
          height: '100%',
          borderRadius: 24,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          backgroundColor: theme.surface,
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              justifyContent: 'space-between',
              paddingHorizontal: sp * 4,
              paddingTop: sp * 2,
            })
            .children(
              h.text.style(mutedSmall).children(screen.clock),
              h.text.style(mutedSmall).children(screen.place),
            ),
        ),
      h.view
        .style({
          position: 'absolute',
          left: sp * 3,
          right: sp * 3,
          top: sp * 8,
          flexDirection: 'column',
          gap: sp * 2,
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignSelf: 'flex-start',
              gap: sp,
              borderRadius: NativeTokens.nativeMetrics.radiusPill,
              backgroundColor: theme.press,
              padding: 2,
            })
            .children(
              h.view
                .style({
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  backgroundColor: theme.surface,
                  paddingHorizontal: sp * 2,
                  paddingVertical: 2,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textCaption,
                      fontWeight: '500',
                      color: theme.fg,
                    })
                    .children(screen.periods[0]),
                ),
              h.view
                .style({ paddingHorizontal: sp * 2, paddingVertical: 2 })
                .children(h.text.style(mutedSmall).children(screen.periods[1])),
            ),
          h.text.style(mutedSmall).children(screen.totalLabel),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 24,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(v.total),
        ),
      h.view
        .style({
          position: 'absolute',
          left: sp * 3,
          right: sp * 3,
          top: 128,
          height: 80,
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 6,
        })
        .children(
          ...screen.bars.map((d, i) =>
            h.view
              .key(`day-${i}`)
              .style({
                flex: 1,
                height: '100%',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: sp,
              })
              .children(
                h.view.style({
                  width: '100%',
                  height: `${v.heights[i] ?? 0}%`,
                  borderTopLeftRadius: 6,
                  borderTopRightRadius: 6,
                  backgroundColor: theme.data1Fill,
                }),
                h.text.style(mutedSmall).children(d.label),
              ),
          ),
        ),
      h.view
        .style({
          position: 'absolute',
          left: sp * 3,
          right: sp * 3,
          top: 224,
          flexDirection: 'column',
          gap: 6,
        })
        .children(
          ...screen.items.map((item) =>
            h.view
              .key(item.id)
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderRadius: sp * 2,
                backgroundColor: theme.press,
                paddingHorizontal: sp * 2,
                paddingVertical: 6,
              })
              .children(
                h.view.style({ flexDirection: 'column' }).children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textCaption,
                      fontWeight: '500',
                      color: theme.fg,
                    })
                    .children(item.who),
                  h.text.style(mutedSmall).children(item.what),
                ),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: NativeTokens.nativeMetrics.textCaption,
                    fontWeight: '500',
                    fontVariant: ['tabular-nums'],
                    color: theme.fg,
                  })
                  .children(v.amount(item.amount)),
              ),
          ),
        ),
      h.view
        .style({
          position: 'absolute',
          left: sp * 3,
          right: sp * 3,
          bottom: sp * 3,
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 2,
          borderRadius: sp * 3,
          backgroundColor: theme.fg,
          paddingHorizontal: sp * 3,
          paddingVertical: sp * 2,
        })
        .children(
          icon(h, { icon: Check, size: 14, color: theme.surface }),
          h.text
            .style({
              flex: 1,
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: NativeTokens.nativeMetrics.textCaption,
              color: theme.surface,
            })
            .children(screen.notice),
        ),
    ];

    const header = h.view
      .style({ paddingHorizontal: sp * 5, paddingTop: sp * 5 })
      .children(
        h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
        p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
      );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.view
        .prop('accessibilityLabel', p.title)
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry
              ? BlockExplodedViewState.BlockExplodedViewMessage.Retried()
              : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', p.title)
      .style(chrome.card.view)
      .children(
        header,
        Pan(h, {
          onMove: (g) =>
            BlockExplodedViewState.BlockExplodedViewMessage.Scrubbed({
              p: BlockExplodedViewData.explodedClamp(model.requestP + g.dy / 360, 0, 1),
            }),
          onEnd: () =>
            BlockExplodedViewState.BlockExplodedViewMessage.Scrolled({
              step: scene.step,
              focus: scene.focus,
            }),
        })
          .style({
            height: 448,
            marginHorizontal: sp * 5,
            marginTop: sp * 4,
            borderRadius: sp * 3,
            backgroundColor: theme.surfaceRaised,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          })
          .children(
            h.view
              .style({
                position: 'relative',
                width: 192,
                height: 384,
                transform: [{ scale: scene.size }, { translateX: scene.turn * 0.4 }],
              })
              .children(
                ...p.layers.map((layer, i) => {
                  const lift = scene.lift[i] ?? 0;
                  const shade = scene.shade[i] ?? 1;
                  const labelAlpha = scene.label[i] ?? 0;
                  return h.view
                    .key(`layer-${i}`)
                    .style({
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      opacity: shade,
                      transform: [{ translateY: -lift * 5 }],
                    })
                    .children(
                      faces[i],
                      labelAlpha > 0.1 &&
                        h.view
                          .style({
                            position: 'absolute',
                            right: -96,
                            top: 24 + i * 64,
                            borderRadius: NativeTokens.nativeMetrics.radiusPill,
                            borderWidth: 1,
                            borderStyle: 'solid',
                            borderColor: theme.line,
                            backgroundColor: theme.surface,
                            paddingHorizontal: sp * 2,
                            paddingVertical: 2,
                            opacity: labelAlpha,
                          })
                          .children(
                            h.text
                              .style({
                                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                                fontSize: NativeTokens.nativeMetrics.textCaption,
                                fontWeight: '500',
                                color: theme.fg,
                              })
                              .children(layer.name),
                          ),
                    );
                }),
              ),
          ),
        h.view
          .style({
            flexDirection: 'column',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingTop: sp * 3,
            paddingBottom: sp * 5,
          })
          .children(
            h.text
              .style({
                minHeight: 40,
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textLabel,
                color: theme.fgMuted,
              })
              .children(`${current.label}. ${current.text}`),
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp }).children(
              ...p.steps.map((s, i) =>
                button(h, {
                  variant: i === model.step ? 'secondary' : 'ghost',
                  size: 'sm',
                  label: s.label,
                  onPress: BlockExplodedViewState.BlockExplodedViewMessage.StepChosen({
                    step: i,
                    focus: false,
                  }),
                })
                  .key(`step-${i}`)
                  .children(s.label),
              ),
            ),
          ),
      );
  },
});

/**
 * A screen taken apart layer by layer as the frame is dragged, with a caption
 * per step and a step bar that jumps through the story.
 */
export function blockExplodedView<M>(h: ThemedH<M>, options: BlockExplodedViewOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockExplodedViewState.blockExplodedViewProps(options),
    onEmit: BlockExplodedViewState.blockExplodedViewEmit(options),
  });
}
