import type {
  IxSignaturePadOptions,
  IxSignaturePadPreviewOptions,
  SignaturePadColorPreset,
  SignaturePadStroke,
  SignaturePadWidthPreset,
} from '@repo/design-system/ui/ix-signature-pad-options';
import * as IxSignaturePadState from '@repo/design-system/ui/ix-signature-pad-state';
import { ixSignaturePad as ixSignaturePadStyles } from '@repo/design-system/ui/styles/ix-signature-pad';
import { ixActionsWeb } from '@repo/design-system/ui/web/internal/ix-actions.stylex';
import * as IxSignaturePadInput from '@repo/design-system/ui/web/internal/ix-signature-pad-input';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { evolve } from 'effect/ui/UiStruct';

type StrokeStarted = ReturnType<typeof IxSignaturePadState.ixSignaturePadMessage.StrokeStarted>;
type StrokeMoved = ReturnType<typeof IxSignaturePadState.ixSignaturePadMessage.StrokeMoved>;
type UndoRedo =
  | ReturnType<typeof IxSignaturePadState.ixSignaturePadMessage.Undone>
  | ReturnType<typeof IxSignaturePadState.ixSignaturePadMessage.Redone>;

const IxSignaturePadControl = Html.component(IxSignaturePadState.ixSignaturePadSpec).make({
  init: ($) => IxSignaturePadState.ixSignaturePadInit($.props),
  update: {
    LayoutMeasured: ($) => $.model,
    StrokeStarted: ($, { x, y, pointerType }) => {
      if ($.props.disabled || $.props.readOnly) {
        return $.model;
      }
      const nextPoints = IxSignaturePadState.appendLiveSignaturePoint(
        $.props,
        evolve($.model, { livePoints: [] }),
        x,
        y,
      );
      return $.evolve({ drawing: true, livePoints: nextPoints }).emit(
        IxSignaturePadState.ixSignaturePadEvents.StrokeStarted({ pointerType }),
      );
    },
    StrokeMoved: ($, { x, y }) => {
      if (!$.model.drawing || $.props.disabled || $.props.readOnly) {
        return $.model;
      }
      const nextPoints = IxSignaturePadState.appendLiveSignaturePoint($.props, $.model, x, y);
      return nextPoints === $.model.livePoints ? $.model : $.evolve({ livePoints: nextPoints });
    },
    StrokeEnded: ($) => {
      const { nextModel, stroke, nextStrokes } = IxSignaturePadState.commitSignaturePadStroke(
        $.props,
        $.model,
      );
      return stroke && nextStrokes
        ? $.evolve(nextModel).emit(
            IxSignaturePadState.ixSignaturePadEvents.ValueChanged({ value: nextStrokes }),
            IxSignaturePadState.ixSignaturePadEvents.StrokeEnded({ stroke }),
          )
        : $.evolve({ drawing: false, livePoints: [] });
    },
    StrokeDiscarded: ($) => $.evolve({ drawing: false, livePoints: [] }),
    Cleared: ($) => {
      const result = IxSignaturePadState.clearSignaturePad($.props, $.model);
      return result
        ? $.evolve(result.nextModel).emit(
            IxSignaturePadState.ixSignaturePadEvents.ValueChanged({ value: [] }),
          )
        : $.model;
    },
    Undone: ($) => {
      const result = IxSignaturePadState.undoSignaturePad($.props, $.model);
      return result
        ? $.evolve(result.nextModel).emit(
            IxSignaturePadState.ixSignaturePadEvents.ValueChanged({ value: result.nextStrokes }),
          )
        : $.model;
    },
    Redone: ($) => {
      const result = IxSignaturePadState.redoSignaturePad($.props, $.model);
      return result
        ? $.evolve(result.nextModel).emit(
            IxSignaturePadState.ixSignaturePadEvents.ValueChanged({ value: result.nextStrokes }),
          )
        : $.model;
    },
    ColorSelected: ($, { color }) => $.evolve({ selectedColor: color }),
    WidthSelected: ($, { index }) => $.evolve({ selectedWidthIndex: index }),
  },
  parts: (p, model) => {
    const derived = IxSignaturePadState.deriveIxSignaturePad(p.props, model);
    const statusId = p.id('status');
    const areaId = p.id('area');
    return {
      ...derived,
      statusId,
      area: p.part('div', (element) =>
        element
          .onMount(IxSignaturePadInput.trackSignatureOrigin({ id: areaId }))
          .on(
            'pointerdown',
            (event): StrokeStarted | undefined => {
              if (!derived.interactive || (event.pointerType === 'mouse' && event.button !== 0)) {
                return;
              }
              const { x, y } = IxSignaturePadInput.signatureLocalPoint(areaId, event);
              return IxSignaturePadState.ixSignaturePadMessage.StrokeStarted({
                x,
                y,
                pointerType: event.pointerType || 'mouse',
              });
            },
            { capturePointer: true },
          )
          .on('pointermove', (event): StrokeMoved | undefined => {
            if (!derived.isDrawing || !derived.interactive) {
              return;
            }
            const { x, y } = IxSignaturePadInput.signatureLocalPoint(areaId, event);
            return IxSignaturePadState.ixSignaturePadMessage.StrokeMoved({ x, y });
          })
          .on('pointerup', () =>
            derived.isDrawing ? IxSignaturePadState.ixSignaturePadMessage.StrokeEnded() : undefined,
          )
          .on('pointercancel', () =>
            derived.isDrawing
              ? IxSignaturePadState.ixSignaturePadMessage.StrokeDiscarded()
              : undefined,
          )
          .on(
            'keydown',
            (event): UndoRedo | undefined => {
              if (!derived.interactive || !(event.meta || event.ctrl) || event.alt) {
                return;
              }
              const key = event.key.toLowerCase();
              if (key === 'z' && !event.shift && derived.canUndo) {
                return IxSignaturePadState.ixSignaturePadMessage.Undone();
              }
              return (key === 'y' || (key === 'z' && event.shift)) && derived.canRedo
                ? IxSignaturePadState.ixSignaturePadMessage.Redone()
                : undefined;
            },
            { preventDefault: true },
          ),
      ),
      undo: p.part('button', (button) =>
        button.on('click', IxSignaturePadState.ixSignaturePadMessage.Undone()),
      ),
      redo: p.part('button', (button) =>
        button.on('click', IxSignaturePadState.ixSignaturePadMessage.Redone()),
      ),
      clear: p.part('button', (button) =>
        button.on('click', IxSignaturePadState.ixSignaturePadMessage.Cleared()),
      ),
      selectColor: p.part('button', (button, color: string) =>
        button.on('click', IxSignaturePadState.ixSignaturePadMessage.ColorSelected({ color })),
      ),
      selectWidth: p.part('button', (button, index: number) =>
        button.on('click', IxSignaturePadState.ixSignaturePadMessage.WidthSelected({ index })),
      ),
    };
  },
});

