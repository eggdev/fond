import { Animation, Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import * as NativeTheme from '@repo/design-system/ui/native/theme';
import type { SwipeRowAction, SwipeRowOptions } from '@repo/design-system/ui/swipe-row-options';
import * as SwipeRowState from '@repo/design-system/ui/swipe-row-state';

let swipeScopes = 0;

type ActiveSwipeGesture = {
  readonly startDx: number;
  dragX: number;
  stage: SwipeRowState.SwipeVisualStage;
};

const activeGestures = new Map<string, ActiveSwipeGesture>();
const noSwipeMessage: typeof SwipeRowState.swipeRowMessage.Type | undefined = undefined;

const detentSpring = Animation.spring({
  stiffness: 520,
  damping: 24,
  mass: 0.8,
});

function snapBackTransition(vxPtPerMs: number, reducedMotion: boolean): Animation.Transition {
  if (reducedMotion) {
    return Animation.immediate;
  }
  return Animation.spring({
    stiffness: 420,
    damping: 38,
    mass: 1,
    velocity: SwipeRowState.clampSpringVelocity(vxPtPerMs),
    overshootClamping: true,
  });
}

const SwipeRowControl = Native.component({
  ...SwipeRowState.swipeRowSpec,
  reads: NativeTheme.nativeThemeReads,
}).make({
  init: () => SwipeRowState.initialSwipeRowModel((swipeScopes += 1)),
  update: {
    Started: ($, { stage }) => $.evolve({ stage, settling: false }),
    StageChanged: ($, { stage }) => ($.model.stage === stage ? $.model : $.evolve({ stage })),
    Released: ($, { slot, needsSettle }) => {
      const next = needsSettle
        ? $.evolve({ stage: slot ?? $.model.stage, settling: true })
        : $.evolve({ stage: 'idle', settling: false });
      return slot === null ? next : next.emit(SwipeRowState.swipeRowEvents.Triggered({ slot }));
    },
    Cancelled: ($, { needsSettle }) =>
      needsSettle ? $.evolve({ settling: true }) : $.evolve({ stage: 'idle', settling: false }),
    Settled: ($) => ($.model.settling ? $.evolve({ stage: 'idle', settling: false }) : $.model),
  },
  parts: (p, model) => {
    const surfaceName = `swipe-surface:${model.scope}`;
    const badgeName = `swipe-badge:${model.scope}`;

    return {
      stage: model.stage,
      settling: model.settling,
      badge: p.part('view', (view, armed: boolean, reducedMotion: boolean) =>
        view.pipe(
          Animation.named(badgeName),
          Animation.style(
            {
              opacity: armed ? 1 : 0.45,
              transform: [{ scale: armed ? 1 : 0.88 }],
            },
            armed && !reducedMotion ? detentSpring : Animation.immediate,
          ),
        ),
      ),
      surface: p.part('view', (view, reducedMotion: boolean) =>
        Pan(
          {
            view: view
              .pipe(
                Animation.named(surfaceName),
                Animation.style({ transform: [{ translateX: 0 }] }, Animation.immediate),
              )
              .on('animationEnd', SwipeRowState.swipeRowMessage.Settled()),
          },
          {
            props: {
              axis: 'x',
              threshold: SwipeRowState.swipePanThreshold,
              capture: true,
              cancelable: false,
            },
            onStart: (g) => {
              if (!SwipeRowState.shouldClaimSwipeStart(g.dx, g.dy, g.x0, p.props)) {
                return noSwipeMessage;
              }
              const startDx =
                Math.sign(g.dx) * Math.min(Math.abs(g.dx), SwipeRowState.swipePanThreshold);
              const initialDragX = SwipeRowState.applySwipeResistance(g.dx - startDx, p.props);
              const resolved = SwipeRowState.resolveVisualStage(initialDragX, 'idle', p.props);
              const fallbackStage: SwipeRowState.SwipeVisualStage =
                g.dx > 0 ? 'previewLeading' : 'previewTrailing';
              const initialStage: SwipeRowState.SwipeVisualStage =
                resolved === 'idle' ? fallbackStage : resolved;
              activeGestures.set(surfaceName, {
                startDx,
                dragX: initialDragX,
                stage: initialStage,
              });
              if (initialDragX !== 0) {
                Animation.set(surfaceName, { transform: [{ translateX: initialDragX }] });
              }
              return SwipeRowState.swipeRowMessage.Started({ stage: initialStage });
            },
            onMove: (g) => {
              const active = activeGestures.get(surfaceName);
              if (active === undefined) {
                return noSwipeMessage;
              }
              const effectiveDx = g.dx - active.startDx;
              const dragX = SwipeRowState.applySwipeResistance(effectiveDx, p.props);
              active.dragX = dragX;
              Animation.set(surfaceName, { transform: [{ translateX: dragX }] });

              const nextStage = SwipeRowState.resolveVisualStage(dragX, active.stage, p.props);
              if (nextStage !== active.stage) {
                const nowArmed = SwipeRowState.isArmedStage(nextStage);
                active.stage = nextStage;
                if (nowArmed) {
                  Animation.set(badgeName, {
                    opacity: 1,
                    transform: [{ scale: reducedMotion ? 1 : 1.18 }],
                  });
                } else {
                  const reveal = SwipeRowState.trayRevealProgress(dragX);
                  Animation.set(badgeName, {
                    opacity: reveal.opacity,
                    transform: [{ scale: reveal.scale }],
                  });
                }
                return SwipeRowState.swipeRowMessage.StageChanged({ stage: nextStage });
              }

              if (!SwipeRowState.isArmedStage(nextStage)) {
                const reveal = SwipeRowState.trayRevealProgress(dragX);
                Animation.set(badgeName, {
                  opacity: reveal.opacity,
                  transform: [{ scale: reveal.scale }],
                });
              }
              return noSwipeMessage;
            },
            onEnd: (g) => {
              const active = activeGestures.get(surfaceName);
              activeGestures.delete(surfaceName);
              const effectiveDx = g.dx - (active?.startDx ?? 0);
              const lastDragX =
                active?.dragX ?? SwipeRowState.applySwipeResistance(effectiveDx, p.props);
              const slot = SwipeRowState.resolveSwipeRelease(effectiveDx, g.vx, p.props);
              const needsSettle = Math.abs(lastDragX) >= 0.5 && !reducedMotion;
              Animation.set(
                surfaceName,
                { transform: [{ translateX: 0 }] },
                needsSettle ? snapBackTransition(g.vx, reducedMotion) : Animation.immediate,
              );
              return SwipeRowState.swipeRowMessage.Released({ slot, needsSettle });
            },
            onCancel: () => {
              const active = activeGestures.get(surfaceName);
              activeGestures.delete(surfaceName);
              const lastDragX = active?.dragX ?? 0;
              const needsSettle = Math.abs(lastDragX) >= 0.5 && !reducedMotion;
              Animation.set(
                surfaceName,
                { transform: [{ translateX: 0 }] },
                needsSettle ? snapBackTransition(0, reducedMotion) : Animation.immediate,
              );
              return SwipeRowState.swipeRowMessage.Cancelled({ needsSettle });
            },
          },
        ),
      ),
    };
  },
});

const toneFillers: globalThis.Record<
  SwipeRowState.SwipeActionTone,
  (theme: NativeTokens.NativePalette) => string
> = {
  accent: (theme) => theme.accent,
  success: (theme) => theme.successFill,
  warning: (theme) => theme.warningFill,
  danger: (theme) => theme.danger,
};

const stageActionPickers: globalThis.Record<
  Exclude<SwipeRowState.SwipeVisualStage, 'idle'>,
  <M>(options: SwipeRowOptions<M, unknown>) => SwipeRowAction<M> | undefined
> = {
  previewLeading: (options) => options.leadingPrimary,
  previewTrailing: (options) => options.trailingPrimary,
  leadingPrimary: (options) => options.leadingPrimary,
  leadingSecondary: (options) => options.leadingSecondary,
  trailingPrimary: (options) => options.trailingPrimary,
  trailingSecondary: (options) => options.trailingSecondary,
};

function isLeadingStage(stage: SwipeRowState.SwipeVisualStage): boolean {
  return stage === 'previewLeading' || stage === 'leadingPrimary' || stage === 'leadingSecondary';
}

/**
 * Native dual-threshold swipeable list row driven on the UI thread via
 * `Animation.set` + critically-damped native-driver springs (zero per-frame
 * JS re-renders during drag).
 */
export function swipeRow<M, R = never>(
  h: NativeTheme.ThemedH<M>,
  options: SwipeRowOptions<M, Native.NoTextInput<M, R>>,
) {
  const { theme } = h.reads;
  const reducedMotion = theme.reducedMotion === true;
  const hasLeadingPrimary = options.leadingPrimary !== undefined;
  const hasLeadingSecondary = options.leadingSecondary !== undefined;
  const hasTrailingPrimary = options.trailingPrimary !== undefined;
  const hasTrailingSecondary = options.trailingSecondary !== undefined;
  const enabled = hasLeadingPrimary || hasTrailingPrimary;

  if (!enabled) {
    return h.view.key(options.key).children(options.children);
  }

  return SwipeRowControl(h, {
    key: options.key,
    props: {
      hasLeadingPrimary,
      hasLeadingSecondary,
      hasTrailingPrimary,
      hasTrailingSecondary,
    },
    onEmit: {
      Triggered: ({ slot }) => options[slot]?.onTrigger,
    },
    view: ({ stage, badge, surface }) => {
      const action = stage === 'idle' ? undefined : stageActionPickers[stage](options);
      const armed = SwipeRowState.isArmedStage(stage) && action !== undefined;
      const leading = isLeadingStage(stage);
      const trayBg = armed ? toneFillers[action.tone](theme) : theme.press;
      const trayFg = armed ? theme.onAccent : theme.fgMuted;

      return h.view
        .style({
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: theme.bg,
        })
        .children(
          action &&
            h.view
              .key('tray')
              .prop('accessible', false)
              .prop('accessibilityElementsHidden', true)
              .prop('importantForAccessibility', 'no-hide-descendants')
              .style({
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                backgroundColor: trayBg,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: leading ? 'flex-start' : 'flex-end',
                paddingHorizontal: NativeTokens.nativeMetrics.spacing * 4,
              })
              .children(
                badge(h.view.key('badge'), armed, reducedMotion)
                  .style({
                    minWidth: 52,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 2,
                  })
                  .children(
                    icon(h, { icon: action.icon, size: 20, color: trayFg }),
                    h.text
                      .style({
                        color: trayFg,
                        fontSize: 11,
                        lineHeight: 14,
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontWeight: '600',
                      })
                      .children(action.label),
                  ),
              ),
          surface(h.view.key('surface'), reducedMotion)
            .style({ backgroundColor: theme.bg })
            .children(options.children),
        );
    },
  });
}
