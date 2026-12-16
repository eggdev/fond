import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as UiAdvancedModelSelectorOptions from '@repo/design-system/ui/advanced-model-selector-options';
import type { AdvancedModelSelectorOptions } from '@repo/design-system/ui/advanced-model-selector-options';
import * as AdvancedModelSelectorState from '@repo/design-system/ui/advanced-model-selector-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { advancedPickers } from '@repo/design-system/ui/native/styles/advanced-pickers';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronsUpDown, Search } from 'lucide';

const Control = Native.component({
  ...AdvancedModelSelectorState.modelSelectorSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...AdvancedModelSelectorState.modelSelectorState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = advancedPickers(theme);
    const { models, placeholder, statusIdle, statusSent, sendLabel, className } = h.props;
    const current = models.find((m) => m.id === model.selected) ?? models[0];
    if (current === undefined) {
      return h.view;
    }
    const shown = models.find((m) => m.id === model.active) ?? current;
    const matches = AdvancedModelSelectorState.filterModels(models, model.query, model.category);
    const pressed = { backgroundColor: theme.hover };
    const letter = (provider: string) =>
      h.view
        .style(s.amsLetter.view)
        .children(h.text.style(s.strong.text).children(provider.slice(0, 1).toUpperCase()));

    const optionRow = (m: (typeof models)[number]) =>
      Pressable(h, {
        onPress: AdvancedModelSelectorState.modelSelectorMessage.Picked({ id: m.id }),
        props: { pressedStyle: pressed },
      })
        .key(m.id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${m.name}, ${m.provider}`)
        .prop('accessibilityState', { selected: m.id === model.selected })
        .style({
          ...s.amsOption.view,
          ...(m.id === model.active && s.amsOptionActive.view),
          ...(m.id === model.selected && s.amsOptionSelected.view),
        })
        .children(
          letter(m.provider),
          h.view
            .style(s.amsOptionBody.view)
            .children(
              h.text.style(s.label.text).children(m.name),
              h.text.style(s.meta.text).children(`${m.provider} · ${m.category}`),
            ),
        );

    const fact = (label: string, value: string) =>
      h.view
        .key(label)
        .style(s.stack.view)
        .children(
          h.text.style(s.meta.text).children(label),
          h.text.style(s.label.text).children(value),
        );

    const rating = (r: (typeof shown.ratings)[number]) =>
      h.view
        .key(r.label)
        .prop('accessible', true)
        .prop('accessibilityRole', 'progressbar')
        .prop('accessibilityLabel', `${r.label}: ${r.value} out of 10`)
        .prop('accessibilityValue', { min: 0, max: 10, now: r.value })
        .style(s.stack.view)
        .children(
          h.view
            .style(s.amsRatingHead.view)
            .children(
              h.text.style(s.meta.text).children(r.label),
              h.text.style(s.label.text).children(`${r.value}/10`),
            ),
          h.view
            .style(s.amsSegments.view)
            .children(
              ...globalThis.Array.from({ length: 10 }, (_, i) =>
                h.view
                  .key(`s${i}`)
                  .style({ ...s.amsSegment.view, ...(i < r.value && s.amsSegmentOn.view) }),
              ),
            ),
        );

    const setting = (st: (typeof shown.settings)[number]) => {
      const value =
        model.settings[AdvancedModelSelectorState.settingKey(shown.id, st.id)] ?? st.default;
      return h.view
        .key(`${shown.id}-${st.id}`)
        .style(s.stack.view)
        .children(
          h.text.style(s.meta.text).children(st.label),
          h.view
            .prop('accessibilityRole', 'radiogroup')
            .prop('accessibilityLabel', st.label)
            .style(s.amsSettingGroup.view)
            .children(
              ...st.values.map((v) =>
                Pressable(h, {
                  onPress: AdvancedModelSelectorState.modelSelectorMessage.Set({
                    model: shown.id,
                    setting: st.id,
                    value: v,
                  }),
                  props: { pressedStyle: pressed },
                })
                  .key(v)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'radio')
                  .prop('accessibilityLabel', `${st.label} ${v}`)
                  .prop('accessibilityState', { selected: v === value })
                  .style({
                    ...s.amsSettingOption.view,
                    ...(v === value && s.amsSettingOptionOn.view),
                  })
                  .children(
                    h.text
                      .style({
                        ...(v === value ? s.strong.text : s.meta.text),
                        ...s.capitalize.text,
                      })
                      .children(v),
                  ),
              ),
            ),
        );
    };

    const panel = h.view
      .key('panel')
      .prop('accessibilityLabel', 'Model picker')
      .style(s.amsPanel.view)
      .children(
        h.view.style(s.amsSearch.view).children(
          icon(h, { icon: Search, size: 14, color: theme.fgMuted }),
          h.input
            .key('search')
            .value(model.query)
            .prop('placeholder', 'Search models')
            .prop('placeholderTextColor', theme.fgMuted)
            .prop('accessibilityLabel', 'Search models')
            .prop('autoCorrect', false)
            .style({ ...s.amsSearchInput.view, ...s.amsSearchInput.text })
            .on('input', ({ value }: { readonly value: string }) =>
              AdvancedModelSelectorState.modelSelectorMessage.Searched({ value }),
            ),
        ),
        h.view
          .prop('accessibilityLabel', 'Categories')
          .style(s.amsCategories.view)
          .children(
            ...AdvancedModelSelectorState.categoriesOf(models).map((category) => {
              const on = category === model.category;
              return Pressable(h, {
                onPress: AdvancedModelSelectorState.modelSelectorMessage.CategoryPicked({
                  category,
                }),
                props: { pressedStyle: pressed },
              })
                .key(category)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', category)
                .prop('accessibilityState', { selected: on })
                .style({ ...s.amsCategory.view, ...(on && s.amsCategoryOn.view) })
                .children(
                  h.text.style({ ...s.label.text, ...(on && s.onAccent.text) }).children(category),
                );
            }),
          ),
        h.view
          .prop('accessibilityLabel', 'Models')
          .style(s.stack.view)
          .children(
            ...(matches.length === 0
              ? [h.text.key('none').style(s.amsEmpty.text).children('No models match that search.')]
              : matches.map(optionRow)),
          ),
        h.view
          .style(s.amsDetail.view)
          .children(
            h.view.children(
              h.text.style(s.strong.text).children(shown.name),
              h.text.style(s.meta.text).children(shown.provider),
              h.text.style(s.meta.text).children(shown.description),
            ),
            h.view
              .style(s.wrap.view)
              .children(
                fact('Context', shown.context),
                fact('Input', shown.input),
                fact('Output', shown.output),
              ),
            ...shown.ratings.map(rating),
            shown.settings.length !== 0 &&
              h.view.style(s.wrap.view).children(...shown.settings.map(setting)),
          ),
      );

    const sendOff = model.prompt.trim() === '';
    const root = h.view.style(s.amsRoot.view);
    return (className ? root.prop('className', className) : root).children(
      h.view
        .key('card')
        .style(s.amsCard.view)
        .children(
          h.input
            .key('prompt')
            .value(model.prompt)
            .prop('placeholder', placeholder)
            .prop('placeholderTextColor', theme.fgMuted)
            .prop('accessibilityLabel', 'Prompt')
            .prop('multiline', true)
            .style({ ...s.amsField.view, ...s.amsField.text })
            .on('input', ({ value }: { readonly value: string }) =>
              AdvancedModelSelectorState.modelSelectorMessage.Typed({ value }),
            ),
          h.view.style(s.amsRow.view).children(
            Pressable(h, {
              onPress: AdvancedModelSelectorState.modelSelectorMessage.Toggled(),
              props: { pressedStyle: pressed },
            })
              .key('chip')
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', `Select model, current model ${current.name}`)
              .prop('accessibilityState', { expanded: model.open })
              .style({ ...s.amsChip.view, ...(model.open && s.amsChipOpen.view) })
              .children(
                letter(current.provider),
                h.text.style(s.label.text).children(current.name),
                icon(h, { icon: ChevronsUpDown, size: 14, color: theme.fgMuted }),
              ),
            Pressable(h, {
              onPress: AdvancedModelSelectorState.modelSelectorMessage.Submitted(),
              props: { disabled: sendOff, pressedStyle: { opacity: 0.85 } },
            })
              .key('send')
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', sendLabel)
              .prop('accessibilityState', { disabled: sendOff })
              .style({ ...s.amsSend.view, ...(sendOff && s.dim.view) })
              .children(h.text.style({ ...s.strong.text, ...s.onAccent.text }).children(sendLabel)),
          ),
          model.open && panel,
        ),
      h.text
        .key('status')
        .prop('accessibilityLiveRegion', 'polite')
        .style({ ...s.meta.text, ...s.center.text })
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
  h: ThemedH<M>,
  options: AdvancedModelSelectorOptions<M> = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      uid: options.key ?? 'advanced-model-selector',
      models: (options.models ?? UiAdvancedModelSelectorOptions.sampleModels).map((m) => ({
        ...m,
        ratings: m.ratings.map((r) => ({ ...r })),
        settings: m.settings.map((st) => ({ ...st, values: [...st.values] })),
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
