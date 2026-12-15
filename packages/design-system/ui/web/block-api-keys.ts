import * as BlockApiKeysData from '@repo/design-system/ui/block-api-keys-data';
import type { ApiKey } from '@repo/design-system/ui/block-api-keys-data';
import type { BlockApiKeysOptions } from '@repo/design-system/ui/block-api-keys-options';
import * as BlockApiKeysState from '@repo/design-system/ui/block-api-keys-state';
import { blockApiKeys as s } from '@repo/design-system/ui/styles/block-api-keys';
import { blockApiKeysForm as f } from '@repo/design-system/ui/styles/block-api-keys-form';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { textField } from '@repo/design-system/ui/styles/text-field';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import * as BlockApiKeysParts from '@repo/design-system/ui/web/internal/block-api-keys-parts';
import { blockApiKeysWeb as web } from '@repo/design-system/ui/web/internal/block-api-keys.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown, ChevronUp, CircleCheck, KeyRound, Plus, TriangleAlert } from 'lucide';

const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
  BlockApiKeysParts.css(
    blockChrome.button,
    blockChrome.semibold,
    blockChromeWeb.buttonReset,
    blockChromeWeb.interactive,
    blockChromeWeb.nowrap,
    ...looks,
  );

const Control = Html.component(BlockApiKeysState.blockApiKeysSpec).make({
  ...BlockApiKeysState.blockApiKeysState,
  view: (h, model) => {
    const form = h.form
      .key('form')
      .attr('aria-label', 'Create an API key')
      .class(BlockApiKeysParts.css(f.form))
      .on('submit', BlockApiKeysState.BlockApiKeysMessage.Submitted(), { preventDefault: true })
      .children(
        h.div.class(BlockApiKeysParts.css(f.formTop)).children(
          h.div.class(BlockApiKeysParts.css(f.nameCol)).children(
            h.label
              .attr('for', 'api-keys-name')
              .class(BlockApiKeysParts.css(f.fieldLabel))
              .children('Key name'),
            h.input
              .class(stylex.props(textField.field, textField.regular, f.nameInput).className ?? '')
              .attr('id', 'api-keys-name')
              .attr('placeholder', 'Front desk tablet')
              .attr('autocomplete', 'off')
              .attr('aria-invalid', model.nameError ? 'true' : undefined)
              .attr('aria-describedby', model.nameError ? 'api-keys-name-error' : undefined)
              .value(model.name)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockApiKeysState.BlockApiKeysMessage.TypedName({ value }),
              )
              .onMount(BlockApiKeysParts.FocusOnMount()),
            model.nameError
              ? h.p
                  .attr('id', 'api-keys-name-error')
                  .attr('role', 'alert')
                  .class(BlockApiKeysParts.css(f.errorText))
                  .children('Name the key so you can tell it apart later.')
              : '',
          ),
          h.div.class(BlockApiKeysParts.css(f.envCol)).children(
            h.span.class(BlockApiKeysParts.css(f.fieldLabel)).children('Environment'),
            AgentKit.pillTabs(h, {
              key: 'api-keys-env',
              label: 'Environment',
              value: model.env,
              tabs: [
                { value: 'test', label: 'Test' },
                { value: 'live', label: 'Live' },
              ],
              raised: true,
              onChange: (value) => BlockApiKeysState.BlockApiKeysMessage.PickedEnv({ value }),
            }),
          ),
        ),
        h.fieldset
          .class(BlockApiKeysParts.css(f.fieldset, web.fieldsetReset))
          .attr('aria-describedby', model.scopeError ? 'api-keys-scope-error' : undefined)
          .children(
            h.legend.class(BlockApiKeysParts.css(f.fieldLabel, web.legend)).children('Scopes'),
            h.div.class(BlockApiKeysParts.css(f.scopeGrid, web.scopeGrid)).children(
              BlockApiKeysData.SCOPES.map((scope) => {
                const id = `api-keys-scope-${scope.id.replace(':', '-')}`;
                return h.label
                  .key(id)
                  .attr('for', id)
                  .class(BlockApiKeysParts.css(f.scope, web.scopeLabel))
                  .children(
                    WebCheckbox.checkbox(h, {
                      key: id,
                      id,
                      checked: model.scopes.includes(scope.id),
                      className: BlockApiKeysParts.css(f.checkbox),
                      onCheckedChange: (on) =>
                        BlockApiKeysState.BlockApiKeysMessage.ToggledScope({ id: scope.id, on }),
                    }),
                    h.span
                      .class(BlockApiKeysParts.css(f.scopeText))
                      .children(
                        h.span.class(BlockApiKeysParts.css(f.scopeId)).children(scope.id),
                        h.span.class(BlockApiKeysParts.css(f.scopeNote)).children(scope.note),
                      ),
                  );
              }),
            ),
            model.scopeError
              ? h.p
                  .attr('id', 'api-keys-scope-error')
                  .attr('role', 'alert')
                  .class(BlockApiKeysParts.css(f.errorText))
                  .children('Pick at least one scope.')
              : '',
          ),
        h.div.class(BlockApiKeysParts.css(f.actions)).children(
          h.button
            .attr('type', 'button')
            .class(button(blockChrome.ghostOnFg, s.h10, blockChromeWeb.hoverFill))
            .on('click', BlockApiKeysState.BlockApiKeysMessage.ClosedForm())
            .children('Cancel'),
          h.button
            .attr('type', 'submit')
            .class(button(blockChrome.primary, s.h10, s.px5))
            .children('Create key'),
        ),
      );

    const reveal = (secret: { readonly name: string; readonly value: string }) =>
      h.section
        .key('reveal')
        .attr('aria-label', 'New secret')
        .class(BlockApiKeysParts.css(f.reveal))
        .style({ backgroundColor: BlockApiKeysData.REVEAL_WASH })
        .children(
          h.h3
            .class(BlockApiKeysParts.css(f.revealTitle))
            .children(
              icon(h, { icon: CircleCheck, size: 15, color: BlockApiKeysData.PILL.success.ink }),
              `${secret.name} is ready`,
            ),
          h.p
            .class(BlockApiKeysParts.css(f.revealText))
            .children('Copy the secret now. Fernhill shows it only once.'),
          BlockApiKeysParts.codeRow(h, {
            key: 'api-keys-secret',
            text: secret.value,
            label: 'Copy secret',
          }),
          h.div.class(BlockApiKeysParts.css(f.revealEnd)).children(
            h.button
              .attr('type', 'button')
              .class(button(blockChrome.secondary, s.h9, blockChromeWeb.hoverFill))
              .on('click', BlockApiKeysState.BlockApiKeysMessage.SavedSecret())
              .children('I saved it'),
          ),
        );

    const row = (k: ApiKey) => {
      const open = model.expanded === k.id;
      const { idle, stale } = BlockApiKeysState.keyView(k);
      const detailsId = `api-keys-details-${k.id}`;
      return h.li
        .key(k.id)
        .class(BlockApiKeysParts.css(s.row))
        .children(
          h.div.class(BlockApiKeysParts.css(s.rowTop)).children(
            h.div.class(BlockApiKeysParts.css(s.rowLead)).children(
              h.div
                .class(BlockApiKeysParts.css(s.nameLine))
                .children(
                  h.span.class(BlockApiKeysParts.css(s.keyName)).children(k.name),
                  BlockApiKeysParts.statusPill(h, k.env === 'live' ? 'success' : 'info').children(
                    k.env === 'live' ? 'Live' : 'Test',
                  ),
                  stale
                    ? BlockApiKeysParts.statusPill(h, 'warning').children(
                        icon(h, { icon: TriangleAlert, size: 12 }),
                        `Unused for ${idle} days`,
                      )
                    : '',
                ),
              h.span
                .class(BlockApiKeysParts.css(s.masked))
                .children(BlockApiKeysData.maskedSecret(k)),
              h.ul
                .attr('aria-label', `Scopes of ${k.name}`)
                .class(BlockApiKeysParts.css(s.scopes, web.listReset))
                .children(
                  k.scopes.map((scope) =>
                    h.li.key(scope).children(BlockApiKeysParts.monoTag(h).children(scope)),
                  ),
                ),
            ),
            h.div.class(BlockApiKeysParts.css(s.rowRight)).children(
              h.div.class(BlockApiKeysParts.css(s.dates)).children(
                h.span
                  .class(BlockApiKeysParts.css(s.date))
                  .style(stale ? { color: BlockApiKeysData.PILL.warning.ink } : {})
                  .children(
                    k.used === null ? 'Never used' : `Used ${BlockApiKeysData.dayWord(idle ?? 0)}`,
                  ),
                h.span
                  .class(BlockApiKeysParts.css(s.date))
                  .children(`Created ${BlockApiKeysData.formatDay(k.created)}`),
              ),
              h.button
                .attr('type', 'button')
                .attr('aria-label', `${open ? 'Hide' : 'Show'} details for ${k.name}`)
                .attr('aria-expanded', open ? 'true' : 'false')
                .attr('aria-controls', detailsId)
                .class(
                  button(
                    blockChrome.ghost,
                    s.toggle,
                    blockChromeWeb.hoverFill,
                    blockChromeWeb.hoverInk,
                  ),
                )
                .on('click', BlockApiKeysState.BlockApiKeysMessage.ToggledRow({ id: k.id }))
                .children(icon(h, { icon: open ? ChevronUp : ChevronDown, size: 16 })),
            ),
          ),
          open
            ? h.div
                .attr('id', detailsId)
                .class(BlockApiKeysParts.css(s.details))
                .children(
                  h.dl
                    .class(BlockApiKeysParts.css(s.facts))
                    .children(
                      h.div
                        .class(BlockApiKeysParts.css(s.fact))
                        .children(
                          h.dt.class(BlockApiKeysParts.css(s.factTerm)).children('Created by'),
                          h.dd.class(BlockApiKeysParts.css(s.factValue)).children(k.creator),
                        ),
                      h.div
                        .class(BlockApiKeysParts.css(s.fact))
                        .children(
                          h.dt
                            .class(BlockApiKeysParts.css(s.factTerm))
                            .children('Calls, last 7 days'),
                          h.dd
                            .class(BlockApiKeysParts.css(s.factValue, blockChromeWeb.tabular))
                            .children(k.calls.toLocaleString('en-US')),
                        ),
                    ),
                  model.revoking === k.id
                    ? h.div.class(BlockApiKeysParts.css(f.confirm)).children(
                        h.button
                          .attr('type', 'button')
                          .class(button(blockChrome.ghostOnFg, s.h9, blockChromeWeb.hoverFill))
                          .on('click', BlockApiKeysState.BlockApiKeysMessage.KeptKey())
                          .children('Keep key'),
                        h.button
                          .attr('type', 'button')
                          .class(button(blockChrome.primary, s.h9, f.revokeNow, web.revokeHover))
                          .on('click', BlockApiKeysState.BlockApiKeysMessage.Revoked({ id: k.id }))
                          .children('Revoke now'),
                      )
                    : h.button
                        .attr('type', 'button')
                        .attr('aria-label', `Revoke ${k.name}`)
                        .class(button(blockChrome.outline, s.h9, blockChromeWeb.hoverFill))
                        .on(
                          'click',
                          BlockApiKeysState.BlockApiKeysMessage.AskedRevoke({ id: k.id }),
                        )
                        .children('Revoke'),
                )
            : '',
        );
    };

    let panel: ReturnType<typeof reveal> | typeof form | '' = '';
    if (model.creating) {
      panel = form;
    } else if (model.secret !== null) {
      panel = reveal(model.secret);
    }

    return h.section
      .attr('aria-label', 'API keys')
      .class(BlockApiKeysParts.css(blockChrome.card, s.card), h.props.className)
      .children(
        h.div.class(BlockApiKeysParts.css(s.head)).children(
          h.div
            .class(BlockApiKeysParts.css(s.headLead))
            .children(
              h.h2
                .class(BlockApiKeysParts.css(s.titleRow))
                .children(
                  icon(h, { icon: KeyRound, size: 14, color: BlockApiKeysData.KEY_ICON }),
                  'API keys',
                ),
              h.p
                .class(BlockApiKeysParts.css(s.lede))
                .children(
                  'Keys act as your clinic group. Keep them on your server, never in a browser or in source control.',
                ),
            ),
          h.div.class(BlockApiKeysParts.css(s.headRight)).children(
            h.span
              .attr('aria-live', 'polite')
              .class(BlockApiKeysParts.css(s.count))
              .children(
                rollingNumber(h, {
                  key: 'api-keys-count',
                  text: String(model.keys.length),
                  className: BlockApiKeysParts.css(s.countNumber),
                }),
                'active',
              ),
            // A new secret stays on screen until it is saved, so the button waits.
            h.button
              .attr('type', 'button')
              .disabled(model.creating || model.secret !== null)
              .class(
                button(
                  blockChrome.primary,
                  s.h10,
                  s.gap2,
                  (model.creating || model.secret !== null) && blockChrome.disabled,
                  (model.creating || model.secret !== null) && blockChromeWeb.disabled,
                ),
              )
              .on('click', BlockApiKeysState.BlockApiKeysMessage.OpenedForm())
              .children(icon(h, { icon: Plus, size: 14 }), 'Create key'),
          ),
        ),
        panel,
        model.keys.length === 0
          ? h.p
              .class(BlockApiKeysParts.css(s.empty))
              .children('No keys yet. Create one to connect a tool.')
          : h.ul
              .attr('aria-label', 'Keys')
              .class(BlockApiKeysParts.css(s.list, web.listReset))
              .children(model.keys.map(row)),
        h.p
          .attr('role', 'status')
          .class(BlockApiKeysParts.css(blockChromeWeb.srOnly))
          .children(model.notice),
      );
  },
});

/**
 * API keys: create a scoped key, copy its secret once, and revoke keys nobody
 * uses. The secret shows until the reader says they saved it, then it is masked.
 */
export function blockApiKeys<M>(h: Html.H<M>, options: BlockApiKeysOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
