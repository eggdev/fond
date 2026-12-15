import type { BlockModelPickerOptions } from '@repo/design-system/ui/block-model-picker-options';
import * as BlockModelPickerState from '@repo/design-system/ui/block-model-picker-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockModelPickerWeb as web } from '@repo/design-system/ui/web/internal/block-model-picker.stylex';
import { popover } from '@repo/design-system/ui/web/popover';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { spinner } from '@repo/design-system/ui/web/spinner';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const dotColor = (slot: number) => `var(--data-${slot}-fill)`;

const Control = Html.component(BlockModelPickerState.blockModelPickerSpec).make({
  ...BlockModelPickerState.blockModelPickerState,
  view: (h, model) => {
    const { props } = h;
    const v = BlockModelPickerState.blockModelPickerView(props);
    const { l, mdl, eff } = v;

    const modelRow = (m: (typeof props.models)[number]) => {
      const selected = m.id === props.modelId;
      return h.button
        .key(`model-${m.id}`)
        .attrs({ type: 'button', role: 'radio', 'aria-checked': selected ? 'true' : 'false' })
        .disabled(props.pending)
        .class(
          css(
            web.modelItem,
            selected && web.modelItemOn,
            blockChromeWeb.interactive,
            blockChromeWeb.buttonReset,
            props.pending && (selected ? web.modelItemOnDisabled : web.modelItemDisabled),
            props.pending && blockChromeWeb.disabled,
          ),
        )
        .on('click', BlockModelPickerState.BlockModelPickerMessage.PickedModel({ id: m.id }))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.dot, web.dotRow))
            .style({ backgroundColor: dotColor(v.slotOf(m.id)) }),
          h.span
            .class(css(web.modelText))
            .children(
              h.span
                .class(css(web.modelName, props.pending && web.modelNameDisabled))
                .children(m.name),
              h.span.class(css(web.modelBlurb, blockChromeWeb.truncate)).children(m.blurb),
            ),
          selected &&
            icon(h, {
              icon: Check,
              size: 16,
              color: props.pending ? 'var(--fg-muted)' : 'var(--fg)',
            }),
        );
    };

    const effortRow = h.div.class(css(web.effortBar)).children(
      h.span.class(css(web.effortLabel)).children(l.effort),
      h.div
        .attrs({
          role: 'radiogroup',
          'aria-label': l.effort,
          'aria-disabled': props.pending ? 'true' : undefined,
        })
        .class(css(web.effortGroup))
        .children(
          props.efforts.map((e) => {
            const on = props.effort === e.id;
            return h.button
              .key(`effort-${e.id}`)
              .attrs({ type: 'button', role: 'radio', 'aria-checked': on ? 'true' : 'false' })
              .disabled(props.pending)
              .class(
                css(
                  web.effortBtn,
                  on && web.effortBtnOn,
                  blockChromeWeb.interactive,
                  blockChromeWeb.buttonReset,
                  props.pending && web.effortBtnDisabled,
                  props.pending && blockChromeWeb.disabled,
                ),
              )
              .on('click', BlockModelPickerState.BlockModelPickerMessage.PickedEffort({ id: e.id }))
              .children(e.label);
          }),
        ),
    );

    const picker = popover(h, {
      key: 'model-picker-popover',
      open: model.open,
      onOpenChange: (open) => BlockModelPickerState.BlockModelPickerMessage.Opened({ open }),
      align: 'end',
      view: (p) =>
        h.div.class(css(web.contents)).children(
          p
            .trigger(
              h.button
                .attr('type', 'button')
                .attr('aria-label', v.trigger)
                .attr('aria-busy', props.pending ? 'true' : undefined)
                .class(css(web.trigger, blockChromeWeb.interactive)),
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.dot))
                .style({ backgroundColor: dotColor(v.slotOf(mdl?.id ?? '')) }),
              h.span.class(css(web.triggerName, blockChromeWeb.truncate)).children(mdl?.name ?? ''),
              h.span.class(css(web.triggerEffort)).children(eff?.label ?? ''),
              props.pending
                ? spinner(h, { size: 'sm', label: l.saving })
                : icon(h, { icon: ChevronDown, size: 14, color: 'var(--fg-muted)' }),
            ),
          p.content({ className: css(web.popoverContent) })?.children(
            h.div
              .attrs({
                role: 'radiogroup',
                'aria-label': l.model,
                'aria-disabled': props.pending ? 'true' : undefined,
              })
              .class(css(web.modelList))
              .children(
                ...v.makers.flatMap((maker) => [
                  h.p.key(`maker-${maker}`).class(css(web.makerHeading)).children(maker),
                  ...props.models.filter((m) => m.maker === maker).map(modelRow),
                ]),
              ),
            effortRow,
            props.pending &&
              h.div
                .attr('role', 'status')
                .class(css(web.savingBar))
                .children(spinner(h, { size: 'sm' }).attr('aria-hidden', 'true'), l.saving),
          ),
        ),
    });

    const ready = () =>
      h.div.class(css(web.readyBody)).children(
        h.p.class(css(web.blurb)).children(v.about),
        h.dl.class(css(web.statsGrid)).children(
          v.stats.map((s) =>
            h.div
              .key(s.key)
              .class(css(web.statCell))
              .children(
                h.dt.class(css(web.statLabel)).children(s.label),
                h.dd
                  .class(css(web.statValue, blockChromeWeb.tabular))
                  .children(rollingNumber(h, { key: `${s.key}-value`, text: s.value })),
                h.dd.class(css(web.statSub)).children(s.sub),
              ),
          ),
        ),
        props.note !== '' && h.p.class(css(blockChrome.mutedSmall)).children(props.note),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(v.announcement),
      );

    return h.section
      .attr('aria-labelledby', h.id('model-picker-title'))
      .attr('aria-busy', props.status === 'loading' ? 'true' : undefined)
      .class(css(blockChrome.card, web.cardBody), props.className)
      .children(
        h.div
          .class(css(web.topRow))
          .children(
            h.h2
              .attr('id', h.id('model-picker-title'))
              .class(css(blockChrome.title))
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
export function blockModelPicker<M>(h: Html.H<M>, options: BlockModelPickerOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockModelPickerState.blockModelPickerProps(options),
    onEmit: BlockModelPickerState.blockModelPickerEmit(options),
  });
}
