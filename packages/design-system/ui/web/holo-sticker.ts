import type { HoloStickerOptions } from '@repo/design-system/ui/holo-sticker-options';
import * as HoloStickerState from '@repo/design-system/ui/holo-sticker-state';
import { holoSticker as holoStickerStyles } from '@repo/design-system/ui/styles/micro-craft';
import { microCraftWeb } from '@repo/design-system/ui/web/internal/micro-craft.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

/** The dots sit on a 100-unit square: eight units apart, the matrix centered. */
const PITCH = 8;
const ORIGIN_X = (100 - (HoloStickerState.HOLO_COLUMNS - 1) * PITCH) / 2;
const ORIGIN_Y = (100 - (HoloStickerState.HOLO_ROWS - 1) * PITCH) / 2;

/** Reports where the pointer is over the stage. Touch and pen follow it too, as pointer events carry all three. */
const watchTilt = Mount.makeStream(
  'HoloStickerTilt',
  { args: { enabled: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof HoloStickerState.holoStickerMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let { enabled } = first;
        const abort = new AbortController();
        const listen = { signal: abort.signal };
        const aim = (event: PointerEvent) => {
          if (!enabled) {
            return;
          }
          const aimed = HoloStickerState.holoPointerAim(
            { x: event.clientX, y: event.clientY },
            node.getBoundingClientRect(),
          );
          Queue.offerUnsafe(queue, HoloStickerState.holoStickerMessage.Aimed(aimed));
        };
        node.addEventListener('pointermove', aim, listen);
        node.addEventListener('pointerdown', aim, listen);
        node.addEventListener(
          'pointerleave',
          () => Queue.offerUnsafe(queue, HoloStickerState.holoStickerMessage.Rested()),
          listen,
        );
        node.addEventListener(
          'pointercancel',
          () => Queue.offerUnsafe(queue, HoloStickerState.holoStickerMessage.Rested()),
          listen,
        );
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              ({ enabled } = next);
            }),
          ),
        );
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
      }),
    ),
);

const HoloStickerControl = Html.component(HoloStickerState.holoStickerSpec).make({
  init: () => HoloStickerState.holoStickerInit(),
  update: {
    Aimed: ($, { x, y }) => $.evolve(HoloStickerState.aimHoloSticker($.model, x, y)),
    Rested: ($) => $.evolve({ x: 0, y: 0, engaged: false }),
  },
  parts: (p, model) => ({
    ...HoloStickerState.deriveHoloSticker(p.props, model),
    still: p.props.still,
    stage: p.part('div', (div) => div.onMount(watchTilt({ enabled: !p.props.still }))),
  }),
});

function dots<M>(h: Html.H<M>) {
  return HoloStickerState.HOLO_DOTS.map((dot) =>
    h.circle.key(`dot-${dot.col}-${dot.row}`).attrs({
      cx: String(ORIGIN_X + dot.col * PITCH),
      cy: String(ORIGIN_Y + dot.row * PITCH),
      r: '2.6',
      fill: 'currentColor',
      opacity: dot.on ? '0.98' : '0.1',
    }),
  );
}

export function holoSticker<M>(h: Html.H<M>, options: HoloStickerOptions) {
  const label = options.label ?? 'Holographic foil sticker';
  const side = `calc(var(--spacing) * ${options.size ?? 32})`;
  return HoloStickerControl(h, {
    key: options.key,
    props: { still: options.still ?? false },
    view: (parts) =>
      parts
        .stage(h.div)
        .attrs({ role: 'img', 'aria-label': label, 'data-slot': 'holo-sticker' })
        .class(
          stylex.props(holoStickerStyles.stage, microCraftWeb.holoStage).className,
          options.className,
        )
        .children(
          h.div
            .key('sway')
            .class(stylex.props(!parts.engaged && !parts.still && microCraftWeb.holoSway).className)
            .style({ width: side, height: side })
            .children(
              h.div
                .key('sticker')
                .attr('aria-hidden', 'true')
                .attr('data-engaged', parts.engaged ? 'true' : 'false')
                .class(stylex.props(holoStickerStyles.sticker, microCraftWeb.holoTilt).className)
                .style({
                  width: '100%',
                  height: '100%',
                  '--rx': `${parts.rotateX}deg`,
                  '--ry': `${parts.rotateY}deg`,
                  '--gx': String(parts.glareX),
                  '--gy': String(parts.glareY),
                })
                .children(
                  h.div
                    .key('body')
                    .class(stylex.props(holoStickerStyles.body, microCraftWeb.holoBody).className)
                    .children(
                      h.div
                        .key('face')
                        .class(
                          stylex.props(holoStickerStyles.face, microCraftWeb.holoFace).className,
                        ),
                      h.div
                        .key('sheen')
                        .class(
                          stylex.props(holoStickerStyles.layer, microCraftWeb.holoSheen).className,
                        ),
                      h.svg
                        .key('dots')
                        .attrs({ viewBox: '0 0 100 100', width: '100%', height: '100%' })
                        .class(
                          stylex.props(holoStickerStyles.layer, microCraftWeb.holoDots).className,
                        )
                        .children(dots(h)),
                      h.div
                        .key('glare')
                        .class(
                          stylex.props(holoStickerStyles.layer, microCraftWeb.holoGlare).className,
                        ),
                    ),
                  h.div.key('flap').class(stylex.props(microCraftWeb.holoFlap).className),
                ),
            ),
        ),
  });
}
