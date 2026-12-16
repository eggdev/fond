import { Pressable } from '@effect/ui-native/kit';
import * as BlockCallInsightsData from '@repo/design-system/ui/block-call-insights-data';
import type { Chip, Person } from '@repo/design-system/ui/block-call-insights-data';
import * as BlockCallInsightsState from '@repo/design-system/ui/block-call-insights-state';
import type { CallModel } from '@repo/design-system/ui/block-call-insights-state';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  blockCallInsights,
  blockCallInsightsNative,
} from '@repo/design-system/ui/native/styles/block-call-insights';
import { button } from '@repo/design-system/ui/native/styles/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pause, Play } from 'lucide';

type H = ThemedH<typeof BlockCallInsightsState.CallMessage.Type>;

/** The block's styles with the phone's overrides laid over them. */
export const callStyles = (theme: NativePalette) => {
  const own = blockCallInsights(theme);
  const over = blockCallInsightsNative(theme);
  return {
    ...own,
    header: { ...own.header, view: { ...own.header.view, ...over.header.view } },
    headerSide: { ...own.headerSide, view: { ...own.headerSide.view, ...over.headerSide.view } },
    momentsRow: { ...own.momentsRow, view: { ...own.momentsRow.view, ...over.momentsRow.view } },
    columns: { ...own.columns, view: { ...own.columns.view, ...over.columns.view } },
    wave: { ...own.wave, view: { ...own.wave.view, ...over.wave.view } },
  };
};

const tabular = { fontVariant: ['tabular-nums'] } as const;
const wash = (c: Chip) => ({ backgroundColor: nativeColor(c.wash) });
const ink = (c: Chip) => ({ color: nativeColor(c.ink) });
const x = (at: number) => `${(at / BlockCallInsightsData.CALL_SECONDS) * 100}%` as const;

const avatar = (h: H, tile: 'avatar6' | 'avatar7', c: Chip, text: string, overlap: boolean) => {
  const st = callStyles(h.reads.theme);
  return h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style({
      ...st[tile].view,
      ...wash(c),
      ...(overlap && st.overlap.view),
      ...(tile === 'avatar7' && { borderWidth: 2, borderColor: h.reads.theme.surface }),
    })
    .children(h.text.style({ ...st[tile].text, ...ink(c) }).children(text));
};

const people = (h: H, st: ReturnType<typeof callStyles>) =>
  h.view
    .prop('accessible', true)
    .prop(
      'accessibilityLabel',
      `On the call: ${BlockCallInsightsData.PEOPLE.map((p: Person) => `${p.name}, ${p.org}`).join('; ')}`,
    )
    .style(st.people.view)
    .children(
      BlockCallInsightsData.PEOPLE.map((p, i) =>
        avatar(
          h,
          'avatar7',
          BlockCallInsightsData.chip(p.hue),
          BlockCallInsightsData.initialsFor(p.name),
          i > 0,
        ).key(p.name),
      ),
    );

export const header = (h: H, model: CallModel) => {
  const st = callStyles(h.reads.theme);
  const risk = BlockCallInsightsData.riskAt(BlockCallInsightsState.callView(model).risk);
  return h.view.style(st.header.view).children(
    h.view
      .style(st.headerText.view)
      .children(
        h.text
          .prop('accessibilityRole', 'header')
          .style(st.title.text)
          .children('Discovery call with Lakeside Physio'),
        h.text.style(st.subtitle.text).children('Recorded by Callnote, Oct 28, 34 min'),
      ),
    h.view.style(st.headerSide.view).children(
      h.view
        .prop('accessibilityLiveRegion', 'polite')
        .style({ ...st.status.view, ...wash(risk.pill) })
        .children(h.text.style({ ...st.status.text, ...ink(risk.pill) }).children(risk.label)),
      people(h, st),
    ),
  );
};

export const talk = (h: H) => {
  const st = callStyles(h.reads.theme);
  return h.view.children(
    h.text.style(st.caption.text).children('Talk time'),
    h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'image')
      .prop(
        'accessibilityLabel',
        `Talk time: ${BlockCallInsightsData.PEOPLE.map((p) => `${p.name} ${p.share} percent`).join(', ')}`,
      )
      .style(st.talkBar.view)
      .children(
        BlockCallInsightsData.PEOPLE.map((p) =>
          h.view.key(p.name).style({ width: `${p.share}%`, backgroundColor: p.dot }),
        ),
      ),
    h.view.style(st.legend.view).children(
      BlockCallInsightsData.PEOPLE.map((p) =>
        h.view
          .key(p.name)
          .style(st.legendItem.view)
          .children(
            h.view.style({ ...st.dot.view, backgroundColor: p.dot }),
            h.text.style(st.legendItem.text).children(p.name),
            h.text.style({ ...st.legendItem.text, ...st.share.text }).children(`${p.share}%`),
          ),
      ),
    ),
  );
};

