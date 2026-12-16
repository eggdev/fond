import * as BlockAiSidePanelData from '@repo/design-system/ui/block-ai-side-panel-data';
import type { BlockAiSidePanelOptions } from '@repo/design-system/ui/block-ai-side-panel-options';
import * as BlockAiSidePanelState from '@repo/design-system/ui/block-ai-side-panel-state';
import type { PanelModel } from '@repo/design-system/ui/block-ai-side-panel-state';
import { blockAiSidePanel as styles } from '@repo/design-system/ui/styles/block-ai-side-panel';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import * as BlockAiSidePanelMount from '@repo/design-system/ui/web/internal/block-ai-side-panel-mount';
import * as BlockAiSidePanelParts from '@repo/design-system/ui/web/internal/block-ai-side-panel-parts';
import { blockAiSidePanelWeb as web } from '@repo/design-system/ui/web/internal/block-ai-side-panel.stylex';
import { Html } from 'effect/ui/html';
import { MessageSquare, Sparkles, X } from 'lucide';

type H = Html.H<typeof BlockAiSidePanelState.PanelMessage.Type>;
type View = ReturnType<typeof BlockAiSidePanelState.panelView>;

const page = (h: H, model: PanelModel) =>
  h.div.class(AgentKit.css(styles.doc)).children(
    h.div.class(AgentKit.css(styles.bar)).children(
      AgentKit.agentButton(h, {
        variant: 'ghost',
        height: 8,
        pad: 3,
        extra: [styles.barGhost, model.selected === '' && styles.barOff],
      })
        .key('ask-selection')
        .attr('disabled', model.selected === '' ? '' : undefined)
        .attr(
          'title',
          model.selected === ''
            ? 'Select a passage on the page first'
            : 'Ask about the selected passage',
        )
        .on('click', BlockAiSidePanelState.PanelMessage.AskSelection())
        .children(icon(h, { icon: MessageSquare, size: 14 }), 'Ask about selection'),
      model.open
        ? ''
        : AgentKit.agentButton(h, { variant: 'ghost', height: 8, pad: 3, ink: true })
            .key('open-panel')
            .on('click', BlockAiSidePanelState.PanelMessage.PanelToggled({ open: true }))
            .children(icon(h, { icon: Sparkles, size: 14, color: 'var(--accent)' }), 'Ask Fern'),
    ),
    h.article
      .attr('tabindex', '0')
      .attr('aria-label', BlockAiSidePanelData.PAGE_TITLE)
      .class(AgentKit.css(styles.article, web.article))
      .onMount(BlockAiSidePanelMount.selectionWatcher({}))
      .children(
        h.h2
          .class(AgentKit.css(styles.pageTitle, web.title))
          .children(BlockAiSidePanelData.PAGE_TITLE),
        h.p.class(AgentKit.css(styles.pageSource)).children(BlockAiSidePanelData.PAGE_SOURCE),
        h.div.class(AgentKit.css(styles.paras)).children(
          ...model.paras.map((p, i) =>
            h.p
              .key(`para-${i}`)
              .attr('data-paragraph', String(i))
              .class(AgentKit.css(styles.para, web.para))
              .style(
                model.lit === i && p !== BlockAiSidePanelData.PARAGRAPHS[i]
                  ? { backgroundColor: BlockAiSidePanelData.DIFF.lit }
                  : {},
              )
              .children(p),
          ),
        ),
      ),
  );

const panel = (h: H, model: PanelModel, v: View) =>
  h.aside
    .attr('aria-label', 'Ask about this page')
    .class(AgentKit.css(styles.panel))
    .children(
      h.header.class(AgentKit.css(styles.panelHead)).children(
        h.h3
          .class(AgentKit.css(styles.panelTitle))
          .children(
            icon(h, { icon: Sparkles, size: 16, color: 'var(--accent)' }),
            'Ask about this page',
          ),
        h.button
          .attr('type', 'button')
          .attr('aria-label', 'Close the assistant')
          .class(AgentKit.css(styles.close, web.close))
          .on('click', BlockAiSidePanelState.PanelMessage.PanelToggled({ open: false }))
          .children(icon(h, { icon: X, size: 14 })),
      ),
      h.div
        .attr('role', 'log')
        .attr('aria-label', 'Conversation')
        .class(AgentKit.css(styles.log))
        .onMount(BlockAiSidePanelMount.stickToBottom({ count: v.stick }))
        .children(
          BlockAiSidePanelParts.introView(h),
          ...BlockAiSidePanelParts.turnsView(h, model, v),
        ),
      BlockAiSidePanelParts.composer(h, model),
    );

const Control = Html.component(BlockAiSidePanelState.panelSpec).make({
  ...BlockAiSidePanelState.panelState,
  view: (h, model) => {
    const v = BlockAiSidePanelState.panelView(model);
    return h.section
      .attr('aria-label', 'Page assistant')
      .class(AgentKit.css(blockChrome.card, styles.card), h.props.className)
      .on(
        'keydown',
        ({ key }) =>
          key === 'Escape' && model.live ? BlockAiSidePanelState.PanelMessage.Stopped() : undefined,
        {
          preventDefault: false,
        },
      )
      .children(page(h, model), model.open ? panel(h, model, v) : '');
  },
});

/**
 * Page assistant: ask about a page or a selected passage, review each proposed
 * edit as a word diff, then apply it or undo it. Replies are canned and arrive
 * word by word on a beat the model asks for only while one streams; Stop and
 * Escape end it at once. Selecting text on the page, by mouse or with Shift
 * and the arrow keys, turns on Ask about selection.
 */
export function blockAiSidePanel<M>(h: Html.H<M>, options: BlockAiSidePanelOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      reducedMotion,
    },
  });
}
