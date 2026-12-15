import type {
  OnboardingLabelMode,
  OnboardingProgressStyle,
  OnboardingStepperStep,
} from '@repo/design-system/ui/ix-onboarding-options';
import { onboardingMarkers as base } from '@repo/design-system/ui/styles/onboarding-markers.stylex';
import { onboardingShapes as s } from '@repo/design-system/ui/web/internal/onboarding-shapes.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type MarkerStyle = (typeof s)[keyof typeof s] | (typeof base)[keyof typeof base];
export type StepState = 'completed' | 'current' | 'upcoming';
export type ShapeProps = {
  readonly steps: ReadonlyArray<OnboardingStepperStep>;
  readonly index: number;
  readonly labelMode: OnboardingLabelMode;
};

const cx = (...styles: (MarkerStyle | false | null | undefined)[]) =>
  stylex.props(...styles).className;

function stepStateAt(stepIndex: number, current: number): StepState {
  if (stepIndex < current) {
    return 'completed';
  }
  return stepIndex === current ? 'current' : 'upcoming';
}

const tone = (state: StepState) => {
  if (state === 'current') {
    return s.toneCurrent;
  }
  return state === 'completed' ? s.toneDone : s.toneUpcoming;
};

const scale = (value: number) => ({ transform: `scaleX(${value})` });
const slot = (style: OnboardingProgressStyle, position: number) => `${style}-${position}`;
const pad = (value: number) => String(value).padStart(2, '0');
const progressOf = (index: number, count: number) => (count > 1 ? index / (count - 1) : 1);
const pathHeights = [62, 24, 58, 18, 52];

/** Labels under a horizontal shape: none, the current one, or one per step. */
export function renderOnboardingLabels<M>(h: Html.H<M>, props: ShapeProps) {
  const { steps, index, labelMode } = props;
  if (labelMode === 'none') {
    return null;
  }
  if (labelMode === 'current') {
    return h.p.class(cx(s.labelCurrentLine)).children(steps[index]?.label ?? null);
  }
  return h.ol.class(cx(s.labels)).children(
    steps.map((step, i) => {
      const state = stepStateAt(i, index);
      return h.li
        .key(step.id)
        .attrs({ 'data-step-state': state })
        .class(cx(s.labelItem, tone(state)))
        .children(h.span.class(cx(s.labelText)).children(step.label));
    }),
  );
}

function dots<M>(h: Html.H<M>, props: ShapeProps) {
  const { steps, index } = props;
  return [
    h.div
      .key(slot('dots', 0))
      .class(cx(base.dots))
      .attrs({ 'data-progress-style': 'dots' })
      .children(
        steps.map((step, i) => {
          const state = stepStateAt(i, index);
          const shape = { current: s.dotCurrent, completed: s.dotReached, upcoming: s.dotUpcoming };
          return h.span
            .key(step.id)
            .attrs({ 'data-progress-step': String(i), 'data-step-state': state })
            .class(cx(base.dot, shape[state]));
        }),
      ),
    renderOnboardingLabels(h, props)?.key(slot('dots', 1)) ?? null,
  ];
}

function segments<M>(h: Html.H<M>, props: ShapeProps) {
  const { steps, index } = props;
  return [
    h.div
      .key(slot('segments', 0))
      .class(cx(base.segments))
      .attrs({ 'data-progress-style': 'segments' })
      .children(
        steps.map((step, i) => {
          const state = stepStateAt(i, index);
          return h.span
            .key(step.id)
            .attrs({ 'data-step-state': state })
            .class(cx(base.segment, state === 'current' && s.segmentCurrent))
            .children(
              h.span
                .class(cx(base.segmentFill, s.segmentFill, state === 'completed' && s.segmentDone))
                .style(scale(state === 'upcoming' ? 0 : 1)),
            );
        }),
      ),
    renderOnboardingLabels(h, props)?.key(slot('segments', 1)) ?? null,
  ];
}

