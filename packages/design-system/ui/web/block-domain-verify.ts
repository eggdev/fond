import * as BlockDomainVerifyData from '@repo/design-system/ui/block-domain-verify-data';
import type { DnsFinding } from '@repo/design-system/ui/block-domain-verify-data';
import type { BlockDomainVerifyOptions } from '@repo/design-system/ui/block-domain-verify-options';
import * as BlockDomainVerifyState from '@repo/design-system/ui/block-domain-verify-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as BlockApiKeysParts from '@repo/design-system/ui/web/internal/block-api-keys-parts';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockDomainVerifyWeb as web } from '@repo/design-system/ui/web/internal/block-domain-verify.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CircleCheck, CircleX, Globe, RotateCw, Trash2, TriangleAlert } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const STATUS_INK = {
  valid: '#4ade80',
  missing: '#fbbf24',
  misconfigured: '#f87171',
} as const;

const STATUS_META = {
  valid: { icon: CircleCheck, word: 'Valid' },
  missing: { icon: TriangleAlert, word: 'Not found' },
  misconfigured: { icon: CircleX, word: 'Misconfigured' },
} as const;

function domainSummaryText(checking: boolean, live: boolean, left: number): string {
  if (checking) {
    return 'Checking your records';
  }
  if (live) {
    return 'Every record is valid';
  }
  return `${left} ${left === 1 ? 'record needs' : 'records need'} a fix`;
}

