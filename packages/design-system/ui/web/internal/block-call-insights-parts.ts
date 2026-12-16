import * as BlockCallInsightsData from '@repo/design-system/ui/block-call-insights-data';
import type { Chip, Person } from '@repo/design-system/ui/block-call-insights-data';
import * as BlockCallInsightsState from '@repo/design-system/ui/block-call-insights-state';
import type { CallModel } from '@repo/design-system/ui/block-call-insights-state';
import { blockCallInsights as styles } from '@repo/design-system/ui/styles/block-call-insights';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { FocusMover } from '@repo/design-system/ui/web/internal/block-agent-gallery-focus';
import { blockCallInsightsWeb as web } from '@repo/design-system/ui/web/internal/block-call-insights.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import type { Html } from 'effect/ui/html';
import { Pause, Play } from 'lucide';

type H = Html.H<typeof BlockCallInsightsState.CallMessage.Type>;

const wash = (c: Chip) => ({ backgroundColor: c.wash, color: c.ink });
const x = (at: number) => (at / BlockCallInsightsData.CALL_SECONDS) * 100;

/** A round initials badge: decorative, since the person is named in text beside it. */
const avatar = (h: H, c: Chip, text: string) =>
  h.span
    .attr('aria-hidden', 'true')
    .class(AgentKit.css(styles.avatar6))
    .style(wash(c))
    .children(text);

const person = (h: H, p: Person, i: number) =>
  h.li
    .key(p.name)
    .attr('title', `${p.name}, ${p.org}`)
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(AgentKit.css(styles.avatar7, i > 0 && styles.overlap))
        .style({
          ...wash(BlockCallInsightsData.chip(p.hue)),
          boxShadow: '0 0 0 calc(var(--spacing) * 0.5) var(--surface)',
        })
        .children(BlockCallInsightsData.initialsFor(p.name)),
      h.span.class(AgentKit.css(blockChromeWeb.srOnly)).children(`${p.name}, ${p.org}`),
    );

export const header = (h: H, model: CallModel) => {
  const risk = BlockCallInsightsData.riskAt(BlockCallInsightsState.callView(model).risk);
  return h.div.class(AgentKit.css(styles.header)).children(
    h.div
      .class(AgentKit.css(styles.headerText))
      .children(
        h.h2.class(AgentKit.css(styles.title)).children('Discovery call with Lakeside Physio'),
        h.p.class(AgentKit.css(styles.subtitle)).children('Recorded by Callnote, Oct 28, 34 min'),
      ),
    h.div.class(AgentKit.css(styles.headerSide)).children(
      h.span
        .attr('role', 'status')
        .class(AgentKit.css(styles.status, web.status))
        .style(wash(risk.pill))
        .children(risk.label),
      h.ul
        .attr('aria-label', 'On the call')
        .class(AgentKit.css(styles.people, web.list))
        .children(BlockCallInsightsData.PEOPLE.map((p, i) => person(h, p, i))),
    ),
  );
};

export const talk = (h: H) =>
  h.div.children(
    h.p.class(AgentKit.css(styles.caption)).children('Talk time'),
    h.div
      .attr('role', 'img')
      .attr(
        'aria-label',
        `Talk time: ${BlockCallInsightsData.PEOPLE.map((p) => `${p.name} ${p.share} percent`).join(', ')}`,
      )
      .class(AgentKit.css(styles.talkBar))
      .children(
        BlockCallInsightsData.PEOPLE.map((p) =>
          h.div.key(p.name).style({ width: `${p.share}%`, backgroundColor: p.dot }),
        ),
      ),
    h.ul.class(AgentKit.css(styles.legend, web.list)).children(
      BlockCallInsightsData.PEOPLE.map((p) =>
        h.li
          .key(p.name)
          .class(AgentKit.css(styles.legendItem))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(AgentKit.css(styles.dot))
              .style({ backgroundColor: p.dot }),
            p.name,
            h.span.class(AgentKit.css(styles.share)).children(`${p.share}%`),
          ),
      ),
    ),
  );

const key = ({ key: k }: { readonly key: string }, model: CallModel) => {
  if (k === 'ArrowRight' || k === 'ArrowDown') {
    return BlockCallInsightsState.CallMessage.Step({ delta: 1 });
  }
  if (k === 'ArrowLeft' || k === 'ArrowUp') {
    return BlockCallInsightsState.CallMessage.Step({ delta: -1 });
  }
  if (k === 'Home') {
    return BlockCallInsightsState.CallMessage.Pick({ index: 0 });
  }
  if (k === 'End') {
    return BlockCallInsightsState.CallMessage.Pick({
      index: BlockCallInsightsData.MOMENTS.length - 1,
    });
  }
  return k === 'Escape' && BlockCallInsightsState.callView(model).going
    ? BlockCallInsightsState.CallMessage.Stopped()
    : undefined;
};

