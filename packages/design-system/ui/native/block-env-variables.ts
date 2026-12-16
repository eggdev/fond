import * as Native from '@effect/ui-native/Native';
import * as BlockEnvVariablesData from '@repo/design-system/ui/block-env-variables-data';
import type { EnvVariable } from '@repo/design-system/ui/block-env-variables-data';
import type { BlockEnvVariablesOptions } from '@repo/design-system/ui/block-env-variables-options';
import * as BlockEnvVariablesState from '@repo/design-system/ui/block-env-variables-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockEnvVariablesForms from '@repo/design-system/ui/native/internal/block-env-variables-forms';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Eye, EyeOff, Lock, Pencil, Plus, Search, Upload } from 'lucide';

const Control = Native.component({
  ...BlockEnvVariablesState.blockEnvVariablesSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockEnvVariablesState.blockEnvVariablesState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { shown } = BlockEnvVariablesState.blockEnvVariablesView(model);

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
    const monoText = {
      fontFamily: NativeTokens.nativeMetrics.monoFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const variableRow = (v: EnvVariable) => {
      const shownValue = model.revealed.includes(v.key);
      const editing = model.editing === v.key;
      let displayValue = '••••••••••••';
      if (v.sensitive) {
        displayValue = 'Write-only value';
      } else if (shownValue) {
        displayValue = `${BlockEnvVariablesData.envFirstValue(v)}${BlockEnvVariablesData.envDiffers(v) ? '  (differs by environment)' : ''}`;
      }
      return h.view
        .key(v.key)
        .style({ paddingHorizontal: 20, paddingVertical: 12, gap: 8 })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            })
            .children(
              h.view.style({ flex: 1, minWidth: 0 }).children(
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.monoFamily,
                      fontSize: 14,
                      fontWeight: '500',
                      color: theme.fg,
                    })
                    .children(v.key),
                  v.sensitive && icon(h, { icon: Lock, size: 12, color: '#fbbf24' }),
                ),
                h.text
                  .style(smallMuted)
                  .children(`${v.owner}, ${BlockEnvVariablesData.envRelativeTime(v.updated)}`),
              ),
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
                !v.sensitive && [
                  button(h, {
                    variant: 'ghost',
                    size: 'icon-sm',
                    accessibleName: `${shownValue ? 'Hide' : 'Reveal'} ${v.key}`,
                    onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.Revealed({
                      key: v.key,
                    }),
                  })
                    .key(`rev-${v.key}`)
                    .children(
                      icon(h, { icon: shownValue ? EyeOff : Eye, size: 14, color: theme.fg }),
                    ),
                  copyButton(h, {
                    key: `env-copy-${v.key}`,
                    value: BlockEnvVariablesData.envFirstValue(v),
                    label: `Copy ${v.key}`,
                  }),
                ],
                button(h, {
                  variant: 'ghost',
                  size: 'icon-sm',
                  accessibleName: `Edit ${v.key}`,
                  onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.OpenedEdit({
                    key: v.key,
                  }),
                })
                  .key(`edit-${v.key}`)
                  .children(icon(h, { icon: Pencil, size: 14, color: theme.fg })),
              ),
            ),
          h.text.prop('numberOfLines', 1).style(monoText).children(displayValue),
          h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }).children(
            BlockEnvVariablesData.ENVS.map((e) => {
              const on = v.values[e.id] !== undefined;
              return h.view
                .key(`${v.key}-${e.id}`)
                .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                .children(
                  NativeCheckbox.checkbox(h, {
                    key: `env-vars-${v.key}-${e.id}`,
                    checked: on,
                    attrs: { 'aria-label': `${v.key} in ${e.label}` },
                    onCheckedChange: (next) =>
                      BlockEnvVariablesState.BlockEnvVariablesMessage.ToggledEnv({
                        key: v.key,
                        env: e.id,
                        on: next,
                      }),
                  }),
                  h.text
                    .style({ ...smallMuted, color: on ? theme.fg : theme.fgMuted })
                    .children(e.short),
                );
            }),
          ),
          editing &&
            h.view.style({ gap: 8, paddingTop: 4 }).children(
              h.text
                .style(smallMuted)
                .children(
                  v.sensitive
                    ? 'New value, saved write-only in every environment it is set in'
                    : 'Value in every environment it is set in',
                ),
              input(h, {})
                .prop('accessibilityLabel', `Edit ${v.key}`)
                .prop('placeholder', v.sensitive ? 'Enter a new value' : '')
                .prop(
                  'value',
                  model.editValue === '' && !v.sensitive
                    ? BlockEnvVariablesData.envFirstValue(v)
                    : model.editValue,
                )
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockEnvVariablesState.BlockEnvVariablesMessage.TypedEdit({ value }),
                ),
              h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }).children(
                button(h, {
                  variant: 'ghost',
                  label: 'Cancel',
                  onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.ClosedEdit(),
                }),
                button(h, {
                  label: 'Save',
                  disabled: v.sensitive && model.editValue === '',
                  onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.SavedEdit(),
                }),
              ),
            ),
        );
    };

    const listBody =
      model.tab === 'compare'
        ? BlockEnvVariablesForms.renderNativeEnvCompare(h, model, shown)
        : h.view.style({ paddingBottom: 8 }).children(...shown.map(variableRow));

    return h.view
      .prop('accessibilityLabel', 'Environment variables')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            padding: 20,
            borderWidth: 0,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view.style({ gap: 2 }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 16,
                  lineHeight: 24,
                  fontWeight: '600',
                  color: theme.fg,
                })
                .children('Environment variables'),
              h.text
                .style(smallMuted)
                .children(
                  `booking-api, ${model.vars.length} ${model.vars.length === 1 ? 'key' : 'keys'} in ${BlockEnvVariablesData.ENVS.length} environments`,
                ),
            ),
            h.view.style({ flexDirection: 'row', gap: 8 }).children(
              button(h, {
                variant: 'outline',
                size: 'sm',
                disabled: model.importing,
                onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.OpenedImport(),
              })
                .prop('accessibilityLabel', 'Import .env')
                .children(icon(h, { icon: Upload, size: 14, color: theme.fg }), 'Import .env'),
              button(h, {
                size: 'sm',
                disabled: model.adding,
                onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.OpenedAdd(),
              })
                .prop('accessibilityLabel', 'Add variable')
                .children(icon(h, { icon: Plus, size: 14, color: theme.onAccent }), 'Add variable'),
            ),
          ),
        model.adding && BlockEnvVariablesForms.renderNativeEnvAddForm(h, model),
        model.importing && BlockEnvVariablesForms.renderNativeEnvImportForm(h, model),
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: 20,
          })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 160 })
              .children(
                icon(h, { icon: Search, size: 14, color: theme.fgMuted }),
                h.view.style({ flex: 1 }).children(
                  input(h, { size: 'sm' })
                    .prop('accessibilityLabel', 'Search keys')
                    .prop('placeholder', 'Search keys')
                    .prop('value', model.query)
                    .on('input', ({ value }: { readonly value: string }) =>
                      BlockEnvVariablesState.BlockEnvVariablesMessage.Searched({ value }),
                    ),
                ),
              ),
            AgentKit.pillTabs(h, {
              key: 'env-vars-tab',
              label: 'View',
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
          ? h.text
              .style({ ...bodyText, color: theme.fgMuted, textAlign: 'center', padding: 24 })
              .children(`No key matches “${model.query.trim()}”.`)
          : listBody,
      );
  },
});

export function blockEnvVariables<M>(h: ThemedH<M>, options: BlockEnvVariablesOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