function numbers<M>(h: Html.H<M>, props: ShapeProps) {
  const { steps, index } = props;
  return [
    h.div
      .key(slot('numbers', 0))
      .class(cx(s.numbers))
      .attrs({ 'data-progress-style': 'numbers' })
      .children(
        steps.map((step, i) => {
          const state = stepStateAt(i, index);
          return h.span
            .key(step.id)
            .class(cx(s.numberCell))
            .children(
              h.span
                .attrs({ 'data-step-state': state })
                .class(
                  cx(
                    s.number,
                    state !== 'upcoming' && s.reached,
                    state === 'current' && s.current,
                    state === 'current' && s.numberCurrent,
                  ),
                )
                .children(String(i + 1)),
            );
        }),
      ),
    renderOnboardingLabels(h, props)?.key(slot('numbers', 1)) ?? null,
  ];
}

function rail<M>(h: Html.H<M>, props: ShapeProps) {
  const { steps, index } = props;
  return [
    h.div
      .key(slot('rail', 0))
      .class(cx(s.rail))
      .attrs({ 'data-progress-style': 'rail' })
      .children(
        h.span
          .class(cx(s.railTrackBox))
          .children(
            h.span
              .class(cx(s.railTrack))
              .children(h.span.class(cx(s.railFill)).style(scale(progressOf(index, steps.length)))),
          ),
        steps.map((step, i) => {
          const state = stepStateAt(i, index);
          const shape = {
            current: s.railNodeCurrent,
            completed: s.railNodeReached,
            upcoming: null,
          };
          return h.span
            .key(step.id)
            .attrs({ 'data-step-state': state })
            .class(cx(s.railNode, shape[state]));
        }),
      ),
    renderOnboardingLabels(h, props)?.key(slot('rail', 1)) ?? null,
  ];
}

function fraction<M>(h: Html.H<M>, props: ShapeProps) {
  const { steps, index } = props;
  return [
    h.div
      .key(slot('fraction', 0))
      .class(cx(s.fraction))
      .attrs({ 'data-progress-style': 'fraction' })
      .children(
        h.div
          .class(cx(s.fractionNumbers))
          .children(
            h.span.class(cx(s.fractionCurrent)).children(pad(index + 1)),
            h.span.class(cx(s.fractionTotal)).children(`of ${pad(steps.length)}`),
          ),
        h.div
          .class(cx(s.progressTrack))
          .children(h.span.class(cx(s.progressFill)).style(scale((index + 1) / steps.length))),
        renderOnboardingLabels(h, props),
      ),
  ];
}

function circle<M>(h: Html.H<M>, props: ShapeProps) {
  const { steps, index, labelMode } = props;
  const length = 2 * Math.PI * 23;
  const track = { cx: '28', cy: '28', r: '23', fill: 'none', stroke: 'currentColor' };
  return [
    h.div
      .key(slot('circle', 0))
      .class(cx(s.row))
      .attrs({ 'data-progress-style': 'circle' })
      .children(
        h.div.class(cx(s.circleWrap)).children(
          h.svg
            .attrs({ viewBox: '0 0 56 56' })
            .class(cx(s.circleSvg))
            .children(
              h.circle.attrs({ ...track, 'stroke-opacity': '0.12', 'stroke-width': '5' }),
              h.circle.attrs({
                ...track,
                'stroke-width': '5',
                'stroke-linecap': 'round',
                'stroke-dasharray': String(length),
                'stroke-dashoffset': String(length * (1 - (index + 1) / steps.length)),
              }),
            ),
          h.span.class(cx(s.circleText)).children(`${index + 1}/${steps.length}`),
        ),
        labelMode !== 'none' &&
          h.span.class(cx(s.circleLabel)).children(steps[index]?.label ?? null),
      ),
  ];
}

