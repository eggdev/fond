import * as BlockDocumentExtractData from '@repo/design-system/ui/block-document-extract-data';
import type { BlockDocumentExtractOptions } from '@repo/design-system/ui/block-document-extract-options';
import * as BlockDocumentExtractState from '@repo/design-system/ui/block-document-extract-state';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockDocumentExtractParts from '@repo/design-system/ui/web/internal/block-document-extract-parts';
import { blockDocumentExtractWeb as web } from '@repo/design-system/ui/web/internal/block-document-extract.stylex';
import { tabs } from '@repo/design-system/ui/web/tabs';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, FileText, Minus, Plus, Sparkles } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const extractButtonLabel = (live: boolean, phase: string) => {
  if (live) {
    return 'Stop';
  }
  return phase === 'idle' ? 'Extract' : 'Extract again';
};

const Control = Html.component(BlockDocumentExtractState.blockDocumentExtractSpec).make({
  ...BlockDocumentExtractState.blockDocumentExtractState,
  view: (h, model) => {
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

    const confirmButton = (key: string) => {
      const label =
        BlockDocumentExtractData.EXTRACT_FIELDS[BlockDocumentExtractData.extractIndexOf(key)]
          ?.label ?? '';
      const on = isConfirmed(key);
      return h.button
        .attrs({
          type: 'button',
          'aria-pressed': on ? 'true' : 'false',
          'aria-label': on ? `Unconfirm ${label}` : `Confirm ${label}`,
          disabled: has(key) ? undefined : '',
        })
        .class(css(web.confirmBtn, on && web.confirmBtnOn, !has(key) && web.confirmBtnHidden))
        .on('click', BlockDocumentExtractState.BlockDocumentExtractMessage.Confirmed({ key }))
        .children(icon(h, { icon: Check, size: 14 }));
    };

    const confidenceTag = (key: string) => {
      if (!has(key)) {
        return '';
      }
      const spec =
        BlockDocumentExtractData.EXTRACT_FIELDS[BlockDocumentExtractData.extractIndexOf(key)];
      if (spec === undefined) {
        return '';
      }
      const edited = model.edits[key] !== undefined;
      return h.span
        .class(
          css(
            web.confTag,
            !edited && spec.confidence < BlockDocumentExtractData.EXTRACT_LOW && web.confLow,
          ),
        )
        .attr(
          'title',
          edited
            ? 'Edited by you'
            : `Confidence ${BlockDocumentExtractData.extractPct(spec.confidence)}`,
        )
        .children(edited ? 'Edited' : BlockDocumentExtractData.extractPct(spec.confidence));
    };

    const valueInput = (key: string, align: 'left' | 'right') =>
      h.input
        .key(`input-${key}`)
        .attrs({
          type: 'text',
          'aria-label':
            BlockDocumentExtractData.EXTRACT_FIELDS[BlockDocumentExtractData.extractIndexOf(key)]
              ?.label ?? key,
          autocomplete: 'off',
          disabled: has(key) ? undefined : '',
        })
        .class(css(web.valueInput, align === 'right' && web.valueInputRight))
        .value(valueOf(key))
        .on('input', ({ value }: { readonly value: string }) =>
          BlockDocumentExtractState.BlockDocumentExtractMessage.Edited({ key, value }),
        )
        .on('focus', BlockDocumentExtractState.BlockDocumentExtractMessage.Focused({ key }));

    const rowShell = (key: string) =>
      h.div
        .key(`field-${key}`)
        .attr('data-field', key)
        .class(css(web.rowShell, model.active === key && has(key) && web.rowShellActive))
        .on('pointerenter', BlockDocumentExtractState.BlockDocumentExtractMessage.Pointed({ key }));

    const pair = (key: string) =>
      rowShell(key).children(
        h.span
          .class(css(web.fieldLabel))
          .children(
            BlockDocumentExtractData.EXTRACT_FIELDS[BlockDocumentExtractData.extractIndexOf(key)]
              ?.label ?? '',
          ),
        confidenceTag(key),
        valueInput(key, 'right'),
        confirmButton(key),
      );

    const cell = (key: string) =>
      rowShell(key).children(valueInput(key, 'left'), confidenceTag(key), confirmButton(key));

    const lineRows = ['l1', 'l2', 'l3'].map((id, i) =>
      h.div
        .key(`line-${id}`)
        .class(css(web.lineRow, i === 2 && web.lineRowLast))
        .children(cell(`${id}_description`), cell(`${id}_quantity`), cell(`${id}_amount`)),
    );

    const fieldsView = h.div.class(css(web.fieldsWrap)).children(
      h.p.attr('role', 'status').class(css(web.statusLine)).children(statusText),
      h.div
        .class(css(web.pairGrid))
        .children(
          ...BlockDocumentExtractData.EXTRACT_HEADER_FIELDS.map((k) =>
            h.div.key(`cell-${k}`).class(css(web.pairCell)).children(pair(k)),
          ),
        ),
      h.section
        .attr('aria-label', 'Line items')
        .class(css(web.lineSection))
        .children(
          h.h3.class(css(web.lineTitle)).children('Line items'),
          h.div
            .class(css(web.lineHead))
            .children(
              h.span.children('Description'),
              h.span.children('Quantity'),
              h.span.children('Amount'),
            ),
          ...lineRows,
        ),
      h.div
        .class(css(web.summaryCol))
        .children(
          ...BlockDocumentExtractData.EXTRACT_SUMMARY_FIELDS.map((k) =>
            h.div.key(`sum-${k}`).class(css(web.pairCell)).children(pair(k)),
          ),
        ),
    );

    const codeView = (label: string, body: string) =>
      h.div
        .class(css(web.codeWrap))
        .children(
          h.p.attr('role', 'status').class(css(web.statusLine)).children(statusText),
          h.pre
            .attrs({ tabindex: '0', 'aria-label': label })
            .class(css(web.codePre))
            .children(h.code.children(body)),
        );

    const header = h.header.class(css(web.header)).children(
      h.label
        .attr('title', 'Choose a file')
        .class(css(web.fileLabel))
        .children(
          icon(h, { icon: FileText, size: 16 }),
          h.span.class(css(web.fileName, blockChromeWeb.truncate)).children(model.file.name),
          h.span.class(css(web.fileSize)).children(BlockReplyData.formatBytes(model.file.size)),
          icon(h, { icon: ChevronDown, size: 14 }),
          h.input
            .attrs({
              type: 'file',
              accept: '.pdf,.png,.jpg,.jpeg,application/pdf,image/*',
              'aria-label': 'Choose a document to read',
            })
            .class(css(web.fileInput))
            .on(
              'change',
              ({
                files,
              }: {
                readonly files: ReadonlyArray<{ readonly name: string; readonly size: number }>;
              }) => {
                let msg:
                  | typeof BlockDocumentExtractState.BlockDocumentExtractMessage.Type
                  | undefined;
                const file = files[0];
                if (file !== undefined) {
                  msg = BlockDocumentExtractState.BlockDocumentExtractMessage.Chose({
                    name: file.name,
                    size: file.size,
                  });
                }
                return msg;
              },
            ),
        ),
      h.div.class(css(web.zoomGroup)).children(
        h.span.children('Page 1 of 1'),
        h.div.class(css(web.zoomButtons)).children(
          button(h, {
            variant: 'ghost',
            size: 'icon-sm',
            disabled: model.zoom === 0,
            onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.Zoomed({ delta: -1 }),
          })
            .attrs({ type: 'button', 'aria-label': 'Zoom out' })
            .children(icon(h, { icon: Minus, size: 14 })),
          h.span.attr('aria-live', 'polite').class(css(web.zoomPct)).children(`${zoom}%`),
          button(h, {
            variant: 'ghost',
            size: 'icon-sm',
            disabled: model.zoom === BlockDocumentExtractData.EXTRACT_ZOOMS.length - 1,
            onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.Zoomed({ delta: 1 }),
          })
            .attrs({ type: 'button', 'aria-label': 'Zoom in' })
            .children(icon(h, { icon: Plus, size: 14 })),
        ),
        button(h, {
          variant: model.zoom === BlockDocumentExtractData.EXTRACT_FIT ? 'secondary' : 'ghost',
          size: 'sm',
          onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.Fitted(),
        })
          .attrs({
            type: 'button',
            'aria-pressed': model.zoom === BlockDocumentExtractData.EXTRACT_FIT ? 'true' : 'false',
          })
          .children('Fit'),
      ),
    );

    const viewport = h.div.class(css(web.viewportOuter)).children(
      h.div
        .attrs({ tabindex: '0', role: 'region', 'aria-label': 'Invoice page' })
        .class(css(web.viewport))
        .style({ fontSize: `${((11.83 * zoom) / 100).toFixed(2)}px` })
        .onMount(
          BlockDocumentExtractParts.ScrollToSource({
            target: model.scrollTo,
            nonce: model.scrollN,
          }),
        )
        .children(BlockDocumentExtractParts.renderInvoicePage(h, has, model.active)),
    );

    const toolbar = h.div.class(css(web.toolbar)).children(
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
        .attrs({
          type: 'button',
          'aria-label': live ? 'Stop reading the page' : `Extract fields from ${model.file.name}`,
          title: live ? 'Stop (Escape)' : undefined,
        })
        .children(
          live ? AgentKit.stopGlyph(h, 10) : icon(h, { icon: Sparkles, size: 14 }),
          extractButtonLabel(live, model.phase),
        ),
    );

    const footer = h.div.class(css(web.footer)).children(
      button(h, {
        variant: 'ghost',
        size: 'sm',
        disabled: needReview === 0,
        onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.Review(),
      })
        .key('document-extract-review')
        .attr('type', 'button')
        .children('Review'),
      button(h, {
        variant: 'primary',
        size: 'sm',
        disabled: !allRead || allConfirmed,
        onPress: BlockDocumentExtractState.BlockDocumentExtractMessage.AcceptAll(),
      })
        .key('document-extract-accept')
        .attr('type', 'button')
        .children(model.accepted ? 'Accepted' : 'Accept all'),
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

    return h.section
      .attr('aria-label', 'Document extraction')
      .class(css(blockChrome.card))
      .onMount(BlockDocumentExtractState.documentExtractClock({ running: live }))
      .on(
        'keydown',
        ({ key }: { readonly key: string }) => {
          let msg: typeof BlockDocumentExtractState.BlockDocumentExtractMessage.Type | undefined;
          if (key === 'Escape' && live) {
            msg = BlockDocumentExtractState.BlockDocumentExtractMessage.Stopped();
          }
          return msg;
        },
        { preventDefault: false },
      )
      .children(
        header,
        viewport,
        toolbar,
        h.div
          .onMount(
            BlockDocumentExtractParts.FocusField({ target: model.focusKey, nonce: model.focusN }),
          )
          .children(activePanel),
        footer,
      );
  },
});

export function blockDocumentExtract<M>(h: Html.H<M>, options: BlockDocumentExtractOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
