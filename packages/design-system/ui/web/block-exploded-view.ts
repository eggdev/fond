import * as BlockExplodedViewData from '@repo/design-system/ui/block-exploded-view-data';
import type { BlockExplodedViewOptions } from '@repo/design-system/ui/block-exploded-view-options';
import * as BlockExplodedViewState from '@repo/design-system/ui/block-exploded-view-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockExplodedViewMount from '@repo/design-system/ui/web/internal/block-exploded-view-mount';
import { blockExplodedViewWeb as web } from '@repo/design-system/ui/web/internal/block-exploded-view.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const LAYER_SPOTS: ReadonlyArray<stylex.StyleXStyles> = [
  stylex.create({ s: { bottom: '1.5rem' } }).s,
  stylex.create({ s: { top: '3.5rem' } }).s,
  stylex.create({ s: { top: '9rem' } }).s,
  stylex.create({ s: { top: '15rem' } }).s,
  stylex.create({ s: { bottom: '0.5rem' } }).s,
];

const Control = Html.component(BlockExplodedViewState.blockExplodedViewSpec).make({
  ...BlockExplodedViewState.blockExplodedViewState,
  view: (h, model) => {
    const p = h.props;
    const { screen } = p;
    const v = BlockExplodedViewState.blockExplodedViewView(p, model);
    const { labels: words, current } = v;
    const SECTION = h.id('exploded-view-title');
    const LIVE = h.id('exploded-view-live');
    const goToStep = (to: number) =>
      BlockExplodedViewState.BlockExplodedViewMessage.StepChosen({
        step: BlockExplodedViewData.explodedClamp(to, 0, v.lastStep),
        focus: true,
      });

    const faces = [
      h.div
        .class(css(web.surfaceFace))
        .children(
          h.div
            .class(css(web.statusBar))
            .children(h.span.children(screen.clock), h.span.children(screen.place)),
        ),
      h.div
        .class(css(web.takingsFace))
        .children(
          h.div
            .class(css(web.periodSwitch))
            .children(
              h.span.class(css(web.periodOn)).children(screen.periods[0]),
              h.span.class(css(web.periodOff)).children(screen.periods[1]),
            ),
          h.span.class(css(web.takingsLabel)).children(screen.totalLabel),
          h.span.class(css(web.takingsValue, blockChromeWeb.tabular)).children(v.total),
        ),
      h.div.class(css(web.chartFace)).children(
        screen.bars.map((d, i) =>
          h.div
            .key(`day-${i}`)
            .class(css(web.dayCol))
            .children(
              h.span.class(css(web.dayBar)).style({ height: `${v.heights[i] ?? 0}%` }),
              h.span.class(css(web.dayLabel)).children(d.label),
            ),
        ),
      ),
      h.ul.class(css(web.paymentsFace)).children(
        screen.items.map((item) =>
          h.li
            .key(item.id)
            .class(css(web.paymentItem))
            .children(
              h.span
                .class(css(web.paymentWho))
                .children(
                  h.span.class(css(web.paymentName)).children(item.who),
                  h.span.class(css(web.paymentWhat)).children(item.what),
                ),
              h.span
                .class(css(web.paymentAmt, blockChromeWeb.tabular))
                .children(v.amount(item.amount)),
            ),
        ),
      ),
      h.div.class(css(web.noticeFace)).children(icon(h, { icon: Check, size: 14 }), screen.notice),
    ];

    const layerEls = p.layers.map((layer, i) =>
      h.div
        .key(`layer-${i}`)
        .attr('data-layer', String(i))
        .class(css(web.layer))
        .children(
          faces[i] ?? '',
          h.div
            .attr('data-label', String(i))
            .class(css(web.labelWrap, LAYER_SPOTS[i]))
            .children(
              h.span.class(css(web.labelLine)),
              h.button
                .attrs({
                  type: 'button',
                  'data-chip': String(i),
                  tabindex: '-1',
                  'aria-label': `${layer.name}. ${layer.blurb}`,
                })
                .class(css(web.labelChip))
                .children(layer.name),
            ),
        ),
    );

    const header = h.header
      .class(css(web.header))
      .children(
        h.h2.attr('id', SECTION).class(css(blockChrome.title)).children(p.title),
        p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
      );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.section
        .attr('aria-labelledby', SECTION)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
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
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('aria-labelledby', SECTION)
      .class(css(blockChrome.card), p.className)
      .onMount(
        BlockExplodedViewMount.explodedFocusWhen({
          token: model.focusToken,
          selector: model.focusSelector,
        }),
      )
      .children(
        header,
        h.div
          .attrs({
            tabindex: '0',
            role: 'region',
            'aria-label': words.frame,
            'aria-describedby': LIVE,
          })
          .class(css(web.frame))
          .onMount(
            BlockExplodedViewMount.explodedSceneMount({
              requestN: model.requestN,
              requestP: model.requestP,
            }),
          )
          .children(
            h.div.class(css(web.spacer)).children(
              h.div.class(css(web.sticky)).children(
                h.div
                  .class(css(web.perspective))
                  .style({ perspective: '75rem' })
                  .children(
                    h.div
                      .attr('data-stage', '')
                      .class(css(web.stage))
                      .children(...layerEls),
                  ),
              ),
            ),
          ),
        h.div.class(css(web.footer)).children(
          h.p
            .attrs({ id: LIVE, 'aria-live': 'polite' })
            .class(css(web.caption))
            .children(
              h.span.class(css(web.captionStrong)).children(`${current.label}.`),
              ` ${current.text}`,
            ),
          h.div
            .attrs({ role: 'group', 'aria-label': words.jump })
            .class(css(web.stepBar))
            .children(
              ...p.steps.map((s, i) =>
                button(h, {
                  variant: i === model.step ? 'secondary' : 'ghost',
                  size: 'sm',
                  onPress: BlockExplodedViewState.BlockExplodedViewMessage.StepChosen({
                    step: i,
                    focus: false,
                  }),
                })
                  .attrs({
                    'data-step': String(i),
                    'aria-current': i === model.step ? 'step' : undefined,
                  })
                  .on('keydown', ({ key }: { readonly key: string }) => {
                    let msg:
                      | typeof BlockExplodedViewState.BlockExplodedViewMessage.Type
                      | undefined;
                    if (key === 'ArrowRight' || key === 'ArrowDown') {
                      msg = goToStep(Math.min(v.lastStep, i + 1));
                    } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
                      msg = goToStep(Math.max(0, i - 1));
                    } else if (key === 'Home') {
                      msg = goToStep(0);
                    } else if (key === 'End') {
                      msg = goToStep(v.lastStep);
                    }
                    return msg;
                  })
                  .children(s.label),
              ),
            ),
          h.ul
            .class(css(blockChromeWeb.srOnly))
            .children(...p.layers.map((l) => h.li.key(l.name).children(`${l.name}: ${l.blurb}`))),
        ),
      );
  },
});

/**
 * A screen taken apart layer by layer as the frame scrolls: it tilts, its
 * layers spread and each is named, then it closes again. The step bar jumps
 * through the story; each step has a caption.
 */
export function blockExplodedView<M>(h: Html.H<M>, options: BlockExplodedViewOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockExplodedViewState.blockExplodedViewProps(options),
    onEmit: BlockExplodedViewState.blockExplodedViewEmit(options),
  });
}
