import type { IxSignaturePadPreviewOptions } from '@repo/design-system/ui/ix-signature-pad-options';
import * as IxSignaturePadState from '@repo/design-system/ui/ix-signature-pad-state';
import { ixSignaturePad } from '@repo/design-system/ui/styles/ix-signature-pad';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const origins = new Map<string, { readonly left: number; readonly top: number }>();

/**
 * Keeps the drawing area's viewport origin, so pointer payloads (viewport
 * coordinates) can be turned into area-local stroke points.
 */
export const trackSignatureOrigin = Mount.make(
  'IxSignaturePadOrigin',
  { args: { id: Schema.String } },
  (node: unknown, args) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const measure = () => {
        const rect = node.getBoundingClientRect();
        origins.set(args.id, { left: rect.left, top: rect.top });
      };
      measure();
      node.addEventListener('pointerenter', measure);
      node.addEventListener('pointerdown', measure, true);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          node.removeEventListener('pointerenter', measure);
          node.removeEventListener('pointerdown', measure, true);
          origins.delete(args.id);
        }),
      );
      return yield* Effect.never;
    }).pipe(Effect.scoped),
);

export function signatureLocalPoint(id: string, point: { readonly x: number; readonly y: number }) {
  const origin = origins.get(id);
  return { x: point.x - (origin?.left ?? 0), y: point.y - (origin?.top ?? 0) };
}

export function signatureActionButton<M>(h: Html.H<M>, ariaLabel: string, disabled: boolean) {
  return h.button.attrs({
    type: 'button',
    'aria-label': ariaLabel,
    disabled: disabled ? '' : undefined,
  });
}

export function renderSignaturePadPreview<M>(h: Html.H<M>, options: IxSignaturePadPreviewOptions) {
  if (options.strokes.length === 0) {
    return null;
  }
  const { x, y, width, height } = IxSignaturePadState.resolveSignaturePadFrame(
    options.strokes,
    options.padding ?? 4,
  );
  return h.div.class(stylex.props(ixSignaturePad.preview).className, options.className).children(
    h.svg
      .attrs({
        role: 'img',
        'aria-label': options.label ?? 'Signature preview',
        viewBox: `${x} ${y} ${width} ${height}`,
        width: String(width),
        height: String(options.height ?? Math.min(height, 48)),
      })
      .children(
        options.strokes.map((stroke, index) =>
          h.path.key(`preview-${index}`).attrs({
            d: IxSignaturePadState.getSignaturePadStrokePath(stroke),
            fill: stroke.color ?? options.color ?? 'currentColor',
          }),
        ),
      ),
  );
}
