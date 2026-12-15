import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockKnowledgeBaseData from '@repo/design-system/ui/block-knowledge-base-data';
import type { BlockKnowledgeBaseOptions } from '@repo/design-system/ui/block-knowledge-base-options';
import * as BlockKnowledgeBaseState from '@repo/design-system/ui/block-knowledge-base-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as BlockKnowledgeBaseViews from '@repo/design-system/ui/native/internal/block-knowledge-base-views';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown, Plus, Settings } from 'lucide';

const Control = Native.component({
  ...BlockKnowledgeBaseState.blockKnowledgeBaseSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockKnowledgeBaseState.blockKnowledgeBaseState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const { searchable, searchableCount, summaryText } =
      BlockKnowledgeBaseState.blockKnowledgeBaseView(model);

    const tabs = [
      { value: 'sources', label: `Sources (${model.sources.length})` },
      { value: 'test', label: 'Test a question' },
    ];

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Knowledge base')
      .style(chrome.card.view)
      .children(
        h.view.style(chrome.header.view).children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text.style(chrome.title.text).children('Clinic handbook'),
              h.text
                .style(chrome.subtitle.text)
                .children(
                  `${BlockKnowledgeBaseData.kbPlural(model.sources.length, 'source')}, ${searchable.toLocaleString('en-US')} passages searchable, ${model.embed}`,
                ),
            ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
            button(h, {
              variant: 'ghost',
              size: 'icon-sm',
              onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.ToggleMenu({
                menu: 'settings',
              }),
            })
              .prop('accessibilityLabel', 'Knowledge base settings')
              .children(icon(h, { icon: Settings, size: 16, color: theme.fgMuted })),
            button(h, {
              variant: 'outline',
              size: 'sm',
              onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.ToggleMenu({
                menu: 'add',
              }),
            }).children(
              icon(h, { icon: Plus, size: 14, color: theme.fg }),
              'Add source',
              icon(h, { icon: ChevronDown, size: 14, color: theme.fgMuted }),
            ),
          ),
        ),
        model.menu === 'settings' &&
          h.view
            .style({
              marginHorizontal: sp * 5,
              marginTop: sp * 3,
              padding: sp * 2,
              borderRadius: sp * 2,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              gap: sp,
            })
            .children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: theme.fgMuted,
                })
                .children('Embedding model for new sources'),
              ...BlockKnowledgeBaseData.KB_EMBEDS.map((embed) =>
                Pressable(h, {
                  onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Embed({
                    value: embed,
                  }),
                })
                  .style({
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingVertical: sp * 1.5,
                    paddingHorizontal: sp * 2,
                  })
                  .key(embed)
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 14,
                        color: theme.fg,
                      })
                      .children(embed),
                    model.embed === embed && icon(h, { icon: Check, size: 14, color: theme.fg }),
                  ),
              ),
            ),
        model.menu === 'add' &&
          h.view
            .style({
              marginHorizontal: sp * 5,
              marginTop: sp * 3,
              padding: sp * 2,
              borderRadius: sp * 2,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              gap: sp,
            })
            .children(
              Pressable(h, {
                onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.AddWebOpen(),
              })
                .style({ paddingVertical: sp * 1.5, paddingHorizontal: sp * 2 })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 14,
                      color: theme.fg,
                    })
                    .children('Add a web page'),
                ),
              Pressable(h, {
                onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.AddFolder(),
              })
                .style({ paddingVertical: sp * 1.5, paddingHorizontal: sp * 2 })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 14,
                      color: theme.fg,
                    })
                    .children('Connect a shared folder'),
                ),
            ),
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingTop: sp * 4,
            paddingBottom: sp * 2,
          })
          .children(
            h.view.style(chrome.picker.view).children(
              ...tabs.map((t) => {
                const active = model.tab === t.value;
                return Pressable(h, {
                  onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Tab({
                    value: t.value,
                  }),
                })
                  .style({
                    ...chrome.pickerItem.view,
                    ...(active ? chrome.pickerItemOn.view : {}),
                  })
                  .key(t.value)
                  .prop('accessibilityLabel', t.label)
                  .prop('accessibilityState', { selected: active })
                  .children(
                    h.text
                      .style({
                        ...chrome.pickerLabel.text,
                        ...(active ? chrome.pickerLabelOn.text : {}),
                      })
                      .children(t.label),
                  );
              }),
            ),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 13,
                color: theme.fgMuted,
              })
              .children(summaryText),
          ),
        model.tab === 'sources'
          ? BlockKnowledgeBaseViews.nativeKbSourcesTab(h, theme, model)
          : BlockKnowledgeBaseViews.nativeKbTestTab(h, theme, model, searchableCount),
      );
  },
});

export function blockKnowledgeBase<M>(h: ThemedH<M>, options: BlockKnowledgeBaseOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
