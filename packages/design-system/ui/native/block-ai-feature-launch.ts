import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiFeatureLaunchData from '@repo/design-system/ui/block-ai-feature-launch-data';
import type { BlockAiFeatureLaunchOptions } from '@repo/design-system/ui/block-ai-feature-launch-options';
import * as BlockAiFeatureLaunchState from '@repo/design-system/ui/block-ai-feature-launch-state';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import { icon } from '@repo/design-system/ui/native/icon';
import * as InternalAgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockAiFeatureLaunch as blockAiFeatureLaunchStyles } from '@repo/design-system/ui/native/styles/block-ai-feature-launch';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Sparkles } from 'lucide';

type H = ThemedH<typeof BlockAiFeatureLaunchState.LaunchMessage.Type>;
type View = ReturnType<typeof BlockAiFeatureLaunchState.launchView>;

const cell = (h: H, kind: string, r: number, c: number, v: View) => {
  const s = blockAiFeatureLaunchStyles(h.reads.theme);
  const free = kind === 'f';
  const node = h.view.key(`cell-${r}-${c}`);
  if (!free) {
    return node.style({
      ...s.cell.view,
      backgroundColor: nativeColor(
        kind === 'b' ? BlockAiFeatureLaunchData.CELL.booked : BlockAiFeatureLaunchData.CELL.empty,
      ),
    });
  }
  return node
    .style({
      ...s.cell.view,
      ...(v.filled
        ? { backgroundColor: nativeColor(BlockAiFeatureLaunchData.CELL.filled) }
        : {
            ...s.cellFree.view,
            backgroundColor: nativeColor(BlockAiFeatureLaunchData.CELL.free),
            borderColor: nativeColor(BlockAiFeatureLaunchData.CELL.freeLine),
          }),
    })
    .children(
      v.filled
        ? icon(h, {
            icon: Check,
            size: 14,
            color: nativeColor(BlockAiFeatureLaunchData.CELL.filledInk),
          })
        : h.text
            .style({
              ...s.cellText.text,
              color: nativeColor(BlockAiFeatureLaunchData.CELL.freeInk),
            })
            .children('Free'),
    );
};

const schedule = (h: H, v: View) => {
  const s = blockAiFeatureLaunchStyles(h.reads.theme);
  return h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style(s.schedule.view)
    .children(
      h.view
        .key('rooms')
        .style(s.row.view)
        .children(
          h.view.key('spacer').style(s.spacer.view),
          BlockAiFeatureLaunchData.ROOMS.map((room) =>
            h.view
              .key(room)
              .style(s.roomLabel.view)
              .children(h.text.style(s.roomLabel.text).children(room)),
          ),
        ),
      BlockAiFeatureLaunchData.TIMES.map((time, r) =>
        h.view
          .key(`time-${time}`)
          .style(s.row.view)
          .children(
            h.view.style(s.rowLabel.view).children(h.text.style(s.rowLabel.text).children(time)),
            (BlockAiFeatureLaunchData.GRID[r] ?? '')
              .split('')
              .map((kind, c) => cell(h, kind, r, c, v)),
          ),
      ),
    );
};

const waitlist = (h: H, v: View) => {
  const s = blockAiFeatureLaunchStyles(h.reads.theme);
  return h.view
    .key('waitlist')
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style({ ...s.waitlist.view, opacity: v.asking ? 1 : 0 })
    .children(
      BlockAiFeatureLaunchData.WAITLIST.map((w, i) => {
        const yes = v.filled && i === 0;
        const answer = yes ? 'Yes!' : 'Me too';
        const hue = BlockColors.hueColors[w.hue];
        const ink = yes
          ? nativeColor(BlockAiFeatureLaunchData.CELL.filledInk)
          : h.reads.theme.fgMuted;
        return h.view
          .key(`wait-${w.initial}`)
          .style({
            ...s.waiter.view,
            backgroundColor: nativeColor(
              yes ? BlockAiFeatureLaunchData.CELL.filled : BlockAiFeatureLaunchData.CELL.waiter,
            ),
            opacity: v.filled && i > 0 ? 0.6 : 1,
          })
          .children(
            h.view
              .style({
                ...s.waiterAvatar.view,
                backgroundColor: nativeColor(BlockColors.withAlpha(hue.fill, 0.2)),
              })
              .children(
                h.text
                  .style({ ...s.waiterAvatar.text, color: nativeColor(hue.ink) })
                  .children(w.initial),
              ),
            h.text.style({ ...s.waiter.text, color: ink }).children(v.filled ? answer : '...'),
          );
      }),
    );
};

