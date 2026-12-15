import * as BlockEnvVariablesData from '@repo/design-system/ui/block-env-variables-data';
import type { EnvVariable } from '@repo/design-system/ui/block-env-variables-data';
import * as BlockEnvVariablesState from '@repo/design-system/ui/block-env-variables-state';
import type { BlockEnvVariablesModel } from '@repo/design-system/ui/block-env-variables-state';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import * as BlockApiKeysParts from '@repo/design-system/ui/web/internal/block-api-keys-parts';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockEnvVariablesWeb as web } from '@repo/design-system/ui/web/internal/block-env-variables.stylex';
import { textArea } from '@repo/design-system/ui/web/text-area';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Check, CircleCheck, TriangleAlert, Upload } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const CHIP_TONES = [
  { borderColor: '#60a5fa', color: '#93c5fd' },
  { borderColor: '#4ade80', color: '#86efac' },
  { borderColor: '#fb923c', color: '#fdba74' },
] as const;

export function renderEnvAddForm(
  h: Html.H<typeof BlockEnvVariablesState.BlockEnvVariablesMessage.Type>,
  model: BlockEnvVariablesModel,
) {
  return h.form
    .class(css(web.formPanel))
    .attr('aria-label', 'Add a variable')
    .on('submit', BlockEnvVariablesState.BlockEnvVariablesMessage.SubmittedAdd(), {
      preventDefault: true,
    })
    .children(
      h.div.class(css(web.twoCol)).children(
        h.div.class(css(web.fieldCol)).children(
          h.label.attr('for', 'env-vars-add-key').class(css(web.fieldLabel)).children('Key'),
          input(h, { className: css(web.monoInput) })
            .attrs({
              id: 'env-vars-add-key',
              placeholder: 'CLINIC_TIMEZONE',
              autocomplete: 'off',
              autocapitalize: 'characters',
              'aria-invalid': model.addError === '' ? undefined : 'true',
              'aria-describedby': model.addError === '' ? undefined : 'env-vars-add-error',
            })
            .value(model.addKey)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockEnvVariablesState.BlockEnvVariablesMessage.TypedAddKey({ value }),
            )
            .onMount(BlockApiKeysParts.FocusOnMount({})),
        ),
        h.div.class(css(web.fieldCol)).children(
          h.label.attr('for', 'env-vars-add-value').class(css(web.fieldLabel)).children('Value'),
          input(h, { className: css(web.monoInput) })
            .attrs({
              id: 'env-vars-add-value',
              placeholder: 'Europe/Dublin',
              autocomplete: 'off',
              type: model.addSensitive ? 'password' : 'text',
            })
            .value(model.addValue)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockEnvVariablesState.BlockEnvVariablesMessage.TypedAddValue({ value }),
            ),
        ),
      ),
      h.div.class(css(web.checkRow)).children(
        h.label
          .attr('for', 'env-vars-add-sensitive')
          .class(css(web.sensitiveLabel))
          .children(
            WebCheckbox.checkbox(h, {
              key: 'env-vars-add-sensitive',
              id: 'env-vars-add-sensitive',
              checked: model.addSensitive,
              onCheckedChange: (on) =>
                BlockEnvVariablesState.BlockEnvVariablesMessage.SetAddSensitive({ on }),
            }),
            'Sensitive, write-only after saving',
          ),
        BlockEnvVariablesData.ENVS.map((e) => {
          const id = `env-vars-add-${e.id}`;
          const on = model.addEnvs.includes(e.id);
          return h.label
            .key(id)
            .attr('for', id)
            .class(css(web.envCheckLabel))
            .children(
              WebCheckbox.checkbox(h, {
                key: id,
                id,
                checked: on,
                onCheckedChange: (next) =>
                  BlockEnvVariablesState.BlockEnvVariablesMessage.SetAddEnv({
                    env: e.id,
                    on: next,
                  }),
              }),
              h.span.class(css(web.envShort, on && web.envShortOn)).children(e.short),
            );
        }),
      ),
      model.addError === ''
        ? ''
        : h.p
            .attrs({ id: 'env-vars-add-error', role: 'alert' })
            .class(css(web.errorText))
            .children(model.addError),
      h.div.class(css(web.formFooter)).children(
        button(h, {
          variant: 'ghost',
          onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.ClosedAdd(),
        }).children('Cancel'),
        button(h, {
          onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.SubmittedAdd(),
        }).children('Add variable'),
      ),
    );
}

