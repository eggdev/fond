import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type {
  ArenaAnswer,
  BlockModelArenaOptions,
} from '@repo/design-system/ui/block-model-arena-options';
import * as BlockModelArenaState from '@repo/design-system/ui/block-model-arena-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { statusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockModelArenaWeb as web } from '@repo/design-system/ui/web/internal/block-model-arena.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Play, RotateCcw, Scale, Square } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const fillOf = (slot: number) => `var(--data-${slot}-fill)`;

const Control = Html.component(BlockModelArenaState.blockModelArenaSpec).make({
  ...BlockModelArenaState.blockModelArenaState,
  view: (h, model) => {
    const { props } = h;
    const v = BlockModelArenaState.blockModelArenaView(props, model);
    const { l, live, phase } = v;
    const { round } = props;

    const card = (side: 'a' | 'b') => {
      const answer: ArenaAnswer | undefined = round?.[side];
      const letter = side.toUpperCase();
      const won = props.vote === side;
      const body = () => {
        if (answer === undefined) {
          return h.p.class(css(web.answerBody, web.answerPlaceholder)).children(l.idleBody);
        }
        if (answer.status === 'error') {
          return h.p.class(css(web.answerBody, web.answerFailed)).children(l.failedBody);
        }
        return h.p
          .class(css(web.answerBody))
          .children(
            answer.text,
            answer.status === 'writing' &&
              h.span.key('caret').attr('aria-hidden', 'true').class(css(web.caret)),
          );
      };
      return h.section
        .key(`card-${letter}`)
        .attr('aria-label', BlockAnalytics.fill(l.answer, { side: letter }))
        .attr('aria-busy', answer?.status === 'thinking' ? 'true' : undefined)
        .class(css(web.answerCard, won && web.answerCardWon))
        .children(
          h.header.class(css(web.answerHeader)).children(
            h.span.class(css(web.answerLead)).children(
              h.span.class(css(web.answerLetter)).children(letter),
              answer !== undefined && v.revealed
                ? h.span.class(css(web.modelBadge)).children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(css(web.dot))
                      .style({ backgroundColor: fillOf(v.slotOf(answer.modelId)) }),
                    h.span.class(css(blockChromeWeb.truncate)).children(v.nameOf(answer.modelId)),
                  )
                : h.span.class(css(web.mutedLabel)).children(l.hiddenModel),
            ),
            h.span.class(css(web.mutedLabel)).children(v.statusText(answer)),
          ),
          body(),
        );
    };

    const voteButton = (vote: 'a' | 'b' | 'tie', label: string) => {
      const loading = props.votePending && model.pressed === vote;
      return button(h, {
        variant: 'secondary',
        label,
        disabled: !v.canVote && !loading,
        loading,
        loadingLabel: l.voting,
        onPress: BlockModelArenaState.BlockModelArenaMessage.Voted({ vote }),
      }).key(`vote-${vote}`);
    };

    const leaderboard = () =>
      h.ol
        .attr('aria-label', l.leaderboard)
        .class(css(web.leaderboard))
        .children(
          v.ranked.map((s, i) =>
            h.li
              .key(`rank-${s.modelId}`)
              .attr('aria-label', v.rankLabel(s))
              .class(css(web.rankRow))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.rankNum))
                  .children(String(i + 1)),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.rankLead))
                  .children(
                    h.span
                      .class(css(web.rankName, blockChromeWeb.truncate))
                      .children(v.nameOf(s.modelId)),
                    h.span.class(css(web.barTrack)).children(
                      h.span.class(css(web.barFill)).style({
                        width: `${v.barShare(s.rating)}%`,
                        backgroundColor: fillOf(v.slotOf(s.modelId)),
                      }),
                    ),
                  ),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.rankScore, blockChromeWeb.tabular))
                  .children(
                    rollingNumber(h, { key: `rating-${s.modelId}`, text: v.rating(s.rating) }),
                  ),
              ),
          ),
        );

    const aside = h.aside.class(css(web.aside)).children(
      h.div.class(css(web.asideHead)).children(
        h.h2
          .attr('id', h.id('arena-title'))
          .class(css(web.asideTitle))
          .children(icon(h, { icon: Scale, size: 16, color: 'var(--accent)' }), props.title),
        props.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(props.subtitle),
      ),
      statusBody(h, {
        status: props.status,
        errorMessage: props.errorMessage,
        retry: props.canRetry ? BlockModelArenaState.BlockModelArenaMessage.Retried() : undefined,
        empty: props.empty,
        isEmpty: props.standings.length === 0,
        labels: l,
        rows: 5,
        ready: leaderboard,
      }),
      h.label.class(css(web.hideRow)).children(
        l.hideNames,
        switchControl(h, {
          key: 'arena-hide',
          checked: model.hide,
          onCheckedChange: (hide) =>
            BlockModelArenaState.BlockModelArenaMessage.HideChanged({ hide }),
        }),
      ),
    );

    const main = h.div.class(css(web.main)).children(
      h.form
        .class(css(web.form))
        .on('submit', BlockModelArenaState.BlockModelArenaMessage.Ran(), { preventDefault: true })
        .children(
          field(h, {
            label: l.prompt,
            className: css(web.inputWrap),
            children: input(h)
              .attrs({
                autocomplete: 'off',
                placeholder: l.placeholder,
                readonly: live ? '' : undefined,
              })
              .value(model.prompt)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockModelArenaState.BlockModelArenaMessage.Typed({ value }),
              ),
          }),
          button(h, {
            variant: 'primary',
            icon: live ? Square : Play,
            label: live ? l.stop : l.run,
            disabled: !live && model.prompt.trim() === '',
            onPress: live
              ? BlockModelArenaState.BlockModelArenaMessage.Stopped()
              : BlockModelArenaState.BlockModelArenaMessage.Ran(),
          })
            .key('arena-run')
            .attr('title', live ? l.stopHint : undefined),
        ),
      props.presets.length !== 0 &&
        h.div
          .attrs({ role: 'group', 'aria-label': l.examples })
          .class(css(web.presets))
          .children(
            props.presets.map((p, i) =>
              h.button
                .key(`preset-${i}`)
                .attrs({
                  type: 'button',
                  'aria-pressed': model.prompt === p.prompt ? 'true' : 'false',
                })
                .disabled(live)
                .class(
                  css(
                    web.presetBtn,
                    model.prompt === p.prompt && web.presetBtnOn,
                    blockChromeWeb.interactive,
                    blockChromeWeb.buttonReset,
                    live && blockChrome.disabled,
                  ),
                )
                .on('click', BlockModelArenaState.BlockModelArenaMessage.Preset({ index: i }))
                .children(p.label),
            ),
          ),
      h.div.class(css(web.cardsGrid)).children(card('a'), card('b')),
      h.div.class(css(web.actionsRow)).children(
        button(h, {
          variant: 'ghost',
          icon: RotateCcw,
          label: l.runAgain,
          disabled: round === null || live,
          onPress: BlockModelArenaState.BlockModelArenaMessage.Ran(),
        }).key('arena-again'),
        props.vote === null
          ? h.div
              .attrs({ role: 'group', 'aria-label': l.vote })
              .class(css(web.voteGroup))
              .children(
                voteButton('a', l.aBetter),
                voteButton('tie', l.tie),
                voteButton('b', l.bBetter),
              )
          : button(h, {
              variant: 'secondary',
              label: l.nextRound,
              onPress: BlockModelArenaState.BlockModelArenaMessage.NextRound(),
            }).key('arena-next'),
      ),
      h.p.class(css(web.verdict)).children(v.verdict),
      h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(v.announcement),
    );

    return h.section
      .attr('aria-labelledby', h.id('arena-title'))
      .attr('data-phase', phase)
      .class(css(blockChrome.card, web.root), props.className)
      .on(
        'keydown',
        ({ key }: { readonly key: string }) =>
          key === 'Escape' && live
            ? BlockModelArenaState.BlockModelArenaMessage.Stopped()
            : undefined,
        { preventDefault: false },
      )
      .children(h.div.class(css(web.shell)).children(aside, main));
  },
});

/**
 * Model arena: send one prompt to two hidden models, vote for the better
 * answer, then see who wrote each. The caller runs the round and keeps the
 * leaderboard.
 */
export function blockModelArena<M>(h: Html.H<M>, options: BlockModelArenaOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockModelArenaState.blockModelArenaProps(options),
    onEmit: BlockModelArenaState.blockModelArenaEmit(options),
  });
}