const dot = (
  h: H,
  model: CallModel,
  m: (typeof BlockCallInsightsData.MOMENTS)[number],
  i: number,
) => {
  const selected = i === model.moment;
  return h.button
    .key(`moment-${i}`)
    .attrs({
      type: 'button',
      role: 'radio',
      'aria-checked': selected ? 'true' : 'false',
      'aria-label': `${m.topic} at ${BlockCallInsightsData.clock(m.at)}, ${BlockCallInsightsData.personAt(m.speaker).name}`,
      tabindex: selected ? '0' : '-1',
      'data-focus': selected ? 'moment' : undefined,
    })
    .class(AgentKit.css(styles.hit, web.hit))
    .style({ left: `${x(m.at)}%` })
    .on('click', BlockCallInsightsState.CallMessage.Pick({ index: i }))
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(AgentKit.css(styles.mark, selected && styles.markOn, web.mark))
        .style({ backgroundColor: BlockCallInsightsData.TOPICS[m.topic].dot }),
    );
};

export const moments = (h: H) =>
  h.div.class(AgentKit.css(styles.momentsRow)).children(
    h.p.class(AgentKit.css(styles.caption)).children('Flagged moments'),
    h.ul
      .attr('aria-hidden', 'true')
      .class(AgentKit.css(styles.topics, web.list))
      .children(
        BlockCallInsightsData.TOPIC_NAMES.map((t) =>
          h.li
            .key(t)
            .class(AgentKit.css(styles.legendItem))
            .children(
              h.span
                .class(AgentKit.css(styles.dot))
                .style({ backgroundColor: BlockCallInsightsData.TOPICS[t].dot }),
              t,
            ),
        ),
      ),
  );

export const timeline = (h: H, model: CallModel) =>
  h.div.class(AgentKit.css(styles.timeline)).children(
    h.div
      .attr('role', 'radiogroup')
      .attr('aria-label', 'Flagged moments')
      .class(AgentKit.css(styles.track))
      .onMount(FocusMover({ seq: model.focusSeq, target: 'moment' }))
      .on('keydown', (e: { readonly key: string }) => key(e, model), { preventDefault: true })
      .children(
        h.div
          .attr('aria-hidden', 'true')
          .class(AgentKit.css(styles.progress, web.progress))
          .style({ width: `${x(BlockCallInsightsState.callView(model).moment.at)}%` }),
        BlockCallInsightsData.MOMENTS.map((m, i) => dot(h, model, m, i)),
      ),
    h.div
      .attr('aria-hidden', 'true')
      .class(AgentKit.css(styles.axis, blockChromeWeb.tabular))
      .children(
        h.span.children('0:00'),
        h.span.children(BlockCallInsightsData.clock(BlockCallInsightsData.CALL_SECONDS)),
      ),
  );

const wave = (h: H, model: CallModel, progress: number) =>
  h.div
    .attr('aria-hidden', 'true')
    .class(AgentKit.css(styles.wave))
    .children(
      BlockCallInsightsData.barsFor(model.moment).map((height, i) =>
        h.span
          .key(`bar-${i}`)
          .class(AgentKit.css(styles.bar, web.bar))
          .style({
            height: `${height}px`,
            ...(i / BlockCallInsightsData.BARS < progress
              ? { backgroundColor: BlockCallInsightsData.WAVE_ON }
              : {}),
          }),
      ),
    );

export const quoteCard = (h: H, model: CallModel) => {
  const { moment, length, seconds, progress } = BlockCallInsightsState.callView(model);
  const speaker = BlockCallInsightsData.personAt(moment.speaker);
  const topic = BlockCallInsightsData.TOPICS[moment.topic];
  return h.div
    .attr('aria-live', 'off')
    .class(AgentKit.css(styles.card))
    .style({ backgroundColor: BlockCallInsightsData.CARD_WASH })
    .children(
      h.div
        .class(AgentKit.css(styles.cardHead))
        .children(
          avatar(
            h,
            BlockCallInsightsData.chip(speaker.hue),
            BlockCallInsightsData.initialsFor(speaker.name),
          ),
          h.span.class(AgentKit.css(styles.speaker)).children(speaker.name),
          h.span.class(AgentKit.css(styles.tag)).style(wash(topic.pill)).children(moment.topic),
          h.span
            .class(AgentKit.css(styles.stamp, blockChromeWeb.tabular))
            .children(BlockCallInsightsData.clock(moment.at)),
        ),
      h.blockquote.class(AgentKit.css(styles.quote)).children(moment.quote),
      h.div.class(AgentKit.css(styles.player)).children(
        AgentKit.agentButton(h, {
          variant: 'primary',
          height: 9,
          square: true,
          extra: [styles.play],
        })
          .key('play')
          .attr('aria-label', model.playing ? 'Pause the quote' : 'Play the quote')
          .on(
            'click',
            model.playing
              ? BlockCallInsightsState.CallMessage.Pause()
              : BlockCallInsightsState.CallMessage.Play(),
          )
          .children(icon(h, { icon: model.playing ? Pause : Play, size: 16 })),
        wave(h, model, progress),
        h.span
          .class(AgentKit.css(styles.clock, web.clock, blockChromeWeb.tabular))
          .children(
            `${BlockCallInsightsData.clock(seconds)} / ${BlockCallInsightsData.clock(length)}`,
          ),
        h.span.class(AgentKit.css(styles.copy)).children(
          copyButton(h, {
            key: 'copy-quote',
            value: `“${moment.quote}” ${speaker.name}, ${BlockCallInsightsData.clock(moment.at)}`,
            label: 'Copy quote',
            variant: 'plain',
          }),
        ),
      ),
    );
};