export function renderEnvImportForm(
  h: Html.H<typeof BlockEnvVariablesState.BlockEnvVariablesMessage.Type>,
  model: BlockEnvVariablesModel,
) {
  const parsed = BlockEnvVariablesData.parseEnv(model.importText);
  const ready = parsed.filter((e) => e.problem === null);
  const envLabel = BlockEnvVariablesData.ENVS.find((e) => e.id === model.importEnv)?.label ?? '';

  return h.section
    .attr('aria-label', 'Import a .env file')
    .class(css(web.formPanel))
    .dropTarget({ accepts: ['Files'], dropEffect: 'copy' })
    .on('drop', ({ files }: { readonly files: ReadonlyArray<File> }) =>
      BlockEnvVariablesState.BlockEnvVariablesMessage.ChoseFiles({ files }),
    )
    .children(
      h.div.class(css(web.twoCol)).children(
        h.div.class(css(web.fieldCol)).children(
          textArea(h, {
            label: 'Paste a .env file, or choose or drop one',
            id: 'env-vars-import-text',
            placeholder: 'KEY=value',
            rows: 6,
            autoFocus: true,
            value: model.importText,
            onUpdate: (value) =>
              BlockEnvVariablesState.BlockEnvVariablesMessage.TypedImport({ value }),
          }),
          h.div.class(css(web.importTools)).children(
            h.label.class(css(web.fileLabel)).children(
              icon(h, { icon: Upload, size: 14 }),
              'Choose a file',
              h.input
                .attrs({
                  type: 'file',
                  accept: '.env,.txt,text/plain',
                  'aria-label': 'Choose a .env file',
                })
                .class(css(blockChromeWeb.srOnly))
                .value('')
                .on('change', ({ files }: { readonly files: ReadonlyArray<File> }) =>
                  BlockEnvVariablesState.BlockEnvVariablesMessage.ChoseFiles({ files }),
                ),
            ),
            h.button
              .attr('type', 'button')
              .class(css(web.linkBtn))
              .on(
                'click',
                BlockEnvVariablesState.BlockEnvVariablesMessage.TypedImport({
                  value: BlockEnvVariablesData.SAMPLE_ENV_TEXT,
                }),
              )
              .children('Use an example'),
            h.span.attr('role', 'status').class(css(web.varSub)).children(model.importNote),
          ),
        ),
        h.div.class(css(web.fieldCol)).children(
          h.p
            .attr('aria-live', 'polite')
            .class(css(web.fieldLabel))
            .children(
              parsed.length === 0
                ? 'Nothing to import yet'
                : `${ready.length} of ${parsed.length} keys ready`,
            ),
          h.ul
            .attr('aria-label', 'Parsed keys')
            .class(css(web.parsedList))
            .children(
              parsed.map((e) => {
                const exists = model.vars.some((v) => v.key === e.key);
                const note = BlockEnvVariablesData.envProblemNote(e, exists && e.problem === null);
                return h.li
                  .key(`${e.line}-${e.key}`)
                  .class(css(web.parsedItem))
                  .children(
                    e.problem === null
                      ? icon(h, { icon: exists ? Check : CircleCheck, size: 14 })
                      : icon(h, { icon: TriangleAlert, size: 14 }),
                    h.span
                      .class(css(web.parsedText))
                      .children(
                        h.span
                          .class(css(web.parsedKey, e.problem !== null && web.parsedKeyBad))
                          .children(e.key === '' ? '(no name)' : e.key),
                        note === '' ? '' : h.span.class(css(web.varSub)).children(note),
                      ),
                  );
              }),
            ),
        ),
      ),
      h.div.class(css(web.importFooter)).children(
        h.div.class(css(web.importTarget)).children(
          h.span.class(css(web.subtitle)).children('Import into'),
          AgentKit.pillTabs(h, {
            key: 'env-vars-import-env',
            label: 'Import into',
            value: model.importEnv,
            tabs: BlockEnvVariablesData.ENVS.map((e) => ({ value: e.id, label: e.label })),
            onChange: (value) =>
              BlockEnvVariablesState.BlockEnvVariablesMessage.PickedImportEnv({ value }),
          }),
        ),
        h.div.class(css(web.formFooter)).children(
          button(h, {
            variant: 'ghost',
            onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.ClosedImport(),
          }).children('Cancel'),
          button(h, {
            disabled: ready.length === 0,
            onPress: BlockEnvVariablesState.BlockEnvVariablesMessage.Imported(),
          })
            .attr(
              'aria-label',
              `Import ${ready.length} ${ready.length === 1 ? 'key' : 'keys'} into ${envLabel}`,
            )
            .children(`Import ${ready.length} ${ready.length === 1 ? 'key' : 'keys'}`),
        ),
      ),
    );
}

