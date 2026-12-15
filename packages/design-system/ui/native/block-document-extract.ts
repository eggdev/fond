import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockDocumentExtractData from '@repo/design-system/ui/block-document-extract-data';
import type { BlockDocumentExtractOptions } from '@repo/design-system/ui/block-document-extract-options';
import * as BlockDocumentExtractState from '@repo/design-system/ui/block-document-extract-state';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { renderNativeInvoicePage } from '@repo/design-system/ui/native/internal/block-document-extract-parts';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { tabs } from '@repo/design-system/ui/native/tabs';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, FileText, Minus, Plus, Sparkles } from 'lucide';

const extractButtonLabel = (live: boolean, phase: string) => {
  if (live) {
    return 'Stop';
  }
  return phase === 'idle' ? 'Extract' : 'Extract again';
};

const Control = Native.component({
  ...BlockDocumentExtractState.blockDocumentExtractSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockDocumentExtractState.blockDocumentExtractState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const {
      live,
      zoom,
      has,
      valueOf,
      isConfirmed,
      needReview,
      statusText,
      jsonValue,
      tab,
      allRead,
      allConfirmed,
    } = BlockDocumentExtractState.blockDocumentExtractView(model);

    const bodyText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const fieldRow = (key: string) => {
      const spec =
        BlockDocumentExtractData.EXTRACT_FIELDS[BlockDocumentExtractData.extractIndexOf(key)];
      if (spec === undefined) {
        return null;
      }
      const ready = has(key);
      const on = isConfirmed(key);
      const edited = model.edits[key] !== undefined;
      return h.view
        .key(`field-${key}`)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingVertical: 4,
          paddingHorizontal: 6,
          borderRadius: 6,
          backgroundColor: model.active === key && ready ? theme.press : 'transparent',
        })
        .children(
          h.text.style({ ...smallMuted, width: 112 }).children(spec.label),
          ready &&
            h.text
              .style({
                ...smallMuted,
                color:
                  !edited && spec.confidence < BlockDocumentExtractData.EXTRACT_LOW
                    ? '#fcd34d'
                    : theme.fgMuted,
              })
              .children(edited ? 'Edited' : BlockDocumentExtractData.extractPct(spec.confidence)),
          h.view.style({ flex: 1, minWidth: 0 }).children(
            input(h, { size: 'sm', disabled: !ready })
              .prop('accessibilityLabel', spec.label)
              .prop('value', valueOf(key))
              .on('input', ({ value }: { readonly value: string }) =>
                BlockDocumentExtractState.BlockDocumentExtractMessage.Edited({ key, value }),
              ),
          ),
          ready &&
            Pressable(h, {
              onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.Confirmed({ key }),
              props: { hitSlop: 8, pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', on ? `Unconfirm ${spec.label}` : `Confirm ${spec.label}`)
              .style({ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' })
              .children(icon(h, { icon: Check, size: 14, color: on ? '#86efac' : theme.fgMuted })),
        );
    };

    const header = h.view
      .style({
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderWidth: 0,
        borderBottomWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
      })
      .children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 160 })
          .children(
            icon(h, { icon: FileText, size: 16, color: theme.accent }),
            h.text
              .prop('numberOfLines', 1)
              .style({ ...bodyText, fontWeight: '600', flexShrink: 1 })
              .children(model.file.name),
            h.text.style(smallMuted).children(BlockReplyData.formatBytes(model.file.size)),
          ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
          button(h, {
            variant: 'ghost',
            size: 'icon-sm',
            disabled: model.zoom === 0,
            onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.Zoomed({ delta: -1 }),
          })
            .prop('accessibilityLabel', 'Zoom out')
            .children(icon(h, { icon: Minus, size: 14, color: theme.fg })),
          h.text
            .style({ ...smallMuted, color: theme.fg, width: 42, textAlign: 'center' })
            .children(`${zoom}%`),
          button(h, {
            variant: 'ghost',
            size: 'icon-sm',
            disabled: model.zoom === BlockDocumentExtractData.EXTRACT_ZOOMS.length - 1,
            onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.Zoomed({ delta: 1 }),
          })
            .prop('accessibilityLabel', 'Zoom in')
            .children(icon(h, { icon: Plus, size: 14, color: theme.fg })),
          button(h, {
            variant: model.zoom === BlockDocumentExtractData.EXTRACT_FIT ? 'secondary' : 'ghost',
            size: 'sm',
            label: 'Fit',
            onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.Fitted(),
          }),
        ),
      );

    const toolbar = h.view
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderWidth: 0,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
      })
      .children(
        tabs(h, {
          key: 'document-extract-tabs',
          variant: 'underline',
          value: tab,
          onValueChange: (value) =>
            BlockDocumentExtractState.BlockDocumentExtractMessage.Tab({ value }),
          tabs: [{ value: 'fields' }, { value: 'json' }, { value: 'schema' }],
          view: (t) =>
            t
              .root()
              .children(
                t
                  .list()
                  .children(
                    t.trigger('fields').children('Fields'),
                    t.trigger('json').children('JSON'),
                    t.trigger('schema').children('Schema'),
                  ),
              ),
        }),
        button(h, {
          variant: 'primary',
          size: 'sm',
          onPress: live
            ? BlockDocumentExtractState.BlockDocumentExtractMessage.Stopped()
            : BlockDocumentExtractState.BlockDocumentExtractMessage.Extract(),
        })
          .key('document-extract-run')
          .prop(
            'accessibilityLabel',
            live ? 'Stop reading the page' : `Extract fields from ${model.file.name}`,
          )
          .children(
            live
              ? AgentKit.stopGlyph(h, theme.onAccent, 10)
              : icon(h, { icon: Sparkles, size: 14, color: theme.onAccent }),
            extractButtonLabel(live, model.phase),
          ),
      );

    const fieldsView = h.view.style({ padding: 16, gap: 8 }).children(
      h.text.style(smallMuted).children(statusText),
      ...BlockDocumentExtractData.EXTRACT_HEADER_FIELDS.map(fieldRow),
      h.view
        .style({
          marginTop: 8,
          borderRadius: 10,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          padding: 10,
          gap: 6,
        })
        .children(
          h.text.style({ ...bodyText, fontWeight: '500' }).children('Line items'),
          ...['l1', 'l2', 'l3'].flatMap((id) => [
            fieldRow(`${id}_description`),
            fieldRow(`${id}_quantity`),
            fieldRow(`${id}_amount`),
          ]),
        ),
      ...BlockDocumentExtractData.EXTRACT_SUMMARY_FIELDS.map(fieldRow),
    );

    const codeView = (label: string, body: string) =>
      h.view.style({ padding: 16, gap: 10 }).children(
        h.text.style(smallMuted).children(statusText),
        h.view
          .prop('accessibilityLabel', label)
          .style({
            borderRadius: 8,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
            padding: 12,
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.monoFamily,
                fontSize: 11,
                lineHeight: 18,
                color: theme.fg,
              })
              .children(body),
          ),
      );

    const footer = h.view
      .style({
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 8,
        paddingHorizontal: 16,
        paddingBottom: 16,
      })
      .children(
        button(h, {
          variant: 'ghost',
          size: 'sm',
          label: 'Review',
          disabled: needReview === 0,
          onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.Review(),
        }).key('document-extract-review'),
        button(h, {
          variant: 'primary',
          size: 'sm',
          label: model.accepted ? 'Accepted' : 'Accept all',
          disabled: !allRead || allConfirmed,
          onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.AcceptAll(),
        }).key('document-extract-accept'),
      );

    const activePanel =
      tab === 'fields'
        ? fieldsView
        : codeView(
            tab === 'json' ? 'Extracted JSON' : 'JSON schema',
            BlockDocumentExtractData.prettyExtractJson(
              tab === 'json' ? jsonValue : BlockDocumentExtractData.EXTRACT_SCHEMA,
            ),
          );

    return h.view
      .prop('accessibilityLabel', 'Document extraction')
      .style(chrome.card.view)
      .onMount(BlockDocumentExtractState.documentExtractClock({ running: live }))
      .children(
        header,
        h.view.style({ padding: 16 }).children(renderNativeInvoicePage(h, has, model.active, zoom)),
        toolbar,
        activePanel,
        footer,
      );
  },
});

export function blockDocumentExtract<M>(h: ThemedH<M>, options: BlockDocumentExtractOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