const dots = (h: H, v: View) => {
  const s = blockAiFeatureLaunchStyles(h.reads.theme);
  return h.view.style(s.dots.view).children(
    BlockAiFeatureLaunchData.STAGES.map((stage, i) => ({ stage, i }))
      .filter(({ i }) => v.seen(i))
      .map(({ stage, i }) =>
        Pressable(h, {
          onPress: BlockAiFeatureLaunchState.LaunchMessage.Picked({ index: i }),
          props: { hitSlop: 10 },
        })
          .key(`dot-${i}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Show step ${i + 1} of ${v.steps}: ${stage.title}`)
          .prop('accessibilityState', { selected: i === v.stage })
          .style(s.dotButton.view)
          .children(
            h.view.style({
              ...s.dot.view,
              backgroundColor: AgentKit.toneColors.blue.solid,
              opacity: i === v.stage ? 1 : 0.5,
              width: i === v.stage ? 6 + v.progress * 26 : 6,
            }),
          ),
      ),
  );
};

const Control = Native.component({
  ...BlockAiFeatureLaunchState.launchSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAiFeatureLaunchState.launchState,
  view: (h, model) => {
    const s = blockAiFeatureLaunchStyles(h.reads.theme);
    const v = BlockAiFeatureLaunchState.launchView(model);
    const { theme } = h.reads;
    return h.view
      .prop('accessibilityLabel', 'Feature launch card')
      .style(s.card.view)
      .children(
        h.view.style(s.stage.view).children(schedule(h, v), waitlist(h, v)),
        h.view
          .style(s.tour.view)
          .children(
            dots(h, v),
            h.text.style(s.count.text).children(`${v.stage + 1} of ${v.steps}`),
          ),
        h.view
          .style(s.step.view)
          .children(
            h.view
              .style(s.stepTitle.view)
              .children(
                icon(h, { icon: Sparkles, size: 14, color: theme.accent }),
                h.text
                  .style(s.stepTitle.text)
                  .children(BlockAiFeatureLaunchData.STAGES[v.stage]?.title ?? ''),
              ),
            h.text
              .style(s.stepText.text)
              .children(BlockAiFeatureLaunchData.STAGES[v.stage]?.text ?? ''),
          ),
        h.text
          .prop('accessibilityRole', 'header')
          .style({ ...s.title.view, ...s.title.text })
          .children('Fill cancelled slots without a phone call'),
        h.text
          .style({ ...s.lead.view, ...s.lead.text })
          .children(
            'Gap filler offers every freed slot to your waitlist, then books the first yes.',
          ),
        h.view.style(s.benefits.view).children(
          BlockAiFeatureLaunchData.BENEFITS.map((b) =>
            h.view
              .key(b.text)
              .style(s.benefit.view)
              .children(
                h.view
                  .style({ ...s.benefitTile.view, backgroundColor: nativeColor(b.wash) })
                  .children(icon(h, { icon: b.icon, size: 14, color: nativeColor(b.ink) })),
                h.text.style(s.benefit.text).children(b.text),
              ),
          ),
        ),
        h.view.style(s.switchRow.view).children(
          h.view
            .style(s.switchLabel.view)
            .children(
              h.text.style(s.switchTitle.text).children('Turn on for my workspace'),
              h.text.style(s.switchHint.text).children('Only admins see this switch'),
            ),
          switchControl(h, {
            key: 'launch',
            checked: model.enabled,
            onCheckedChange: (on) => BlockAiFeatureLaunchState.LaunchMessage.Switched({ on }),
            attrs: { 'aria-label': 'Turn on for my workspace' },
          }),
        ),
        h.view.style(s.actions.view).children(
          model.note !== '' &&
            h.text
              .key('note')
              .prop('accessibilityLiveRegion', 'polite')
              .style({ ...s.note.view, ...s.note.text })
              .children(model.note),
          InternalAgentKit.textButton(h, {
            label: 'Learn more',
            variant: 'outline',
            onPress: BlockAiFeatureLaunchState.LaunchMessage.Learned(),
          }).key('learn'),
          InternalAgentKit.textButton(h, {
            label: 'Try it now',
            variant: 'primary',
            onPress: BlockAiFeatureLaunchState.LaunchMessage.Tried(),
          }).key('try'),
        ),
      );
  },
});

/**
 * A launch card for a new assistant feature: a looping tour of a schedule that
 * fills a freed slot, three benefits, a switch to turn the feature on and a
 * button to try it. Nothing is sent anywhere.
 */
export function blockAiFeatureLaunch<M>(h: ThemedH<M>, options: BlockAiFeatureLaunchOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.beatMs === undefined ? {} : { beatMs: options.beatMs }),
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion,
    },
  });
}
