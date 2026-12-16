import * as UiAdvancedModelSelectorOptions from '@repo/design-system/ui/advanced-model-selector-options';
import type { AdvancedModelSelectorOptions } from '@repo/design-system/ui/advanced-model-selector-options';
import * as AdvancedModelSelectorState from '@repo/design-system/ui/advanced-model-selector-state';
import { advancedPickers as styles } from '@repo/design-system/ui/styles/advanced-pickers';
import { icon } from '@repo/design-system/ui/web/icon';
import { advancedPickersWeb as web } from '@repo/design-system/ui/web/internal/advanced-pickers.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Cause } from 'effect';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ChevronsUpDown, Search } from 'lucide';

type StyleArg = stylex.StyleXStyles | false | null | undefined;
const css = (...list: ReadonlyArray<StyleArg>) => stylex.props(...list).className ?? '';

const sender =
  (queue: Queue.Queue<typeof AdvancedModelSelectorState.modelSelectorMessage.Type, Cause.Done>) =>
  (message: typeof AdvancedModelSelectorState.modelSelectorMessage.Type) =>
    Queue.offerUnsafe(queue, message);

const effectArgs = { open: Schema.Boolean, searchSeq: Schema.Number, triggerSeq: Schema.Number };

/** Focus (search on open, chip on a keyboard close) and dismissal (outside press, blur). */
const AdvancedModelSelectorEffects = Mount.makeStream(
  'AdvancedModelSelectorEffects',
  { args: effectArgs },
  (node: unknown, first, changes) =>
    Stream.callback<typeof AdvancedModelSelectorState.modelSelectorMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const send = sender(queue);
        const focus = (selector: string) => node.querySelector<HTMLElement>(selector)?.focus();
        const close = () =>
          send(AdvancedModelSelectorState.modelSelectorMessage.Closed({ refocus: false }));
        const onPointerDown = (event: PointerEvent) => {
          if (!(event.target instanceof Node && node.contains(event.target))) {
            close();
          }
        };
        let stop: AbortController | undefined;
        const listen = (on: boolean) => {
          stop?.abort();
          stop = on ? new AbortController() : undefined;
          if (stop !== undefined) {
            const { signal } = stop;
            document.addEventListener('pointerdown', onPointerDown, { capture: true, signal });
            window.addEventListener('blur', close, { signal });
          }
        };
        let last: typeof first | undefined;
        const apply = (next: typeof first) => {
          if (last?.open !== next.open) {
            listen(next.open);
          }
          if (next.open && last?.searchSeq !== next.searchSeq) {
            focus('input[type="search"]');
          }
          if (last !== undefined && last.triggerSeq !== next.triggerSeq) {
            focus('[aria-haspopup="listbox"]');
          }
          last = next;
        };
        apply(first);
        yield* Effect.addFinalizer(() => Effect.sync(() => listen(false)));
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) => Effect.sync(() => apply(next))),
        );
      }),
    ),
);