type SignaturePadParts = Parameters<Parameters<typeof IxSignaturePadControl>[1]['view']>[0];

function actionBtn<M>(h: Html.H<M>, ariaLabel: string, disabled: boolean) {
  return IxSignaturePadInput.signatureActionButton(h, ariaLabel, disabled).class(
    stylex.props(
      ixSignaturePadStyles.actionButton,
      ixActionsWeb.interactive,
      disabled && ixSignaturePadStyles.actionButtonDisabled,
      disabled && ixActionsWeb.disabled,
    ).className,
  );
}

function renderToolbar<M>(
  h: Html.H<M>,
  parts: SignaturePadParts,
  colors: ReadonlyArray<SignaturePadColorPreset>,
  widths: ReadonlyArray<SignaturePadWidthPreset>,
  onSave?: (strokes: ReadonlyArray<SignaturePadStroke>) => M | undefined,
) {
  return h.div.class(stylex.props(ixSignaturePadStyles.toolbar).className).children(
    h.div
      .attrs({ role: 'group', 'aria-label': 'Ink color' })
      .class(stylex.props(ixSignaturePadStyles.controlGroup).className)
      .children(
        colors.map((preset) => {
          const active = parts.selectedColor === preset.value;
          const btn = h.button
            .key(`color-${preset.value}`)
            .attrs({
              type: 'button',
              'aria-label': preset.label,
              'aria-pressed': `${active}`,
              disabled: parts.interactive ? undefined : '',
            })
            .class(
              stylex.props(
                ixSignaturePadStyles.swatchButton,
                ixActionsWeb.interactive,
                active && ixSignaturePadStyles.swatchButtonActive,
                !parts.interactive && ixSignaturePadStyles.actionButtonDisabled,
                !parts.interactive && ixActionsWeb.disabled,
              ).className,
            );
          return parts
            .selectColor(btn, preset.value)
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(stylex.props(ixSignaturePadStyles.swatchDot).className)
                .style({ backgroundColor: preset.value }),
            );
        }),
      ),
    h.div
      .attrs({ role: 'group', 'aria-label': 'Stroke width' })
      .class(stylex.props(ixSignaturePadStyles.controlGroup).className)
      .children(
        widths.map((preset, index) => {
          const active = parts.selectedWidthIndex === index;
          return parts
            .selectWidth(
              h.button
                .key(`width-${preset.label}`)
                .attrs({
                  type: 'button',
                  'aria-label': `Stroke width: ${preset.label}`,
                  'aria-pressed': `${active}`,
                  disabled: parts.interactive ? undefined : '',
                })
                .class(
                  stylex.props(
                    ixSignaturePadStyles.widthButton,
                    ixActionsWeb.interactive,
                    active && ixSignaturePadStyles.widthButtonActive,
                    !parts.interactive && ixSignaturePadStyles.actionButtonDisabled,
                    !parts.interactive && ixActionsWeb.disabled,
                  ).className,
                ),
              index,
            )
            .children(preset.label);
        }),
      ),
    h.div
      .attrs({ role: 'group', 'aria-label': 'Signature actions' })
      .class(stylex.props(ixSignaturePadStyles.controlGroup).className)
      .children(
        parts.undo(actionBtn(h, 'Undo', !parts.canUndo || !parts.interactive)).children('Undo'),
        parts.redo(actionBtn(h, 'Redo', !parts.canRedo || !parts.interactive)).children('Redo'),
        parts
          .clear(actionBtn(h, 'Clear signature', parts.isEmpty || !parts.interactive))
          .children('Clear'),
        onSave &&
          actionBtn(h, 'Save signature', parts.isEmpty || parts.disabled)
            .on('click', () => onSave(parts.strokes))
            .children('Save'),
      ),
  );
}