export function renderEnvCompare(
  h: Html.H<typeof BlockEnvVariablesState.BlockEnvVariablesMessage.Type>,
  model: BlockEnvVariablesModel,
  shown: ReadonlyArray<EnvVariable>,
) {
  const diffBlock = (v: EnvVariable) => {
    if (v.sensitive) {
      return h.p
        .class(css(web.varSub))
        .children(
          'Write-only values are compared by fingerprint only. Edit the key to make them match.',
        );
    }
    const pairs = [
      [BlockEnvVariablesData.ENVS[0], BlockEnvVariablesData.ENVS[1]],
      [BlockEnvVariablesData.ENVS[1], BlockEnvVariablesData.ENVS[2]],
    ] as const;
    return h.div.class(css(web.diffPairs)).children(
      pairs.map(([a, b]) => {
        const av = v.values[a.id];
        const bv = v.values[b.id];
        return h.div
          .key(`${a.id}-${b.id}`)
          .class(css(web.diffCard))
          .children(
            h.div.class(css(web.diffCardHead)).children(`${a.label} to ${b.label}`),
            av === bv
              ? h.div
                  .class(css(web.diffSame))
                  .children(av === undefined ? 'Not set in either.' : 'No change.')
              : [
                  h.div
                    .key('old')
                    .class(css(web.diffLine, web.diffOld))
                    .children(
                      h.span.attr('aria-hidden', 'true').children('-'),
                      h.span.class(css(web.diffVal)).children(av ?? '(not set)'),
                    ),
                  h.div
                    .key('new')
                    .class(css(web.diffLine, web.diffNew))
                    .children(
                      h.span.attr('aria-hidden', 'true').children('+'),
                      h.span.class(css(web.diffVal)).children(bv ?? '(not set)'),
                    ),
                ],
          );
      }),
    );
  };

  return h.div.class(css(web.compareWrap)).children(
    h.div
      .attr('aria-hidden', 'true')
      .class(css(web.compareHead))
      .children(
        h.span.children('Key'),
        BlockEnvVariablesData.ENVS.map((e) => h.span.key(e.id).children(e.label)),
      ),
    h.ul
      .attr('aria-label', 'Value fingerprints by environment')
      .class(css(web.compareList))
      .children(
        shown.map((v, idx) => {
          const order = BlockEnvVariablesData.envPrintsOrder(v);
          const diff = BlockEnvVariablesData.envDiffers(v);
          const open = model.compareOpen === v.key;
          const row = h.div.class(css(web.compareRow)).children(
            h.span
              .class(css(web.varKey))
              .children(
                v.key,
                diff
                  ? h.span
                      .class(css(web.diffBadge))
                      .children(icon(h, { icon: TriangleAlert, size: 12 }), 'Differs')
                  : '',
              ),
            BlockEnvVariablesData.ENVS.map((e) => {
              const value = v.values[e.id];
              const tone = value === undefined ? undefined : CHIP_TONES[order.indexOf(value) % 3];
              return h.span.key(e.id).children(
                value === undefined
                  ? h.span.class(css(web.subtitle)).children('Not set')
                  : h.span
                      .attr(
                        'aria-label',
                        `${e.label} fingerprint ${model.prints[value] ?? 'pending'}`,
                      )
                      .class(css(web.fpChip))
                      .style(tone === undefined ? {} : tone)
                      .children(model.prints[value] ?? '······'),
              );
            }),
          );
          return h.li
            .key(v.key)
            .class(css(web.compareItem, idx === shown.length - 1 && web.compareItemLast))
            .children(
              diff
                ? h.button
                    .attrs({
                      type: 'button',
                      'aria-expanded': open ? 'true' : 'false',
                      'aria-label': `${v.key} differs between environments, ${open ? 'hide' : 'show'} the difference`,
                    })
                    .class(css(web.compareBtn))
                    .on(
                      'click',
                      BlockEnvVariablesState.BlockEnvVariablesMessage.ToggledCompare({
                        key: v.key,
                      }),
                    )
                    .children(row)
                : row,
              open && diff ? diffBlock(v) : '',
            );
        }),
      ),
  );
}