const Control = Html.component(AdvancedModelSelectorState.modelSelectorSpec).make({
  ...AdvancedModelSelectorState.modelSelectorState,
  view: (h, model) => {
    const { uid, models, placeholder, statusIdle, statusSent, sendLabel, className } = h.props;
    const current = models.find((m) => m.id === model.selected) ?? models[0];
    if (current === undefined) {
      return h.div;
    }
    const shown = models.find((m) => m.id === model.active) ?? current;
    const matches = AdvancedModelSelectorState.filterModels(models, model.query, model.category);
    const letter = (provider: string) =>
      h.span
        .attr('aria-hidden', 'true')
        .class(css(styles.amsLetter))
        .children(h.span.class(css(styles.strong)).children(provider.slice(0, 1).toUpperCase()));
    const optionRow = (m: (typeof models)[number]) =>
      h.div
        .key(m.id)
        .attrs({
          id: `${uid}-opt-${m.id}`,
          role: 'option',
          'aria-label': `${m.name}, ${m.provider}`,
          'aria-selected': m.id === model.selected ? 'true' : 'false',
        })
        .class(
          css(
            styles.amsOption,
            web.option,
            m.id === model.active && styles.amsOptionActive,
            m.id === model.selected && styles.amsOptionSelected,
          ),
        )
        .on('click', AdvancedModelSelectorState.modelSelectorMessage.Picked({ id: m.id }))
        .on(
          'pointermove',
          AdvancedModelSelectorState.modelSelectorMessage.Highlighted({ id: m.id }),
        )
        .children(
          letter(m.provider),
          h.span
            .class(css(styles.amsOptionBody))
            .children(
              h.span.class(css(styles.label)).children(m.name),
              h.span.class(css(styles.meta)).children(`${m.provider} · ${m.category}`),
            ),
        );

    const detail = h.div.class(css(styles.amsDetail)).children(
      h.div.children(
        h.p.class(css(styles.strong, web.flush)).children(shown.name),
        h.p.class(css(styles.meta, web.flush)).children(`${shown.provider} · ${shown.category}`),
        h.p.class(css(styles.meta, web.flush, web.gapTop)).children(shown.description),
      ),
      h.dl.class(css(styles.wrap, web.flush)).children(
        ...(
          [
            ['Context', shown.context],
            ['Input', shown.input],
            ['Output', shown.output],
          ] as const
        ).map(([label, value]) =>
          h.div
            .key(label)
            .class(css(styles.stack))
            .children(
              h.dt.class(css(styles.meta)).children(label),
              h.dd.class(css(styles.label, web.flush)).children(value),
            ),
        ),
      ),
      ...shown.ratings.map((r) =>
        h.div
          .key(r.label)
          .class(css(styles.stack))
          .children(
            h.div
              .class(css(styles.amsRatingHead))
              .children(
                h.span.class(css(styles.meta)).children(r.label),
                h.span.class(css(styles.label)).children(`${r.value}/10`),
              ),
            h.div
              .attrs({
                role: 'meter',
                'aria-label': `${r.label}: ${r.value} out of 10`,
                'aria-valuemin': '0',
                'aria-valuemax': '10',
                'aria-valuenow': String(r.value),
              })
              .class(css(styles.amsSegments))
              .children(
                ...globalThis.Array.from({ length: 10 }, (_, i) =>
                  h.span
                    .key(`s${i}`)
                    .class(css(styles.amsSegment, i < r.value && styles.amsSegmentOn)),
                ),
              ),
          ),
      ),
      shown.settings.length !== 0 &&
        h.div.class(css(styles.wrap)).children(
          ...shown.settings.map((s) => {
            const value =
              model.settings[AdvancedModelSelectorState.settingKey(shown.id, s.id)] ?? s.default;
            return h.fieldset
              .key(`${shown.id}-${s.id}`)
              .class(css(styles.stack, web.bare))
              .children(
                h.legend.class(css(styles.meta, web.bare)).children(s.label),
                h.div.class(css(styles.amsSettingGroup)).children(
                  ...s.values.map((v) =>
                    h.label
                      .key(v)
                      .class(
                        css(
                          styles.amsSettingOption,
                          web.settingOption,
                          v === value && styles.amsSettingOptionOn,
                        ),
                      )
                      .children(
                        h.input
                          .attrs({
                            type: 'radio',
                            name: `${uid}-${shown.id}-${s.id}`,
                            value: v,
                            'aria-label': `${s.label} ${v}`,
                          })
                          .class(css(web.srOnly))
                          .checked(v === value)
                          .on(
                            'change',
                            AdvancedModelSelectorState.modelSelectorMessage.Set({
                              model: shown.id,
                              setting: s.id,
                              value: v,
                            }),
                          ),
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(css(v === value ? styles.strong : styles.meta, styles.capitalize))
                          .children(v),
                      ),
                  ),
                ),
              );
          }),
        ),
    );

    const panel = h.div
      .key('panel')
      .attrs({ role: 'group', 'aria-label': 'Model picker' })
      .class(css(styles.amsPanel, web.panel))
      .on(
        'keydown',
        ({ key }) =>
          key === 'Escape'
            ? AdvancedModelSelectorState.modelSelectorMessage.KeyPressed({ key })
            : undefined,
        { preventDefault: true },
      )
      .children(
        h.label.class(css(styles.amsSearch, web.searchFrame)).children(
          icon(h, { icon: Search, size: 14 }),
          h.input
            .attrs({
              type: 'search',
              role: 'combobox',
              placeholder: 'Search models',
              autocomplete: 'off',
              'aria-label': 'Search models',
              'aria-controls': `${uid}-list`,
              'aria-expanded': 'true',
              'aria-autocomplete': 'list',
              'aria-activedescendant':
                model.active === '' ? undefined : `${uid}-opt-${model.active}`,
            })
            .value(model.query)
            .class(css(styles.amsSearchInput, web.searchInput))
            .on('input', ({ value }: { readonly value: string }) =>
              AdvancedModelSelectorState.modelSelectorMessage.Searched({ value }),
            )
            .on(
              'keydown',
              ({ key }) =>
                key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter'
                  ? AdvancedModelSelectorState.modelSelectorMessage.KeyPressed({ key })
                  : undefined,
              { preventDefault: true },
            ),
        ),
        h.div
          .attrs({ role: 'group', 'aria-label': 'Categories' })
          .class(css(styles.amsCategories))
          .children(
            ...AdvancedModelSelectorState.categoriesOf(models).map((category) => {
              const on = category === model.category;
              return h.button
                .key(category)
                .attrs({ type: 'button', 'aria-pressed': on ? 'true' : 'false' })
                .class(
                  css(
                    styles.amsCategory,
                    web.control,
                    on ? styles.amsCategoryOn : web.controlHover,
                  ),
                )
                .on(
                  'click',
                  AdvancedModelSelectorState.modelSelectorMessage.CategoryPicked({ category }),
                )
                .children(
                  h.span.class(css(styles.label, on && styles.onAccent)).children(category),
                );
            }),
          ),
        h.div
          .attrs({ id: `${uid}-list`, role: 'listbox', 'aria-label': 'Models' })
          .class(css(styles.stack, web.listScroll))
          .children(
            ...(matches.length === 0
              ? [
                  h.p
                    .key('none')
                    .class(css(styles.amsEmpty, web.flush))
                    .children('No models match that search.'),
                ]
              : matches.map(optionRow)),
          ),
        detail,
      );

    const chip = h.button
      .key('chip')
      .attrs({
        type: 'button',
        'aria-haspopup': 'listbox',
        'aria-expanded': model.open ? 'true' : 'false',
      })
      .class(css(styles.amsChip, web.control, model.open ? styles.amsChipOpen : web.controlHover))
      .on('click', AdvancedModelSelectorState.modelSelectorMessage.Toggled())
      .children(
        letter(current.provider),
        h.span.class(css(web.srOnly)).children('Select model, current model '),
        h.span.class(css(styles.label)).children(current.name),
        icon(h, { icon: ChevronsUpDown, size: 14 }),
      );

    const sendOff = model.prompt.trim() === '';
    return h.div.class(css(styles.amsRoot), className).children(
      h.div
        .class(css(styles.amsCard))
        .onMount(
          AdvancedModelSelectorEffects({
            open: model.open,
            searchSeq: model.searchSeq,
            triggerSeq: model.triggerSeq,
          }),
        )
        .children(
          h.textarea
            .attrs({ placeholder, rows: '3', 'aria-label': 'Prompt' })
            .value(model.prompt)
            .class(css(styles.amsField, web.field))
            .on('input', ({ value }: { readonly value: string }) =>
              AdvancedModelSelectorState.modelSelectorMessage.Typed({ value }),
            ),
          h.div.class(css(styles.amsRow)).children(
            chip,
            h.button
              .key('send')
              .attrs({ type: 'button' })
              .disabled(sendOff)
              .class(
                css(
                  styles.amsSend,
                  web.control,
                  sendOff && styles.dim,
                  sendOff && web.sendDisabled,
                ),
              )
              .on('click', AdvancedModelSelectorState.modelSelectorMessage.Submitted())
              .children(h.span.class(css(styles.strong, styles.onAccent)).children(sendLabel)),
          ),
          model.open && panel,
        ),
      h.p
        .attr('role', 'status')
        .class(css(styles.meta, styles.center, web.flush))
        .children(model.sent ? statusSent : statusIdle),
    );
  },
});

/**
 * A prompt box with a model chip. The chip opens a picker with search,
 * category chips, a model list and the highlighted model's ratings and
 * settings; Send emits the prompt with the model and its settings.
 */
export function advancedModelSelector<M>(
  h: Html.H<M>,
  options: AdvancedModelSelectorOptions<M> = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      uid: h.id('advanced-model-selector', options.key),
      models: (options.models ?? UiAdvancedModelSelectorOptions.sampleModels).map((m) => ({
        ...m,
        ratings: m.ratings.map((r) => ({ ...r })),
        settings: m.settings.map((s) => ({ ...s, values: [...s.values] })),
      })),
      defaultModel: options.defaultModel ?? '',
      placeholder: options.placeholder ?? 'What do you want to do?',
      prompt: options.defaultPrompt ?? '',
      statusIdle: options.statusIdle ?? 'Ready · illustrative model data',
      statusSent: options.statusSent ?? 'Prompt sent · illustrative model data',
      sendLabel: options.sendLabel ?? 'Send prompt',
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      ModelChanged: ({ id }) => options.onModelChange?.(id),
      Submitted: (send) => options.onSubmit?.(send),
    },
  });
}