function underline<M>(h: Html.H<M>, props: ShapeProps) {
  const { steps, index, labelMode } = props;
  return [
    h.div
      .key(slot('underline', 0))
      .class(cx(s.underline))
      .attrs({ 'data-progress-style': 'underline' })
      .children(
        steps.map((step, i) => {
          const current = i === index;
          const state = stepStateAt(i, index);
          const text = labelMode === 'all' || (labelMode === 'current' && current);
          return h.span
            .key(step.id)
            .attrs({ 'data-step-state': state })
            .class(cx(s.underlineItem, tone(state)))
            .children(
              text ? step.label : String(i + 1),
              current && h.span.key('underline').class(cx(s.underlineActive)),
            );
        }),
      ),
  ];
}

function path<M>(h: Html.H<M>, props: ShapeProps) {
  const { steps, index } = props;
  const points = steps.map((_, i) => ({
    x: steps.length > 1 ? 6 + (i * 88) / (steps.length - 1) : 50,
    y: pathHeights[i] ?? 50,
  }));
  const list = points.map(({ x, y }) => `${x},${y}`).join(' ');
  const edge = points[index]?.x ?? 0;
  const svg = { viewBox: '0 0 100 80', preserveAspectRatio: 'none' };
  const line = {
    points: list,
    fill: 'none',
    stroke: 'currentColor',
    'vector-effect': 'non-scaling-stroke',
  };
  return [
    h.div
      .key(slot('path', 0))
      .attrs({ 'data-progress-style': 'path' })
      .children(
        h.div.class(cx(s.path)).children(
          h.svg
            .attrs(svg)
            .class(cx(s.pathSvg, s.pathBase))
            .children(h.polyline.attrs({ ...line, 'stroke-width': '2' })),
          h.svg
            .attrs({ ...svg, 'data-level-path-progress': '', 'data-progress-edge': String(edge) })
            .class(cx(s.pathSvg, s.pathCurrent))
            .style({ clipPath: `inset(0 ${100 - edge}% 0 0)` })
            .children(
              h.polyline.attrs({
                ...line,
                'stroke-width': '3',
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
              }),
            ),
          h.ol.class(cx(s.pathList)).children(
            steps.map((step, i) => {
              const state = stepStateAt(i, index);
              const point = points[i] ?? { x: 50, y: 50 };
              return h.li
                .key(step.id)
                .attrs({ 'data-step-state': state })
                .class(cx(s.pathItem))
                .style({ left: `${point.x}%`, top: `${(point.y / 80) * 100}%` })
                .children(
                  h.span
                    .class(
                      cx(
                        s.pathNode,
                        state !== 'upcoming' && s.reached,
                        state === 'current' && s.current,
                        state === 'current' && s.pathNodeCurrent,
                      ),
                    )
                    .children(String(i + 1)),
                );
            }),
          ),
        ),
        renderOnboardingLabels(h, props),
      ),
  ];
}

function vertical<M>(h: Html.H<M>, props: ShapeProps) {
  const { steps, index } = props;
  return [
    h.div
      .key(slot('vertical', 0))
      .class(cx(s.vertical))
      .attrs({ 'data-progress-style': 'vertical' })
      .children(
        h.span.class(cx(s.verticalLine)),
        h.span.class(cx(s.verticalProgress)).style({
          transform: `translateX(-50%) scaleY(${progressOf(index, steps.length)})`,
        }),
        h.ol.class(cx(s.verticalList)).children(
          steps.map((step, i) => {
            const state = stepStateAt(i, index);
            const dot = {
              completed: s.verticalDone,
              current: s.verticalActive,
              upcoming: s.verticalUpcoming,
            };
            return h.li
              .key(step.id)
              .attrs({ 'data-step-state': state })
              .class(cx(s.verticalItem))
              .children(
                h.span.class(cx(s.verticalDot, dot[state])),
                h.span.class(cx(tone(state))).children(step.label),
              );
          }),
        ),
      ),
  ];
}

const shapes = { dots, segments, numbers, rail, fraction, circle, underline, path, vertical };

/** The shape of one progress style and its labels, without the step caption. */
export function renderOnboardingShape<M>(
  h: Html.H<M>,
  style: OnboardingProgressStyle,
  props: ShapeProps,
) {
  return shapes[style](h, props);
}
