import { Pressable } from '@effect/ui-native/kit';
import * as BlockEnvVariablesData from '@repo/design-system/ui/block-env-variables-data';
import type { EnvVariable } from '@repo/design-system/ui/block-env-variables-data';
import * as BlockEnvVariablesState from '@repo/design-system/ui/block-env-variables-state';
import type { BlockEnvVariablesModel } from '@repo/design-system/ui/block-env-variables-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { textArea } from '@repo/design-system/ui/native/text-area';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, CircleCheck, TriangleAlert } from 'lucide';

const CHIP_TONES = [
  { borderColor: '#60a5fa', color: '#93c5fd' },
  { borderColor: '#4ade80', color: '#86efac' },
  { borderColor: '#fb923c', color: '#fdba74' },
] as const;

export function renderNativeEnvAddForm(
  h: ThemedH<typeof BlockEnvVariablesState.BlockEnvVariablesMessage.Type>,
  model: BlockEnvVariablesModel,
) {
  const { theme } = h.reads;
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

  return h.view
    .style({
      borderWidth: 0,
      borderTopWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      padding: 20,
      gap: 12,
    })
    .children(
      h.text.style({ ...bodyText, fontWeight: '500' }).children('Key'),
      input(h, {})
        .prop('accessibilityLabel', 'Key')
        .prop('placeholder', 'CLINIC_TIMEZONE')
        .prop('autoCapitalize', 'characters')
        .prop('value', model.addKey)
        .on('input', ({ value }: { readonly value: string }) =>
          BlockEnvVariablesState.BlockEnvVariablesMessage.TypedAddKey({ value }),
        ),
      h.text.style({ ...bodyText, fontWeight: '500' }).children('Value'),
      input(h, {})
        .prop('accessibilityLabel', 'Value')
        .prop('placeholder', 'Europe/Dublin')
        .prop('secureTextEntry', model.addSensitive)
        .prop('value', model.addValue)
        .on('input', ({ value }: { readonly value: string }) =>
          BlockEnvVariablesState.BlockEnvVariablesMessage.TypedAddValue({ value }),
        ),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
        NativeCheckbox.checkbox(h, {
          key: 'env-vars-add-sensitive',
          checked: model.addSensitive,
          attrs: { 'aria-label': 'Sensitive, write-only after saving' },
          onCheckedChange: (on) =>
            BlockEnvVariablesState.BlockEnvVariablesMessage.SetAddSensitive({ on }),
        }),
        h.text.style(bodyText).children('Sensitive, write-only after saving'),
      ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }).children(
        BlockEnvVariablesData.ENVS.map((e) => {
          const on = model.addEnvs.includes(e.id);
          return h.view
            .key(`add-${e.id}`)
            .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
            .children(
              NativeCheckbox.checkbox(h, {
                key: `env-vars-add-${e.id}`,
                checked: on,
                attrs: { 'aria-label': `Include in ${e.label}` },
                onCheckedChange: (next) =>
                  BlockEnvVariablesState.BlockEnvVariablesMessage.SetAddEnv({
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
      model.addError !== '' &&
        h.text
          .prop('accessibilityLiveRegion', 'assertive')
          .style({ ...smallMuted, color: theme.errorFg })
          .children(model.addError),
      h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }).children(
        button(h, {
          variant: 'ghost',
          label: 'Cancel',
          onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.ClosedAdd(),
        }),
        button(h, {
          label: 'Add variable',
          onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.SubmittedAdd(),
        }),
      ),
    );
}

export function renderNativeEnvImportForm(
  h: ThemedH<typeof BlockEnvVariablesState.BlockEnvVariablesMessage.Type>,
  model: BlockEnvVariablesModel,
) {
  const { theme } = h.reads;
  const parsed = BlockEnvVariablesData.parseEnv(model.importText);
  const ready = parsed.filter((e) => e.problem === null);
  const envLabel = BlockEnvVariablesData.ENVS.find((e) => e.id === model.importEnv)?.label ?? '';
  const smallMuted = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: theme.fgMuted,
  };

  return h.view
    .style({
      borderWidth: 0,
      borderTopWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      padding: 20,
      gap: 12,
    })
    .children(
      textArea(h, {
        label: 'Paste a .env file',
        placeholder: 'KEY=value',
        rows: 6,
        value: model.importText,
        onUpdate: (value) => BlockEnvVariablesState.BlockEnvVariablesMessage.TypedImport({ value }),
      }),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Use an example',
          onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.TypedImport({
            value: BlockEnvVariablesData.SAMPLE_ENV_TEXT,
          }),
        }),
        h.text
          .style(smallMuted)
          .children(
            parsed.length === 0
              ? 'Nothing to import yet'
              : `${ready.length} of ${parsed.length} keys ready`,
          ),
      ),
      ...parsed.map((e) => {
        const exists = model.vars.some((v) => v.key === e.key);
        const note = BlockEnvVariablesData.envProblemNote(e, exists && e.problem === null);
        let entryIcon = TriangleAlert;
        if (e.problem === null) {
          entryIcon = exists ? Check : CircleCheck;
        }
        return h.view
          .key(`${e.line}-${e.key}`)
          .style({ flexDirection: 'row', alignItems: 'flex-start', gap: 8 })
          .children(
            icon(h, {
              icon: entryIcon,
              size: 14,
              color: e.problem === null ? '#4ade80' : '#fbbf24',
            }),
            h.view.style({ flex: 1 }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.monoFamily,
                  fontSize: 12,
                  color: theme.fg,
                  textDecorationLine: e.problem === null ? 'none' : 'line-through',
                })
                .children(e.key === '' ? '(no name)' : e.key),
              note !== '' && h.text.style(smallMuted).children(note),
            ),
          );
      }),
      AgentKit.pillTabs(h, {
        key: 'env-vars-import-env',
        label: 'Import into',
        value: model.importEnv,
        tabs: BlockEnvVariablesData.ENVS.map((e) => ({ value: e.id, label: e.label })),
        onChange: (value) =>
          BlockEnvVariablesState.BlockEnvVariablesMessage.PickedImportEnv({ value }),
      }),
      h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }).children(
        button(h, {
          variant: 'ghost',
          label: 'Cancel',
          onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.ClosedImport(),
        }),
        button(h, {
          disabled: ready.length === 0,
          label: `Import ${ready.length} ${ready.length === 1 ? 'key' : 'keys'}`,
          accessibleName: `Import ${ready.length} ${ready.length === 1 ? 'key' : 'keys'} into ${envLabel}`,
          onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.Imported(),
        }),
      ),
    );
}

