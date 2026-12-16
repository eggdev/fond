import * as BlockEnvVariablesData from '@repo/design-system/ui/block-env-variables-data';
import type { EnvVariable } from '@repo/design-system/ui/block-env-variables-data';
import type { BlockEnvVariablesOptions } from '@repo/design-system/ui/block-env-variables-options';
import * as BlockEnvVariablesState from '@repo/design-system/ui/block-env-variables-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { textField } from '@repo/design-system/ui/styles/text-field';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import * as BlockApiKeysParts from '@repo/design-system/ui/web/internal/block-api-keys-parts';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockEnvVariablesForms from '@repo/design-system/ui/web/internal/block-env-variables-forms';
import { blockEnvVariablesUi as ui } from '@repo/design-system/ui/web/internal/block-env-variables-ui.stylex';
import { blockEnvVariablesWeb as web } from '@repo/design-system/ui/web/internal/block-env-variables.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Eye, EyeOff, Lock, Pencil, Plus, Search, Upload } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
  css(
    blockChrome.button,
    blockChrome.semibold,
    blockChromeWeb.buttonReset,
    blockChromeWeb.interactive,
    blockChromeWeb.nowrap,
    ...looks,
  );

const Control = Html.component(BlockEnvVariablesState.blockEnvVariablesSpec).make({
  ...BlockEnvVariablesState.blockEnvVariablesState,
  view: (h, model) => {
    const { shown } = BlockEnvVariablesState.blockEnvVariablesView(model);

    const envBox = (v: EnvVariable, e: (typeof BlockEnvVariablesData.ENVS)[number]) => {
      const on = v.values[e.id] !== undefined;
      const id = `env-vars-${v.key}-${e.id}`;
      return h.label
        .key(id)
        .attr('for', id)
        .class(css(web.envCheckLabel))
        .children(
          WebCheckbox.checkbox(h, {
            key: id,
            id,
            checked: on,
            className: css(ui.checkbox),
            attrs: { 'aria-label': `${v.key} in ${e.label}` },
            onCheckedChange: (next) =>
              BlockEnvVariablesState.BlockEnvVariablesMessage.ToggledEnv({
                key: v.key,
                env: e.id,
                on: next,
              }),
          }),
          h.span.class(css(web.envShort, on && web.envShortOn)).children(e.short),
        );
    };

    const iconButton = (
      name: string,
      icon: typeof Pencil,
      msg:
        | ReturnType<typeof BlockEnvVariablesState.BlockEnvVariablesMessage.Revealed>
        | ReturnType<typeof BlockEnvVariablesState.BlockEnvVariablesMessage.OpenedEdit>,
      pressed?: boolean,
    ) => {
      let ariaPressed: 'true' | 'false' | undefined;
      if (pressed !== undefined) {
        ariaPressed = pressed ? 'true' : 'false';
      }
      return h.button
        .attrs({ type: 'button', 'aria-label': name, 'aria-pressed': ariaPressed })
        .class(
          css(
            blockChrome.button,
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            blockChrome.ghostOnFg,
            blockChromeWeb.hoverFill,
            ui.iconBtn,
          ),
        )
        .on('click', msg)
        .children(uiIcon(h, { icon, size: 14 }));
    };

    const variableRow = (v: EnvVariable) => {
      const shownValue = model.revealed.includes(v.key);
      const editing = model.editing === v.key;
      return h.li
        .key(v.key)
        .class(css(web.varItem))
        .children(
          h.div.class(css(web.varRow)).children(
            h.div
              .class(css(web.varMetaCol))
              .children(
                h.span
                  .class(css(web.varKey))
                  .children(
                    v.key,
                    v.sensitive
                      ? [
                          uiIcon(h, { icon: Lock, size: 12, className: css(ui.lock) }),
                          h.span
                            .class(css(blockChromeWeb.srOnly))
                            .children(', sensitive, write-only'),
                        ]
                      : '',
                  ),
                h.span
                  .class(css(web.varSub))
                  .children(`${v.owner}, ${BlockEnvVariablesData.envRelativeTime(v.updated)}`),
              ),
            v.sensitive
              ? h.span.class(css(web.varValue)).children('Write-only value')
              : h.span
                  .class(css(web.varValue, blockChromeWeb.truncate))
                  .children(
                    shownValue
                      ? [
                          BlockEnvVariablesData.envFirstValue(v),
                          BlockEnvVariablesData.envDiffers(v)
                            ? h.span
                                .class(css(web.varDiffNote))
                                .children('  (differs by environment, see Compare)')
                            : '',
                        ]
                      : '••••••••••••',
                  ),
            h.div.class(css(web.varIcons)).children(
              v.sensitive
                ? ''
                : [
                    iconButton(
                      `${shownValue ? 'Hide' : 'Reveal'} ${v.key}`,
                      shownValue ? EyeOff : Eye,
                      BlockEnvVariablesState.BlockEnvVariablesMessage.Revealed({ key: v.key }),
                      shownValue,
                    ),
                    copyButton(h, {
                      key: `env-copy-${v.key}`,
                      value: BlockEnvVariablesData.envFirstValue(v),
                      label: `Copy ${v.key}`,
                      variant: 'plain',
                      className: css(ui.copyBtn),
                    }),
                  ],
              iconButton(
                `Edit ${v.key}`,
                Pencil,
                BlockEnvVariablesState.BlockEnvVariablesMessage.OpenedEdit({ key: v.key }),
              ),
            ),
            h.div
              .class(css(web.envBoxes))
              .children(BlockEnvVariablesData.ENVS.map((e) => envBox(v, e))),
          ),
          editing
            ? h.form
                .class(css(web.editForm))
                .attr('aria-label', `Edit ${v.key}`)
                .on('submit', () => BlockEnvVariablesState.BlockEnvVariablesMessage.SavedEdit(), {
                  preventDefault: true,
                })
                .on('keydown', ({ key }: { readonly key: string }) => {
                  let msg: typeof BlockEnvVariablesState.BlockEnvVariablesMessage.Type | undefined;
                  if (key === 'Escape') {
                    msg = BlockEnvVariablesState.BlockEnvVariablesMessage.ClosedEdit();
                  }
                  return msg;
                })
                .children(
                  h.div.class(css(web.editFieldCol)).children(
                    h.label
                      .attr('for', 'env-vars-edit')
                      .class(css(web.varSub))
                      .children(
                        v.sensitive
                          ? 'New value, saved write-only in every environment it is set in'
                          : 'Value in every environment it is set in',
                      ),
                    input(h, { className: css(web.monoInput) })
                      .attrs({
                        id: 'env-vars-edit',
                        type: v.sensitive ? 'password' : 'text',
                        autocomplete: 'off',
                        placeholder: v.sensitive ? 'Enter a new value' : '',
                      })
                      .value(
                        model.editValue === '' && !v.sensitive
                          ? BlockEnvVariablesData.envFirstValue(v)
                          : model.editValue,
                      )
                      .on('input', ({ value }: { readonly value: string }) =>
                        BlockEnvVariablesState.BlockEnvVariablesMessage.TypedEdit({ value }),
                      )
                      .onMount(BlockApiKeysParts.FocusOnMount({})),
                  ),
                  h.button
                    .attr('type', 'button')
                    .class(button(blockChrome.ghostOnFg, ui.h10, blockChromeWeb.hoverFill))
                    .on('click', BlockEnvVariablesState.BlockEnvVariablesMessage.ClosedEdit())
                    .children('Cancel'),
                  h.button
                    .attr('type', 'submit')
                    .disabled(v.sensitive && model.editValue === '')
                    .class(
                      button(
                        blockChrome.primary,
                        ui.h10,
                        ui.px5,
                        v.sensitive && model.editValue === '' && blockChrome.disabled,
                      ),
                    )
                    .children('Save'),
                )
            : '',
        );
    };

    const listBody =
      model.tab === 'compare'
        ? BlockEnvVariablesForms.renderEnvCompare(h, model, shown)
        : h.ul
            .attr('aria-label', 'Variables')
            .class(css(web.list))
            .children(shown.map(variableRow));

    return h.section
      .attr('aria-label', 'Environment variables')
      .class(css(blockChrome.card))
      .children(
        h.div.class(css(web.header)).children(
          h.div.children(
            h.h2.class(css(web.title)).children('Environment variables'),
            h.p
              .class(css(web.subtitle))
              .children(
                h.span.class(css(web.mono)).children('booking-api'),
                `, ${model.vars.length} ${model.vars.length === 1 ? 'key' : 'keys'} in ${BlockEnvVariablesData.ENVS.length} environments`,
              ),
          ),
          h.div.class(css(web.headerActions)).children(
            h.button
              .attr('type', 'button')
              .disabled(model.importing)
              .class(
                button(
                  blockChrome.outline,
                  ui.h10,
                  blockChromeWeb.hoverFill,
                  model.importing && blockChrome.disabled,
                ),
              )
              .on('click', BlockEnvVariablesState.BlockEnvVariablesMessage.OpenedImport())
              .children(uiIcon(h, { icon: Upload, size: 14 }), 'Import .env'),
            h.button
              .attr('type', 'button')
              .disabled(model.adding)
              .class(button(blockChrome.primary, ui.h10, model.adding && blockChrome.disabled))
              .on('click', BlockEnvVariablesState.BlockEnvVariablesMessage.OpenedAdd())
              .children(uiIcon(h, { icon: Plus, size: 14 }), 'Add variable'),
          ),
        ),
        model.adding ? BlockEnvVariablesForms.renderEnvAddForm(h, model) : '',
        model.importing ? BlockEnvVariablesForms.renderEnvImportForm(h, model) : '',
        h.div.class(css(web.toolbar)).children(
          h.div.class(css(web.searchWrap)).children(
            h.span.class(css(web.searchIcon)).children(uiIcon(h, { icon: Search, size: 14 })),
            h.input
              .class(
                stylex.props(textField.field, textField.regular, ui.searchInput).className ?? '',
              )
              .attrs({
                type: 'text',
                'aria-label': 'Search keys',
                placeholder: 'Search keys',
                autocomplete: 'off',
              })
              .value(model.query)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockEnvVariablesState.BlockEnvVariablesMessage.Searched({ value }),
              ),
          ),
          AgentKit.pillTabs(h, {
            key: 'env-vars-tab',
            label: 'View',
            raised: true,
            value: model.tab,
            tabs: [
              { value: 'variables', label: 'Variables' },
              { value: 'compare', label: 'Compare' },
            ],
            onChange: (value) =>
              BlockEnvVariablesState.BlockEnvVariablesMessage.PickedTab({ value }),
          }),
        ),
        shown.length === 0
          ? h.p.class(css(web.emptySearch)).children(`No key matches “${model.query.trim()}”.`)
          : listBody,
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.notice),
      );
  },
});

export function blockEnvVariables<M>(h: Html.H<M>, options: BlockEnvVariablesOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