export const moments = (h: H) => {
  const st = callStyles(h.reads.theme);
  return h.view.style(st.momentsRow.view).children(
    h.text.style(st.caption.text).children('Flagged moments'),
    h.view
      .prop('accessibilityElementsHidden', true)
      .prop('importantForAccessibility', 'no-hide-descendants')
      .style(st.topics.view)
      .children(
        BlockCallInsightsData.TOPIC_NAMES.map((t) =>
          h.view
            .key(t)
            .style(st.legendItem.view)
            .children(
              h.view.style({
                ...st.dot.view,
                backgroundColor: BlockCallInsightsData.TOPICS[t].dot,
              }),
              h.text.style(st.legendItem.text).children(t),
            ),
        ),
      ),
  );
};

export const timeline = (h: H, model: CallModel) => {
  const st = callStyles(h.reads.theme);
  const { moment } = BlockCallInsightsState.callView(model);
  return h.view.style(st.timeline.view).children(
    h.view
      .prop('accessibilityRole', 'radiogroup')
      .prop('accessibilityLabel', 'Flagged moments')
      .style(st.track.view)
      .children(
        h.view.style({ ...st.progress.view, width: x(moment.at) }),
        BlockCallInsightsData.MOMENTS.map((m, i) => {
          const selected = i === model.moment;
          return Pressable(h, {
            onPress: BlockCallInsightsState.CallMessage.Pick({ index: i }),
            props: { hitSlop: 8 },
          })
            .key(`moment-${i}`)
            .prop('accessible', true)
            .prop('accessibilityRole', 'radio')
            .prop(
              'accessibilityLabel',
              `${m.topic} at ${BlockCallInsightsData.clock(m.at)}, ${BlockCallInsightsData.personAt(m.speaker).name}`,
            )
            .prop('accessibilityState', { checked: selected })
            .style({ ...st.hit.view, left: x(m.at) })
            .children(
              h.view.style({
                ...st.mark.view,
                ...(selected && st.markOn.view),
                backgroundColor: BlockCallInsightsData.TOPICS[m.topic].dot,
              }),
            );
        }),
      ),
    h.view
      .prop('accessibilityElementsHidden', true)
      .style(st.axis.view)
      .children(
        h.text.style({ ...st.axis.text, ...tabular }).children('0:00'),
        h.text
          .style({ ...st.axis.text, ...tabular })
          .children(BlockCallInsightsData.clock(BlockCallInsightsData.CALL_SECONDS)),
      ),
  );
};

const wave = (h: H, model: CallModel, progress: number) => {
  const st = callStyles(h.reads.theme);
  return h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style(st.wave.view)
    .children(
      BlockCallInsightsData.barsFor(model.moment).map((height, i) =>
        h.view.key(`bar-${i}`).style({
          ...st.bar.view,
          height,
          ...(i / BlockCallInsightsData.BARS < progress && {
            backgroundColor: BlockCallInsightsData.WAVE_ON,
          }),
        }),
      ),
    );
};

export const quoteCard = (h: H, model: CallModel) => {
  const { theme } = h.reads;
  const st = callStyles(theme);
  const buttons = button(theme);
  const { moment, length, seconds, progress } = BlockCallInsightsState.callView(model);
  const speaker = BlockCallInsightsData.personAt(moment.speaker);
  const topic = BlockCallInsightsData.TOPICS[moment.topic];
  const { playing } = model;
  return h.view
    .style({ ...st.card.view, backgroundColor: nativeColor(BlockCallInsightsData.CARD_WASH) })
    .children(
      h.view
        .style(st.cardHead.view)
        .children(
          avatar(
            h,
            'avatar6',
            BlockCallInsightsData.chip(speaker.hue),
            BlockCallInsightsData.initialsFor(speaker.name),
            false,
          ),
          h.text.style(st.speaker.text).children(speaker.name),
          h.view
            .style({ ...st.tag.view, ...wash(topic.pill) })
            .children(h.text.style({ ...st.tag.text, ...ink(topic.pill) }).children(moment.topic)),
          h.text
            .style({ ...st.stamp.text, ...tabular })
            .children(BlockCallInsightsData.clock(moment.at)),
        ),
      h.text.style(st.quote.text).children(moment.quote),
      h.view.style(st.player.view).children(
        Pressable(h, {
          onPress: playing
            ? BlockCallInsightsState.CallMessage.Pause()
            : BlockCallInsightsState.CallMessage.Play(),
          props: { hitSlop: 4, pressedStyle: { opacity: 0.82 } },
        })
          .key('play')
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', playing ? 'Pause the quote' : 'Play the quote')
          .style({ ...buttons.base.view, ...buttons.primary.view, ...buttons.icon.view })
          .children(icon(h, { icon: playing ? Pause : Play, size: 16, color: theme.onAccent })),
        wave(h, model, progress),
        h.text
          .style({ ...st.clock.text, ...tabular })
          .children(
            `${BlockCallInsightsData.clock(seconds)} / ${BlockCallInsightsData.clock(length)}`,
          ),
        copyButton(h, {
          key: 'copy-quote',
          value: `“${moment.quote}” ${speaker.name}, ${BlockCallInsightsData.clock(moment.at)}`,
          label: 'Copy quote',
          variant: 'plain',
        }),
      ),
    );
};