function renderArea<M>(
  h: Html.H<M>,
  parts: SignaturePadParts,
  config: {
    readonly label: string;
    readonly placeholder: string;
    readonly showGuide: boolean;
    readonly height: number | undefined;
  },
) {
  return parts
    .area(
      h.div
        .attrs({
          role: 'application',
          'aria-roledescription': 'signature pad',
          'aria-label': config.label,
          'aria-disabled': parts.disabled ? 'true' : undefined,
          'aria-describedby': parts.statusId,
          tabindex: parts.disabled || parts.readOnly ? '-1' : '0',
          'data-slot': 'signature-pad-area',
        })
        .class(
          stylex.props(
            ixSignaturePadStyles.area,
            ixActionsWeb.signatureArea,
            parts.disabled && ixSignaturePadStyles.areaDisabled,
            parts.disabled && ixActionsWeb.disabled,
            parts.readOnly && ixActionsWeb.signatureAreaReadOnly,
          ).className,
        )
        .style(config.height === undefined ? {} : { height: `${config.height}px` }),
    )
    .children(
      config.showGuide &&
        h.div
          .attr('aria-hidden', 'true')
          .class(stylex.props(ixSignaturePadStyles.guide, ixActionsWeb.signatureOverlay).className)
          .children('×'),
      parts.isEmpty &&
        !parts.isDrawing &&
        h.div
          .attr('aria-hidden', 'true')
          .class(
            stylex.props(ixSignaturePadStyles.placeholder, ixActionsWeb.signatureOverlay).className,
          )
          .children(
            h.span
              .class(stylex.props(ixSignaturePadStyles.placeholderText).className)
              .children(config.placeholder),
          ),
      h.svg
        .attrs({ 'data-slot': 'signature-pad-canvas', 'aria-hidden': 'true' })
        .class(stylex.props(ixActionsWeb.signatureCanvas).className)
        .children(
          parts.strokes.map((stroke, index) =>
            h.path.key(`stroke-${index}`).attrs({
              d: IxSignaturePadState.getSignaturePadStrokePath(stroke),
              fill: stroke.color ?? 'currentColor',
            }),
          ),
          parts.liveStroke &&
            h.path.key('live').attrs({
              d: IxSignaturePadState.getSignaturePadStrokePath(parts.liveStroke),
              fill: parts.liveStroke.color ?? 'currentColor',
            }),
        ),
    );
}