const Control = Html.component(BlockDomainVerifyState.blockDomainVerifySpec).make({
  ...BlockDomainVerifyState.blockDomainVerifyState,
  view: (h, model) => {
    const { checking, pass, left, live, resolvers, records } =
      BlockDomainVerifyState.blockDomainVerifyView(model);

    const statusCell = (finding: DnsFinding) => {
      if (checking) {
        return h.span
          .class(css(web.statusInline))
          .style({ color: 'var(--fg-muted)' })
          .children(uiIcon(h, { icon: RotateCw, size: 14 }), 'Checking');
      }
      const { icon, word } = STATUS_META[finding.status];
      return h.span
        .class(css(web.statusInline))
        .style({ color: STATUS_INK[finding.status] })
        .children(uiIcon(h, { icon, size: 14 }), word);
    };

    const header = h.div
      .class(css(web.header))
      .children(
        h.h2.class(css(web.title)).children('Custom domain'),
        h.p
          .class(css(web.subtitle))
          .children('Patients book on your own address instead of a Fernhill link.'),
      );

    const empty = h.form
      .class(css(web.emptyForm))
      .attr('aria-label', 'Add a domain')
      .on('submit', () => BlockDomainVerifyState.BlockDomainVerifyMessage.SubmittedDraft())
      .children(
        h.div.class(css(web.fieldCol)).children(
          h.label.attr('for', 'domain-verify-input').class(css(web.fieldLabel)).children('Domain'),
          input(h, { className: css(web.monoInput) })
            .attrs({
              id: 'domain-verify-input',
              placeholder: BlockDomainVerifyData.DEMO_DOMAIN,
              autocomplete: 'off',
              autocapitalize: 'none',
              spellcheck: 'false',
              'aria-invalid': model.error === '' ? undefined : 'true',
              'aria-describedby': model.error === '' ? undefined : 'domain-verify-error',
            })
            .value(model.draft)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockDomainVerifyState.BlockDomainVerifyMessage.TypedDraft({ value }),
            )
            .onMount(BlockApiKeysParts.FocusOnMount({})),
          model.error === ''
            ? h.p.class(css(web.hint)).children('Use a subdomain you own, without https://.')
            : h.p
                .attrs({ id: 'domain-verify-error', role: 'alert' })
                .class(css(web.errorText))
                .children(model.error),
        ),
        h.div
          .class(css(web.addBtnWrap))
          .children(
            button(h, { onPress: BlockDomainVerifyState.BlockDomainVerifyMessage.SubmittedDraft() })
              .attr('type', 'submit')
              .children('Add domain'),
          ),
      );

    const domainRow = h.div.class(css(web.domainRow)).children(
      h.div.class(css(web.domainLead)).children(
        h.span
          .attr('aria-hidden', 'true')
          .class(css(web.globeBox))
          .children(uiIcon(h, { icon: Globe, size: 18 })),
        h.div
          .class(css(web.domainTextCol))
          .children(
            h.span.class(css(web.domainName, blockChromeWeb.truncate)).children(model.domain),
            h.span.class(css(web.hint)).children('DNS hosted at your domain registrar'),
          ),
      ),
      h.div.class(css(web.domainActions)).children(
        BlockApiKeysParts.statusPill(h, live ? 'success' : 'warning').children(
          live ? 'Live' : 'Waiting for DNS',
        ),
        button(h, {
          variant: 'ghost',
          size: 'icon-sm',
          onPress: BlockDomainVerifyState.BlockDomainVerifyMessage.Removed(),
        })
          .attr('aria-label', `Remove ${model.domain}`)
          .children(uiIcon(h, { icon: Trash2, size: 14 })),
      ),
    );

    const table = [
      h.div.attrs({ role: 'table', 'aria-label': 'DNS records' }).children(
        h.div
          .attr('role', 'row')
          .class(css(web.tableHead))
          .children(
            h.span.attr('role', 'columnheader').children('Type'),
            h.span.attr('role', 'columnheader').children('Name'),
            h.span.attr('role', 'columnheader').children('Value'),
            h.span.attr('role', 'columnheader').children('Status'),
          ),
        records.map((record, i) => {
          const finding = pass.findings[i] ?? pass.findings[0];
          return h.div
            .key(record.type)
            .attr('role', 'row')
            .class(css(web.tableRow))
            .children(
              h.span.attr('role', 'cell').class(css(web.cellType)).children(record.type),
              h.span.attr('role', 'cell').class(css(web.cellName)).children(record.name),
              h.div
                .attr('role', 'cell')
                .class(css(web.cellValue))
                .children(
                  BlockApiKeysParts.codeRow(h, {
                    key: `domain-verify-copy-${record.type}`,
                    text: record.value,
                    label: `Copy ${record.type} record value`,
                  }),
                  h.p
                    .class(css(web.cellNote))
                    .children(checking ? 'Looking this record up…' : finding.note),
                ),
              h.span.attr('role', 'cell').class(css(web.cellStatus)).children(statusCell(finding)),
            );
        }),
      ),
      h.div.class(css(web.footer)).children(
        h.div.class(css(web.footerLeft)).children(
          h.p.class(css(web.footerTitle)).children(domainSummaryText(checking, live, left)),
          h.div.class(css(web.progressRow)).children(
            h.div
              .attrs({
                role: 'progressbar',
                'aria-label': 'Resolvers that see the change',
                'aria-valuemin': '0',
                'aria-valuemax': String(BlockDomainVerifyData.DOMAIN_RESOLVERS),
                'aria-valuenow': String(resolvers),
              })
              .class(css(web.progressTrack))
              .children(
                h.div.class(css(web.progressFill)).style({
                  width: `${(resolvers / BlockDomainVerifyData.DOMAIN_RESOLVERS) * 100}%`,
                }),
              ),
            h.span
              .class(css(web.progressCopy))
              .children(
                rollingNumber(h, { key: 'domain-verify-resolvers', text: String(resolvers) }),
                ` of ${BlockDomainVerifyData.DOMAIN_RESOLVERS} resolvers see the change`,
              ),
          ),
        ),
        button(h, {
          variant: 'outline',
          disabled: checking,
          onPress: BlockDomainVerifyState.BlockDomainVerifyMessage.CheckStarted(),
        }).children(uiIcon(h, { icon: RotateCw, size: 14 }), checking ? 'Checking' : 'Check again'),
      ),
    ];

    return h.section
      .attr('aria-label', 'Custom domain')
      .class(css(blockChrome.card))
      .onMount(BlockDomainVerifyState.domainVerifyProbeClock({ running: checking }))
      .children(
        header,
        ...(model.domain === '' ? [empty] : [domainRow, ...table]),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.notice),
      );
  },
});

export function blockDomainVerify<M>(h: Html.H<M>, options: BlockDomainVerifyOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
