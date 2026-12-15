import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { Hue } from '@repo/design-system/ui/block-colors';
import * as BlockGoalTrackerData from '@repo/design-system/ui/block-goal-tracker-data';
import type { GoalKeyResult, GoalObjective } from '@repo/design-system/ui/block-goal-tracker-data';
import type { BlockGoalTrackerOptions } from '@repo/design-system/ui/block-goal-tracker-options';
import * as BlockGoalTrackerState from '@repo/design-system/ui/block-goal-tracker-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockGoalTrackerWeb as web } from '@repo/design-system/ui/web/internal/block-goal-tracker.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { textarea } from '@repo/design-system/ui/web/textarea';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockGoalTrackerState.blockGoalTrackerSpec).make({
  ...BlockGoalTrackerState.blockGoalTrackerState,
  view: (h, model) => {
    const { quarter, current, valueOf, objPct, statusOf, overall } =
      BlockGoalTrackerState.blockGoalTrackerView(model);

    const bar = (pct: number, label: string, hue: Hue) =>
      h.div
        .attrs({
          role: 'progressbar',
          'aria-label': label,
          'aria-valuemin': '0',
          'aria-valuemax': '100',
          'aria-valuenow': String(Math.round(pct)),
        })
        .class(css(web.barTrack))
        .children(
          h.div
            .class(css(web.barFill))
            .style({ width: `${pct}%`, backgroundColor: BlockColors.hueColors[hue].fill }),
        );

    const checkInForm = (kr: GoalKeyResult) => {
      const d = model.draft;
      if (d === null) {
        return '';
      }
      const parsed = BlockGoalTrackerData.parseGoalDraft(d.value);
      const now = BlockGoalTrackerData.goalKrPct(kr, valueOf(kr));
      const next = parsed === null ? now : BlockGoalTrackerData.goalKrPct(kr, parsed);
      return h.form
        .key(`form-${kr.id}`)
        .attr('aria-label', `Check in on ${kr.label}`)
        .class(css(web.form))
        .on('submit', BlockGoalTrackerState.BlockGoalTrackerMessage.Saved(), {
          preventDefault: true,
        })
        .children(
          h.div.class(css(web.formRow)).children(
            h.div.class(css(web.field)).children(
              h.label
                .attr('for', `ci-value-${kr.id}`)
                .class(css(web.fieldLabel))
                .children(
                  `New value, target ${BlockGoalTrackerData.fmtGoalValue(kr.target)}${kr.unit}`,
                ),
              input(h, { className: css(web.valueInput) })
                .attrs({
                  id: `ci-value-${kr.id}`,
                  inputmode: 'decimal',
                  autocomplete: 'off',
                  'aria-invalid': parsed === null ? 'true' : undefined,
                })
                .value(d.value)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockGoalTrackerState.BlockGoalTrackerMessage.EditedValue({ value }),
                ),
            ),
            toggleGroup(h, {
              key: `ci-status-${kr.id}`,
              type: 'single',
              value: d.status,
              onValueChange: (v) =>
                v === '' || globalThis.Array.isArray(v)
                  ? undefined
                  : BlockGoalTrackerState.BlockGoalTrackerMessage.PickedStatus({ status: v }),
              attrs: { 'aria-label': 'Status' },
              view: (g) =>
                g
                  .root()
                  .children(
                    BlockGoalTrackerData.GOAL_STATUSES.map((s) =>
                      g.item(s).children(BlockGoalTrackerData.GOAL_STATUS[s].label),
                    ),
                  ),
            }),
          ),
          h.div.class(css(web.field)).children(
            h.label
              .attr('for', `ci-note-${kr.id}`)
              .class(css(web.fieldLabel))
              .children('Note for the team'),
            textarea(h, { className: css(web.noteInput) })
              .attrs({
                id: `ci-note-${kr.id}`,
                placeholder: 'What moved this week, and what is in the way',
              })
              .value(d.note)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockGoalTrackerState.BlockGoalTrackerMessage.EditedNote({ value }),
              ),
          ),
          h.div.class(css(web.formActions)).children(
            h.span
              .class(css(web.formPreview, blockChromeWeb.tabular))
              .attr('aria-live', 'polite')
              .children(
                `${Math.round(now)}% to `,
                h.span.class(css(web.formPreviewStrong)).children(`${Math.round(next)}%`),
              ),
            h.div.class(css(web.btnGroup)).children(
              button(h, {
                variant: 'ghost',
                onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.Cancelled(),
              }).children('Cancel'),
              button(h, {
                disabled: parsed === null,
                onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.Saved(),
              })
                .attr('type', 'submit')
                .children('Save check-in'),
            ),
          ),
        );
    };

    const krRow = (kr: GoalKeyResult, obj: GoalObjective) => {
      const value = valueOf(kr);
      const editing = model.draft?.id === kr.id;
      const note = model.notes.find((n) => n.id === kr.id)?.note;
      return h.li
        .key(kr.id)
        .class(css(web.krRow))
        .children(
          h.div.class(css(web.krTop)).children(
            h.span.class(css(web.krLabel)).children(kr.label),
            h.span
              .class(css(web.krMeta, blockChromeWeb.tabular))
              .children(
                `${BlockGoalTrackerData.fmtGoalValue(value)}${kr.unit} of ${BlockGoalTrackerData.fmtGoalValue(kr.target)}${kr.unit}`,
              ),
            current && !editing
              ? button(h, {
                  variant: 'outline',
                  size: 'sm',
                  onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.OpenedCheckIn({
                    id: kr.id,
                  }),
                }).children(
                  'Check in',
                  h.span.class(css(blockChromeWeb.srOnly)).children(` on ${kr.label}`),
                )
              : '',
          ),
          editing
            ? checkInForm(kr)
            : bar(
                BlockGoalTrackerData.goalKrPct(kr, value),
                `${kr.label} progress`,
                BlockGoalTrackerData.goalBarHue(kr.id, obj.hue),
              ),
          note !== undefined && !editing
            ? h.p.class(css(web.krNote)).children(`Last check-in: ${note}`)
            : '',
        );
    };

    const objective = (o: GoalObjective, index: number, total: number) => {
      const open = model.open.includes(o.id);
      const status = statusOf(o);
      const toneHue =
        BlockGoalTrackerData.GOAL_TONE_HUE[BlockGoalTrackerData.GOAL_STATUS[status].tone];
      const ownerColor = BlockColors.hueColors[o.hue];
      return h.li
        .key(o.id)
        .class(css(web.objItem, index === total - 1 && web.objItemLast))
        .children(
          h.h3.class(css(web.objHeading)).children(
            h.button
              .attrs({
                type: 'button',
                'aria-expanded': open ? 'true' : 'false',
                'aria-controls': `goal-${o.id}`,
              })
              .class(css(web.objBtn, blockChromeWeb.hoverFill))
              .on(
                'click',
                BlockGoalTrackerState.BlockGoalTrackerMessage.ToggledObjective({ id: o.id }),
              )
              .children(
                h.span.class(css(web.objTop)).children(
                  h.span
                    .class(css(web.chevron, open && web.chevronOpen))
                    .children(icon(h, { icon: ChevronRight, size: 16 })),
                  h.span.class(css(web.objTitle)).children(o.title),
                  h.span
                    .attrs({ 'aria-hidden': 'true', title: o.owner })
                    .class(css(web.initials))
                    .style({
                      borderColor: ownerColor.fill,
                      backgroundColor: BlockColors.withAlpha(ownerColor.fill, 0.2),
                    })
                    .children(o.initials),
                  h.span
                    .class(css(web.chip))
                    .style({
                      backgroundColor: BlockColors.withAlpha(
                        BlockColors.hueColors[toneHue].fill,
                        0.15,
                      ),
                      color: BlockColors.hueColors[toneHue].ink,
                    })
                    .children(BlockGoalTrackerData.GOAL_STATUS[status].label),
                ),
                h.span
                  .class(css(web.objBarRow))
                  .children(
                    bar(
                      objPct(o),
                      `${o.title} progress`,
                      BlockGoalTrackerData.goalBarHue(o.id, o.hue),
                    ),
                    h.span
                      .class(css(web.objPct, blockChromeWeb.tabular))
                      .children(
                        rollingNumber(h, { key: `pct-${o.id}`, text: `${Math.round(objPct(o))}%` }),
                      ),
                  ),
              ),
          ),
          open
            ? h.div
                .key(`panel-${o.id}`)
                .attr('id', `goal-${o.id}`)
                .children(
                  h.ul
                    .attr('aria-label', `Key results for ${o.title}`)
                    .class(css(web.listReset, web.krList))
                    .children(o.krs.map((k) => krRow(k, o))),
                )
            : '',
        );
    };

    return h.section
      .attr('aria-label', 'Team goals')
      .class(css(blockChrome.card, web.card))
      .children(
        h.div.class(css(web.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .class(css(web.titleRow))
                .children(
                  'Clinic growth goals',
                  h.span
                    .class(css(web.overallPct, blockChromeWeb.tabular))
                    .children(rollingNumber(h, { key: 'overall-pct', text: `${overall}%` })),
                ),
              h.p.class(css(blockChrome.subtitle)).children(quarter.sub),
            ),
          h.div
            .attrs({ role: 'group', 'aria-label': 'Quarter' })
            .class(css(web.quarterGroup))
            .children(
              button(h, {
                variant: 'ghost',
                size: 'icon-sm',
                disabled: model.quarter === 0,
                onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.Stepped({ delta: -1 }),
              })
                .attr('aria-label', 'Previous quarter')
                .children(icon(h, { icon: ChevronLeft, size: 16 })),
              h.span
                .class(css(web.quarterLabel, blockChromeWeb.tabular))
                .attr('aria-live', 'polite')
                .children(quarter.label),
              button(h, {
                variant: 'ghost',
                size: 'icon-sm',
                disabled: model.quarter === BlockGoalTrackerData.GOAL_QUARTERS.length - 1,
                onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.Stepped({ delta: 1 }),
              })
                .attr('aria-label', 'Next quarter')
                .children(icon(h, { icon: ChevronRight, size: 16 })),
            ),
        ),
        quarter.note === null ? '' : h.p.class(css(web.quarterNote)).children(quarter.note),
        h.ul
          .key(`objectives-${quarter.id}`)
          .attr('aria-label', `Objectives for ${quarter.label}`)
          .class(css(web.listReset))
          .children(quarter.objectives.map((o, i) => objective(o, i, quarter.objectives.length))),
        h.div.class(css(web.footer)).children(
          h.span
            .class(css(web.footerHint))
            .children(
              current ? 'Next check-in Monday, Nov 16' : `${quarter.objectives.length} objectives`,
            ),
          current
            ? button(h, {
                onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.OpenedNextCheckIn(),
              }).children('Check in')
            : '',
        ),
      );
  },
});

export function blockGoalTracker<M>(h: Html.H<M>, options: BlockGoalTrackerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
