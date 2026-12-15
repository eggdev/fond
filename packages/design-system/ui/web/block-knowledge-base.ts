import * as BlockKnowledgeBaseData from '@repo/design-system/ui/block-knowledge-base-data';
import type { BlockKnowledgeBaseOptions } from '@repo/design-system/ui/block-knowledge-base-options';
import * as BlockKnowledgeBaseState from '@repo/design-system/ui/block-knowledge-base-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockKnowledgeBaseViews from '@repo/design-system/ui/web/internal/block-knowledge-base-views';
import { blockKnowledgeBaseWeb as web } from '@repo/design-system/ui/web/internal/block-knowledge-base.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, Plus, Settings } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockKnowledgeBaseState.blockKnowledgeBaseSpec).make({
  ...BlockKnowledgeBaseState.blockKnowledgeBaseState,
  view: (h, model) => {
    const { searchable, searchableCount, summaryText } =
      BlockKnowledgeBaseState.blockKnowledgeBaseView(model);

    const tabs = [
      { value: 'sources', label: `Sources (${model.sources.length})` },
      { value: 'test', label: 'Test a question' },
    ];

    return h.section
      .attr('role', 'region')
      .attr('aria-label', 'Knowledge base')
      .class(css(blockChrome.card))
      .children(
        h.header.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2.class(css(blockChrome.title)).children('Clinic handbook'),
              h.p
                .class(css(blockChrome.subtitle))
                .children(
                  `${BlockKnowledgeBaseData.kbPlural(model.sources.length, 'source')}, ${searchable.toLocaleString('en-US')} passages searchable, ${model.embed}`,
                ),
            ),
          h.div.class(css(web.headerActions)).children(
            button(h, {
              variant: 'ghost',
              size: 'icon-sm',
              onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.ToggleMenu({
                menu: 'settings',
              }),
            })
              .attr('aria-label', 'Knowledge base settings')
              .children(icon(h, { icon: Settings, size: 16 })),
            button(h, {
              variant: 'outline',
              size: 'sm',
              onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.ToggleMenu({
                menu: 'add',
              }),
            }).children(
              icon(h, { icon: Plus, size: 16 }),
              'Add source',
              icon(h, { icon: ChevronDown, size: 14 }),
            ),
            model.menu === 'settings'
              ? h.div.class(css(web.popoverMenu)).children(
                  h.span.class(css(web.popoverLabel)).children('Embedding model for new sources'),
                  ...BlockKnowledgeBaseData.KB_EMBEDS.map((embed) =>
                    h.button
                      .key(embed)
                      .attr('type', 'button')
                      .class(css(web.popoverItem))
                      .on(
                        'click',
                        BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Embed({ value: embed }),
                      )
                      .children(
                        embed,
                        model.embed === embed ? icon(h, { icon: Check, size: 14 }) : '',
                      ),
                  ),
                )
              : '',
            model.menu === 'add'
              ? h.div
                  .class(css(web.popoverMenu))
                  .children(
                    h.button
                      .attr('type', 'button')
                      .class(css(web.popoverItem))
                      .on('click', BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.AddWebOpen())
                      .children('Add a web page'),
                    h.button
                      .attr('type', 'button')
                      .class(css(web.popoverItem))
                      .on('click', BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.AddFolder())
                      .children('Connect a shared folder'),
                  )
              : '',
          ),
        ),
        h.div.class(css(web.tabsBar)).children(
          h.div
            .attr('role', 'tablist')
            .attr('aria-label', 'Knowledge base view')
            .class(css(blockChrome.picker))
            .children(
              tabs.map((t) => {
                const active = model.tab === t.value;
                return h.button
                  .key(t.value)
                  .attr('type', 'button')
                  .attr('role', 'tab')
                  .attr('aria-selected', active ? 'true' : 'false')
                  .class(
                    css(
                      blockChrome.pickerItem,
                      blockChrome.pickerLabel,
                      active && blockChrome.pickerItemOn,
                      active && blockChrome.pickerLabelOn,
                    ),
                  )
                  .on(
                    'click',
                    BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Tab({ value: t.value }),
                  )
                  .children(t.label);
              }),
            ),
          h.p.class(css(web.summaryText)).children(summaryText),
        ),
        model.tab === 'sources'
          ? BlockKnowledgeBaseViews.kbSourcesTab(h, model)
          : BlockKnowledgeBaseViews.kbTestTab(h, model, searchableCount),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.note),
      );
  },
});

export function blockKnowledgeBase<M>(h: Html.H<M>, options: BlockKnowledgeBaseOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
