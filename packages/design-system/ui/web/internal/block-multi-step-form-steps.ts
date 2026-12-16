import * as BlockMultiStepFormData from '@repo/design-system/ui/block-multi-step-form-data';
import * as BlockMultiStepFormState from '@repo/design-system/ui/block-multi-step-form-state';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { input } from '@repo/design-system/ui/web/input';
import { blockMultiStepFormWeb as web } from '@repo/design-system/ui/web/internal/block-multi-step-form.stylex';
import { numberInput } from '@repo/design-system/ui/web/number-input';
import { radioGroup } from '@repo/design-system/ui/web/radio-group';
import { select } from '@repo/design-system/ui/web/select';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof BlockMultiStepFormState.BlockMultiStepFormMessage.Type>;

type FormStepModel = {
  readonly index: number;
  readonly name: string;
  readonly kind: string;
  readonly days: ReadonlyArray<string>;
  readonly opens: string;
  readonly closes: string;
  readonly rooms: number;
  readonly people: number;
  readonly visit: string;
  readonly nameError: string;
  readonly daysError: string;
  readonly hoursError: string;
};

const id = (name: string) => `multi-step-form-${name}`;

export function renderFormStepBody(
  h: H,
  model: FormStepModel,
  summaryRows: ReadonlyArray<readonly [string, string, number]>,
) {
  const timeSelect = (name: 'opens' | 'closes', label: string) =>
    h.div
      .key(`select-${name}`)
      .class(css(web.fieldCol))
      .children(
        h.label.attr('for', id(name)).class(css(web.fieldLabel)).children(label),
        select(h, {
          key: id(name),
          id: id(name),
          value: model[name],
          onValueChange: (value) =>
            name === 'opens'
              ? BlockMultiStepFormState.BlockMultiStepFormMessage.SetOpens({ value })
              : BlockMultiStepFormState.BlockMultiStepFormMessage.SetCloses({ value }),
          items: BlockMultiStepFormData.FORM_TIMES,
          view: (s) => [
            s.trigger({ className: css(web.fullWidth) }, s.value()),
            s.content(
              {},
              ...BlockMultiStepFormData.FORM_TIMES.map((t) => s.item({ value: t.value })),
            ),
          ],
        }),
      );

  const counter = (
    name: string,
    label: string,
    value: number,
    range: { readonly min: number; readonly max: number },
    set: (n: number) => typeof BlockMultiStepFormState.BlockMultiStepFormMessage.Type,
  ) =>
    h.div
      .key(`counter-${name}`)
      .class(css(web.fieldCol))
      .children(
        h.label.attr('for', id(name)).class(css(web.fieldLabel)).children(label),
        numberInput(h, {
          value,
          min: range.min,
          max: range.max,
          variant: 'pill',
          decrementLabel: `Fewer ${label.toLowerCase()}`,
          incrementLabel: `More ${label.toLowerCase()}`,
          attrs: { id: id(name) },
          onChange: set,
        }),
      );

  return Match.value(model.index).pipe(
    Match.when(0, () =>
      h.div
        .key('fields-clinic')
        .class(css(web.fieldsStack))
        .children(
          h.div.class(css(web.fieldCol)).children(
            h.label.attr('for', id('name')).class(css(web.fieldLabel)).children('Clinic name'),
            input(h, { className: css(web.inputHeight) })
              .key('name')
              .attrs({
                id: id('name'),
                type: 'text',
                placeholder: 'Harbour Street Physio',
                autocomplete: 'organization',
                'aria-describedby': `${id('name')}-error`,
                'aria-invalid': model.nameError === '' ? undefined : 'true',
              })
              .value(model.name)
              .on('input', ({ value }) =>
                BlockMultiStepFormState.BlockMultiStepFormMessage.Named({ value }),
              ),
            h.p
              .attr('id', `${id('name')}-error`)
              .class(css(web.errorText))
              .children(model.nameError),
          ),
          h.fieldset
            .key('kind')
            .class(css(web.fieldset))
            .children(
              h.legend
                .attr('id', id('kind-legend'))
                .class(css(web.legend))
                .children('Kind of practice'),
              radioGroup(h, {
                key: id('kind'),
                value: model.kind,
                onValueChange: (value) =>
                  BlockMultiStepFormState.BlockMultiStepFormMessage.PickedKind({ value }),
                attrs: { 'aria-labelledby': id('kind-legend') },
                view: (g) => {
                  const gridCls = css(web.twoColGrid);
                  return g.root(gridCls === undefined ? {} : { className: gridCls }).children(
                    BlockMultiStepFormData.FORM_KINDS.map((k) =>
                      h.label
                        .key(k.value)
                        .class(css(web.choiceCard, model.kind === k.value && web.choiceCardOn))
                        .children(g.item(k.value), k.label),
                    ),
                  );
                },
              }),
            ),
        ),
    ),
    Match.when(1, () =>
      h.div
        .key('fields-hours')
        .class(css(web.fieldsStack))
        .children(
          h.fieldset
            .key('days')
            .attr('aria-describedby', `${id('days')}-error`)
            .class(css(web.fieldset))
            .children(
              h.legend.class(css(web.legend)).children('Open on'),
              h.div.class(css(web.daysWrap)).children(
                BlockMultiStepFormData.FORM_DAYS.map((day) => {
                  const on = model.days.includes(day);
                  return h.label
                    .key(day)
                    .class(css(web.dayChip, on && web.choiceCardOn))
                    .children(
                      WebCheckbox.checkbox(h, {
                        key: id(`day-${day}`),
                        checked: on,
                        onCheckedChange: (next) =>
                          BlockMultiStepFormState.BlockMultiStepFormMessage.ToggledDay({
                            day,
                            on: next,
                          }),
                      }),
                      day,
                    );
                }),
              ),
              h.p
                .attr('id', `${id('days')}-error`)
                .class(css(web.errorText))
                .children(model.daysError),
            ),
          h.div
            .class(css(web.fieldCol))
            .children(
              h.div
                .class(css(web.fourGapGrid))
                .children(timeSelect('opens', 'Opens at'), timeSelect('closes', 'Closes at')),
              h.p.attr('role', 'alert').class(css(web.errorText)).children(model.hoursError),
            ),
        ),
    ),
    Match.when(2, () =>
      h.div
        .key('fields-team')
        .class(css(web.fieldsStack))
        .children(
          h.div.class(css(web.fourGapGrid)).children(
            counter(
              'rooms',
              'Treatment rooms',
              model.rooms,
              BlockMultiStepFormData.FORM_ROOMS,
              (value) => BlockMultiStepFormState.BlockMultiStepFormMessage.SetRooms({ value }),
            ),
            counter(
              'people',
              'Practitioners',
              model.people,
              BlockMultiStepFormData.FORM_PEOPLE,
              (value) => BlockMultiStepFormState.BlockMultiStepFormMessage.SetPeople({ value }),
            ),
          ),
          h.div
            .key('visit')
            .class(css(web.fieldCol))
            .children(
              h.label
                .attr('for', id('visit'))
                .class(css(web.fieldLabel))
                .children('Usual visit length'),
              select(h, {
                key: id('visit'),
                id: id('visit'),
                value: model.visit,
                onValueChange: (value) =>
                  BlockMultiStepFormState.BlockMultiStepFormMessage.SetVisit({ value }),
                items: BlockMultiStepFormData.FORM_VISITS,
                view: (s) => [
                  s.trigger({ className: css(web.fullWidth) }, s.value()),
                  s.content(
                    {},
                    ...BlockMultiStepFormData.FORM_VISITS.map((v) => s.item({ value: v.value })),
                  ),
                ],
              }),
            ),
        ),
    ),
    Match.orElse(() =>
      h.dl
        .key('summary')
        .class(css(web.summaryList))
        .children(
          summaryRows.map(([term, value, step]) =>
            h.div
              .key(term)
              .class(css(web.summaryRow))
              .children(
                h.dt.class(css(web.summaryTerm)).children(term),
                h.dd.class(css(web.summaryVal)).children(value),
                h.dd.children(
                  button(h, {
                    variant: 'link',
                    size: 'sm',
                    onPress: BlockMultiStepFormState.BlockMultiStepFormMessage.ChangedIndex({
                      index: step,
                    }),
                  })
                    .attr('aria-label', `Change ${term.toLowerCase()}`)
                    .children('Change'),
                ),
              ),
          ),
        ),
    ),
  );
}
