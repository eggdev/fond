import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockSmartSchedulerData from '@repo/design-system/ui/block-smart-scheduler-data';
import type { Guest, Parsed, Suggestion } from '@repo/design-system/ui/block-smart-scheduler-data';
import type { BlockSmartSchedulerOptions } from '@repo/design-system/ui/block-smart-scheduler-options';
import * as BlockSmartSchedulerState from '@repo/design-system/ui/block-smart-scheduler-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockSmartSchedulerMount from '@repo/design-system/ui/web/internal/block-smart-scheduler-mount';
import { blockSmartSchedulerWeb as web } from '@repo/design-system/ui/web/internal/block-smart-scheduler.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CircleCheck, Copy, Sparkles, TriangleAlert, Video } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const pct = (min: number) =>
  `${((min - BlockSmartSchedulerData.DAY_START) / (BlockSmartSchedulerData.DAY_END - BlockSmartSchedulerData.DAY_START)) * 100}%`;

const Control = Html.component(BlockSmartSchedulerState.blockSmartSchedulerSpec).make({
  ...BlockSmartSchedulerState.blockSmartSchedulerState,
  view: (h, model) => {
    const { parsed } = model;
    const working = model.phase === 'working';
    const picked = model.suggestions[model.chosen];

    const primaryBtn = css(
      blockChrome.button,
      blockChrome.h9,
      blockChrome.primary,
      blockChromeWeb.interactive,
      blockChromeWeb.buttonReset,
    );
    const ghostBtn = css(
      blockChrome.button,
      blockChrome.h9,
      blockChrome.ghostOnFg,
      blockChromeWeb.interactive,
      blockChromeWeb.buttonReset,
      blockChromeWeb.hoverFill,
    );
    const secondaryBtn = css(
      blockChrome.button,
      blockChrome.h9,
      blockChrome.secondary,
      blockChromeWeb.interactive,
      blockChromeWeb.buttonReset,
    );

    const personChip = (g: Guest, overlap = false) => {
      const tone = BlockSmartSchedulerData.PERSON_COLOR[g.color] ?? BlockColors.hueColors.sky;
      return h.span
        .key(`chip-${g.id}`)
        .attrs({ 'aria-hidden': 'true', title: g.name })
        .class(css(web.chipAvatar, overlap && web.chipAvatarOverlap))
        .style({ borderColor: tone.fill, backgroundColor: BlockColors.withAlpha(tone.fill, 0.2) })
        .children(g.initials);
    };

    const chips =
      parsed === null
        ? []
        : [
            { text: `${parsed.minutes} minutes`, icon: true },
            { text: BlockSmartSchedulerData.peopleLabel(parsed.guests), icon: false },
            { text: parsed.rangeLabel, icon: false },
            { text: parsed.windowLabel, icon: false },
          ];
    const shown = working ? Math.min(chips.length, model.tick) : chips.length;

    const results = () => {
      if (parsed === null || picked === undefined) {
        return h.p
          .class(css(web.emptyText))
          .children(
            parsed === null
              ? 'Say who, how long and roughly when. Press Enter to find times.'
              : 'No times fit. Try a longer window.',
          );
      }
      const inesFirst = BlockSmartSchedulerData.PEOPLE['ines']?.first ?? 'Ines';
      return h.div.class(css(web.body)).children(
        h.figure
          .attr('aria-label', `Who is busy on ${BlockSmartSchedulerData.dayLabel(picked.day)}`)
          .class(css(web.figure))
          .children(
            h.figcaption
              .class(css(web.figcaption))
              .children(BlockSmartSchedulerData.dayLabel(picked.day)),
            h.div.class(css(web.lanesWrap)).children(
              parsed.guests.map((g) => {
                const tone =
                  BlockSmartSchedulerData.PERSON_COLOR[g.color] ?? BlockColors.hueColors.sky;
                return h.div
                  .key(`row-${g.id}`)
                  .class(css(web.laneRow))
                  .children(
                    h.span
                      .class(css(web.lanePerson))
                      .children(
                        personChip(g),
                        h.span
                          .class(css(blockChromeWeb.truncate))
                          .children(g.name === 'You' ? inesFirst : g.name),
                      ),
                    h.div.class(css(web.laneTrack)).children(
                      h.span.attr('aria-hidden', 'true').class(css(web.laneBg)),
                      g.linked
                        ? BlockSmartSchedulerData.busyOn(g.id, picked.day).map((b, i) =>
                            h.span
                              .key(`busy-${g.id}-${i}`)
                              .attr('title', b.title)
                              .class(css(web.busyBar))
                              .style({
                                left: pct(b.from),
                                width: `${((b.to - b.from) / (BlockSmartSchedulerData.DAY_END - BlockSmartSchedulerData.DAY_START)) * 100}%`,
                                backgroundColor: tone.fill,
                              })
                              .children(
                                h.span
                                  .class(css(blockChromeWeb.srOnly))
                                  .children(`Busy: ${b.title}`),
                              ),
                          )
                        : h.span
                            .class(css(blockChromeWeb.srOnly))
                            .children('Calendar not linked, assumed free'),
                    ),
                  );
              }),
              h.div
                .attr('aria-hidden', 'true')
                .class(css(web.windowOverlay))
                .children(
                  h.span.class(css(web.windowBox)).style({
                    left: pct(picked.start),
                    width: `${(parsed.minutes / (BlockSmartSchedulerData.DAY_END - BlockSmartSchedulerData.DAY_START)) * 100}%`,
                  }),
                ),
            ),
            h.div
              .attr('aria-hidden', 'true')
              .class(css(web.axis))
              .children(
                [8, 10, 12, 14, 16, 18].map((hr) =>
                  h.span
                    .key(`axis-${hr}`)
                    .class(css(web.axisTick, blockChromeWeb.tabular))
                    .style({ left: pct(hr * 60) })
                    .children(`${hr % 12 === 0 ? 12 : hr % 12} ${hr < 12 ? 'am' : 'pm'}`),
                ),
              ),
          ),
        h.div
          .attrs({ role: 'radiogroup', 'aria-label': 'Suggested times' })
          .class(css(web.slotList))
          .children(
            model.suggestions.map((s, i) => {
              const on = i === model.chosen;
              return h.div
                .key(`slot-${i}`)
                .attrs({
                  role: 'radio',
                  'data-focus': `slot-${i}`,
                  'aria-checked': on ? 'true' : 'false',
                  tabindex: on ? '0' : '-1',
                })
                .class(css(web.slot, on && web.slotOn))
                .on(
                  'click',
                  BlockSmartSchedulerState.BlockSmartSchedulerMessage.Picked({ index: i }),
                )
                .on(
                  'keydown',
                  ({ key }: { readonly key: string }) => {
                    if (key === 'ArrowDown' || key === 'ArrowRight') {
                      return BlockSmartSchedulerState.BlockSmartSchedulerMessage.Stepped({
                        delta: 1,
                      });
                    }
                    if (key === 'ArrowUp' || key === 'ArrowLeft') {
                      return BlockSmartSchedulerState.BlockSmartSchedulerMessage.Stepped({
                        delta: -1,
                      });
                    }
                    return key === ' ' || key === 'Enter'
                      ? BlockSmartSchedulerState.BlockSmartSchedulerMessage.Picked({ index: i })
                      : undefined;
                  },
                  { preventDefault: true },
                )
                .children(
                  h.span
                    .class(css(web.slotTitle))
                    .children(
                      BlockSmartSchedulerData.slotLabel(s, parsed.minutes),
                      s.kind === 'best' && h.span.class(css(web.bestPill)).children('Best'),
                    ),
                  h.span
                    .class(css(web.slotReason))
                    .children(BlockSmartSchedulerData.reasonOf(s, parsed.noun)),
                  ...s.conflicts.map((c) =>
                    h.span
                      .key(`hit-${c}`)
                      .class(css(web.conflict))
                      .children(icon(h, { icon: TriangleAlert, size: 14 }), c),
                  ),
                );
            }),
          ),
        h.div
          .class(css(web.actionsEnd))
          .children(
            h.button
              .attr('type', 'button')
              .class(primaryBtn)
              .on('click', BlockSmartSchedulerState.BlockSmartSchedulerMessage.Drafted())
              .children('Draft invite'),
          ),
      );
    };

    const invite = (s: Suggestion, p: Parsed) => {
      const sent = model.invite === 'sent';
      const link = `meet.fernhill.example/rota-${s.day}${Math.round(s.start / 15)}`;
      const inesName = BlockSmartSchedulerData.PEOPLE['ines']?.name ?? 'Ines Varga';
      return h.div
        .attrs({ role: 'group', 'aria-label': 'Draft invite' })
        .class(css(web.inviteCard))
        .children(
          h.label.class(css(web.titleField)).children(
            'Title',
            input(h, { disabled: sent })
              .attrs({ 'data-focus': 'title', autocomplete: 'off' })
              .class(css(web.titleInput))
              .value(model.title)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockSmartSchedulerState.BlockSmartSchedulerMessage.Edited2({ value }),
              ),
          ),
          h.p.class(css(web.inviteSlot)).children(BlockSmartSchedulerData.slotLabel(s, p.minutes)),
          h.div.class(css(web.guestsRow)).children(
            h.span
              .attrs({
                role: 'img',
                'aria-label': p.guests
                  .map((g) => (g.name === 'You' ? inesName : g.name))
                  .join(', '),
              })
              .class(css(web.avatarStack))
              .children(p.guests.map((g, idx) => personChip(g, idx > 0))),
            `${p.guests.length} guests`,
          ),
          h.div.class(css(web.linkRow)).children(
            icon(h, { icon: Video, size: 16 }),
            h.span.class(css(blockChromeWeb.truncate)).children(link),
            h.button
              .attr('type', 'button')
              .class(ghostBtn)
              .onMount(BlockSmartSchedulerMount.copyText({ seq: model.copySeq, text: link }))
              .on('click', BlockSmartSchedulerState.BlockSmartSchedulerMessage.Copied())
              .children(
                icon(h, { icon: model.copied ? CircleCheck : Copy, size: 16 }),
                model.copied ? 'Copied' : 'Copy link',
              ),
          ),
          h.div.class(css(web.inviteFooter)).children(
            h.p
              .attr('role', 'status')
              .class(css(web.sentStatus))
              .children(
                sent && icon(h, { icon: CircleCheck, size: 16 }),
                sent ? `Invite sent to ${p.guests.length} people` : '',
              ),
            sent
              ? h.button
                  .attr('type', 'button')
                  .class(secondaryBtn)
                  .on('click', BlockSmartSchedulerState.BlockSmartSchedulerMessage.Restarted())
                  .children('Find another time')
              : h.div
                  .class(css(web.inviteButtons))
                  .children(
                    h.button
                      .attr('type', 'button')
                      .class(ghostBtn)
                      .on('click', BlockSmartSchedulerState.BlockSmartSchedulerMessage.WentBack())
                      .children('Back'),
                    h.button
                      .attr('type', 'button')
                      .class(primaryBtn)
                      .on('click', BlockSmartSchedulerState.BlockSmartSchedulerMessage.Sent())
                      .children('Send invite'),
                  ),
          ),
        );
    };

    const bodyContent = () => {
      if (working) {
        return h.p
          .class(css(web.emptyText))
          .children(
            parsed !== null && parsed.days.length === 1
              ? 'Looking across the day...'
              : 'Looking across the week...',
          );
      }
      if (model.invite !== 'none' && picked !== undefined && parsed !== null) {
        return invite(picked, parsed);
      }
      return results();
    };

    return h.section
      .attr('aria-labelledby', 'smart-scheduler-title')
      .class(css(blockChrome.card, web.shell), h.props.className)
      .onMount(
        BlockSmartSchedulerMount.focusMover({ seq: model.focusSeq, target: model.focusTarget }),
      )
      .children(
        h.form
          .class(css(web.form))
          .on('submit', BlockSmartSchedulerState.BlockSmartSchedulerMessage.Submitted(), {
            preventDefault: true,
          })
          .children(
            h.h2
              .attr('id', 'smart-scheduler-title')
              .class(css(blockChrome.title))
              .children('Find a time'),
            h.div.class(css(web.inputRow)).children(
              h.label
                .attr('for', 'smart-scheduler-input')
                .class(css(blockChromeWeb.srOnly))
                .children('Describe the meeting'),
              input(h, {})
                .attrs({
                  id: 'smart-scheduler-input',
                  placeholder: BlockSmartSchedulerData.PLACEHOLDER,
                  autocomplete: 'off',
                })
                .class(css(web.queryInput))
                .value(model.text)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockSmartSchedulerState.BlockSmartSchedulerMessage.Edited({ value }),
                ),
              h.button
                .attr('type', 'submit')
                .disabled(working)
                .class(
                  primaryBtn,
                  css(working && blockChrome.disabled, working && blockChromeWeb.disabled),
                )
                .children(icon(h, { icon: Sparkles, size: 16 }), 'Find times'),
            ),
            h.div
              .attr('aria-live', 'polite')
              .class(css(web.chipRow))
              .children(
                working &&
                  parsed !== null &&
                  h.span
                    .key('checking')
                    .class(css(web.checking))
                    .children(`Checking ${parsed.guests.length} calendars`),
                ...chips.slice(0, shown).map((c, i) =>
                  h.span
                    .key(`chip-${i}`)
                    .class(
                      css(
                        web.chip,
                        working &&
                          i === chips.length - 1 &&
                          model.tick < BlockSmartSchedulerData.WORK_TICKS - 1 &&
                          web.chipDim,
                      ),
                    )
                    .children(c.icon && icon(h, { icon: Sparkles, size: 12 }), c.text),
                ),
              ),
          ),
        h.div.class(css(web.body)).children(bodyContent()),
      );
  },
});

/**
 * Meeting finder: describe a meeting in one sentence, compare three ranked
 * times against everyone's calendar, and send the invite.
 */
export function blockSmartScheduler<M>(h: Html.H<M>, options: BlockSmartSchedulerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