export function renderNativeEnvCompare(
  h: ThemedH<typeof BlockEnvVariablesState.BlockEnvVariablesMessage.Type>,
  model: BlockEnvVariablesModel,
  shown: ReadonlyArray<EnvVariable>,
) {
  const { theme } = h.reads;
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

  return h.view.style({ paddingHorizontal: 20, paddingBottom: 12 }).children(
    shown.map((v, idx) => {
      const order = BlockEnvVariablesData.envPrintsOrder(v);
      const diff = BlockEnvVariablesData.envDiffers(v);
      const open = model.compareOpen === v.key;
      const headerRow = h.view.style({ gap: 8, paddingVertical: 10 }).children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
          .children(
            h.text.style({ ...monoText, fontSize: 14, fontWeight: '500' }).children(v.key),
            diff &&
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
                .children(
                  icon(h, { icon: TriangleAlert, size: 12, color: '#fbbf24' }),
                  h.text.style({ ...smallMuted, color: '#fbbf24' }).children('Differs'),
                ),
          ),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
          BlockEnvVariablesData.ENVS.map((e) => {
            const value = v.values[e.id];
            const tone = value === undefined ? undefined : CHIP_TONES[order.indexOf(value) % 3];
            return h.view
              .key(e.id)
              .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
              .children(
                h.text.style(smallMuted).children(`${e.short}:`),
                value === undefined
                  ? h.text.style(smallMuted).children('Not set')
                  : h.view
                      .style({
                        borderRadius: 4,
                        borderWidth: 1,
                        borderStyle: 'solid',
                        borderColor: tone?.borderColor ?? theme.line,
                        paddingHorizontal: 6,
                        paddingVertical: 1,
                      })
                      .children(
                        h.text
                          .style({ ...monoText, color: tone?.color ?? theme.fg })
                          .children(model.prints[value] ?? '······'),
                      ),
              );
          }),
        ),
      );

      return h.view
        .key(v.key)
        .style({
          borderWidth: 0,
          borderTopWidth: idx === 0 ? 0 : 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          diff
            ? Pressable(h, {
                onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.ToggledCompare({
                  key: v.key,
                }),
                props: { pressedStyle: { opacity: 0.8 } },
              })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', `${v.key} differs`)
                .children(headerRow)
            : headerRow,
          open &&
            diff &&
            h.view
              .style({ paddingBottom: 10, gap: 6 })
              .children(
                v.sensitive
                  ? h.text
                      .style(smallMuted)
                      .children(
                        'Write-only values are compared by fingerprint only. Edit the key to make them match.',
                      )
                  : h.text
                      .style(monoText)
                      .children(
                        `Dev: ${v.values['dev'] ?? '(not set)'} | Prev: ${v.values['prev'] ?? '(not set)'} | Prod: ${v.values['prod'] ?? '(not set)'}`,
                      ),
              ),
        );
    }),
  );
}
