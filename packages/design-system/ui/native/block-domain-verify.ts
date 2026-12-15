import * as Native from '@effect/ui-native/Native';
import * as BlockDomainVerifyData from '@repo/design-system/ui/block-domain-verify-data';
import type { DnsFinding } from '@repo/design-system/ui/block-domain-verify-data';
import type { BlockDomainVerifyOptions } from '@repo/design-system/ui/block-domain-verify-options';
import * as BlockDomainVerifyState from '@repo/design-system/ui/block-domain-verify-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import * as BlockApiKeysParts from '@repo/design-system/ui/native/internal/block-api-keys-parts';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, CircleX, Globe, RotateCw, Trash2, TriangleAlert } from 'lucide';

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

const Control = Native.component({
  ...BlockDomainVerifyState.blockDomainVerifySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockDomainVerifyState.blockDomainVerifyState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { checking, pass, left, live, resolvers, records } =
      BlockDomainVerifyState.blockDomainVerifyView(model);

    const bodyText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };
    const monoText = {
      fontFamily: NativeTokens.nativeMetrics.monoFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fg,
    };

    const statusCell = (finding: DnsFinding) => {
      if (checking) {
        return h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
          .children(
            uiIcon(h, { icon: RotateCw, size: 14, color: theme.fgMuted }),
            h.text.style(mutedText).children('Checking'),
          );
      }
      const { icon, word } = STATUS_META[finding.status];
      const ink = STATUS_INK[finding.status];
      return h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
        .children(
          uiIcon(h, { icon, size: 14, color: ink }),
          h.text.style({ ...bodyText, color: ink }).children(word),
        );
    };

    const header = h.view.style({ padding: 20, paddingBottom: 24, gap: 4 }).children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 16,
          lineHeight: 24,
          fontWeight: '600',
          color: theme.fg,
        })
        .children('Custom domain'),
      h.text
        .style(mutedText)
        .children('Patients book on your own address instead of a Fernhill link.'),
    );

    const empty = h.view
      .style({
        padding: 20,
        gap: 12,
        borderWidth: 0,
        borderTopWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
      })
      .children(
        h.text.style({ ...bodyText, fontWeight: '500' }).children('Domain'),
        input(h, {})
          .prop('accessibilityLabel', 'Domain')
          .prop('placeholder', BlockDomainVerifyData.DEMO_DOMAIN)
          .prop('autoCapitalize', 'none')
          .prop('value', model.draft)
          .on('input', ({ value }: { readonly value: string }) =>
            BlockDomainVerifyState.BlockDomainVerifyMessage.TypedDraft({ value }),
          ),
        model.error === ''
          ? h.text.style(smallMuted).children('Use a subdomain you own, without https://.')
          : h.text.style({ ...smallMuted, color: '#f87171' }).children(model.error),
        button(h, {
          label: 'Add domain',
          onPress: BlockDomainVerifyState.BlockDomainVerifyMessage.SubmittedDraft(),
        }),
      );

    const domainRow = h.view
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderWidth: 0,
        borderTopWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
      })
      .children(
        h.view
          .style({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 })
          .children(
            h.view
              .prop('accessibilityElementsHidden', true)
              .style({
                width: 40,
                height: 40,
                borderRadius: 12,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
                backgroundColor: theme.surface,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(uiIcon(h, { icon: Globe, size: 18, color: '#38bdf8' })),
            h.view.style({ flex: 1, minWidth: 0 }).children(
              h.text
                .prop('numberOfLines', 1)
                .style({ ...monoText, fontSize: 14, lineHeight: 20, fontWeight: '500' })
                .children(model.domain),
              h.text.style(smallMuted).children('DNS hosted at your domain registrar'),
            ),
          ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
          BlockApiKeysParts.statusPill(h, live ? 'success' : 'warning').children(
            BlockApiKeysParts.pillText(h, live ? 'success' : 'warning').children(
              live ? 'Live' : 'Waiting for DNS',
            ),
          ),
          button(h, {
            variant: 'ghost',
            size: 'icon-sm',
            onPress: BlockDomainVerifyState.BlockDomainVerifyMessage.Removed(),
          })
            .prop('accessibilityLabel', `Remove ${model.domain}`)
            .children(uiIcon(h, { icon: Trash2, size: 14, color: theme.fg })),
        ),
      );

    const recordsList = h.view
      .prop('role', 'table')
      .prop('accessibilityLabel', 'DNS records')
      .style({
        borderWidth: 0,
        borderTopWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
      })
      .children(
        records.map((record, i) => {
          const finding = pass.findings[i] ?? pass.findings[0];
          return h.view
            .key(record.type)
            .prop('role', 'row')
            .style({
              paddingHorizontal: 20,
              paddingVertical: 12,
              gap: 8,
              borderWidth: 0,
              borderTopWidth: i === 0 ? 0 : 1,
              borderStyle: 'solid',
              borderColor: theme.line,
            })
            .children(
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                })
                .children(
                  h.text
                    .style({ ...monoText, fontWeight: '600' })
                    .children(`${record.type}  ${record.name}`),
                  statusCell(finding),
                ),
              BlockApiKeysParts.codeRow(h, {
                key: `domain-verify-copy-${record.type}`,
                text: record.value,
                label: `Copy ${record.type} record value`,
              }),
              h.text
                .style(smallMuted)
                .children(checking ? 'Looking this record up…' : finding.note),
            );
        }),
      );

    const footer = h.view
      .style({
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderWidth: 0,
        borderTopWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
      })
      .children(
        h.view.style({ gap: 8, flex: 1, minWidth: 180 }).children(
          h.text
            .style({ ...bodyText, fontWeight: '500' })
            .children(domainSummaryText(checking, live, left)),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
            h.view
              .style({
                width: 96,
                height: 4,
                overflow: 'hidden',
                borderRadius: 999,
                backgroundColor: theme.press,
              })
              .children(
                h.view.style({
                  width: `${(resolvers / BlockDomainVerifyData.DOMAIN_RESOLVERS) * 100}%`,
                  height: 4,
                  borderRadius: 999,
                  backgroundColor: '#4ade80',
                }),
              ),
            h.view.style({ flexDirection: 'row', alignItems: 'center' }).children(
              rollingNumber(h, {
                key: 'domain-verify-resolvers',
                text: String(resolvers),
              }),
              h.text
                .style(smallMuted)
                .children(` of ${BlockDomainVerifyData.DOMAIN_RESOLVERS} resolvers see the change`),
            ),
          ),
        ),
        button(h, {
          variant: 'outline',
          disabled: checking,
          onPress: BlockDomainVerifyState.BlockDomainVerifyMessage.CheckStarted(),
        })
          .prop('accessibilityLabel', checking ? 'Checking' : 'Check again')
          .children(
            uiIcon(h, { icon: RotateCw, size: 14, color: theme.fg }),
            checking ? 'Checking' : 'Check again',
          ),
      );

    return h.view
      .prop('accessibilityLabel', 'Custom domain')
      .style(chrome.card.view)
      .onMount(BlockDomainVerifyState.domainVerifyProbeClock({ running: checking }))
      .children(header, ...(model.domain === '' ? [empty] : [domainRow, recordsList, footer]));
  },
});

export function blockDomainVerify<M>(h: ThemedH<M>, options: BlockDomainVerifyOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