export function ixSignaturePad<M>(h: Html.H<M>, options: IxSignaturePadOptions<M>) {
  const colors = options.colors ?? IxSignaturePadState.SIGNATURE_PAD_COLORS;
  const widths = options.widths ?? IxSignaturePadState.SIGNATURE_PAD_WIDTHS;
  const showControls = options.showControls ?? true;
  const areaConfig = {
    label: options.label ?? 'Signature pad',
    placeholder: options.placeholder ?? 'Sign here',
    showGuide: options.showGuide ?? true,
    height: options.height,
  };

  return IxSignaturePadControl(h, {
    key: options.key,
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ...(options.color === undefined ? {} : { color: options.color }),
      minWidth: options.minWidth ?? 1.4,
      maxWidth: options.maxWidth ?? 3.6,
      smoothing: options.smoothing ?? 0.5,
      disabled: options.disabled ?? false,
      readOnly: options.readOnly ?? false,
    },
    onEmit: {
      ValueChanged: ({ value }) => options.onValueChange?.(value),
      StrokeStarted: ({ pointerType }) => options.onStrokeStart?.({ pointerType }),
      StrokeEnded: ({ stroke }) => options.onStrokeEnd?.(stroke),
    },
    view: (parts) => {
      const countText = `${parts.strokes.length} stroke${parts.strokes.length === 1 ? '' : 's'}`;
      const statusText = `${parts.isEmpty ? 'Empty' : `Signed, ${countText}`}${parts.readOnly ? ', read only' : ''}`;
      return h.div
        .attrs({
          'data-slot': 'signature-pad',
          'data-empty': parts.isEmpty ? 'true' : undefined,
          'data-drawing': parts.isDrawing ? 'true' : undefined,
          'data-disabled': parts.disabled ? 'true' : undefined,
          'data-readonly': parts.readOnly ? 'true' : undefined,
        })
        .class(stylex.props(ixSignaturePadStyles.root).className, options.className)
        .children(
          showControls && renderToolbar(h, parts, colors, widths, options.onSave),
          renderArea(h, parts, areaConfig),
          h.span
            .id(parts.statusId)
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(ixActionsWeb.srOnly).className)
            .children(statusText),
        );
    },
  });
}

export function ixSignaturePadPreview<M>(h: Html.H<M>, options: IxSignaturePadPreviewOptions) {
  return IxSignaturePadInput.renderSignaturePadPreview(h, options);
}
