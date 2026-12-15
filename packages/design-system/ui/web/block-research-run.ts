import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockResearchRunData from '@repo/design-system/ui/block-research-run-data';
import type { ResearchStep } from '@repo/design-system/ui/block-research-run-data';
import type { BlockResearchRunOptions } from '@repo/design-system/ui/block-research-run-options';
import * as BlockResearchRunState from '@repo/design-system/ui/block-research-run-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockResearchRunWeb as web } from '@repo/design-system/ui/web/internal/block-research-run.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowUp, Check, ChevronDown, ChevronUp, RotateCcw, Square } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function sourceTile<M>(h: Html.H<M>, n: number, active: boolean) {
  const s = BlockResearchRunData.SOURCES[n - 1] ?? BlockResearchRunData.SOURCES[0];
  const color = s === undefined ? '#51a2ff' : AgentKit.toneColors[s.tone].solid;
  return h.span
    .class(css(web.sourceTile, blockChromeWeb.tabular, active && web.sourceTileActive))
    .style({ backgroundColor: color })
    .children(String(n));
}

function stepIconChild<M>(h: Html.H<M>, isDone: boolean, isActive: boolean) {
  if (isDone) {
    return icon(h, { icon: Check, size: 12 });
  }
  return isActive ? h.span.class(css(web.stepDot)) : null;
}

function stepRowView<M>(
  h: Html.H<M>,
  s: ResearchStep,
  i: number,
  finished: number,
  done: boolean,
  running: boolean,
) {
  const isDone = i < finished || done;
  const isActive = running && i === finished;
  let srState = ', waiting';
  if (isDone) {
    srState = ', finished';
  } else if (isActive) {
    srState = ', running';
  }
  return h.li
    .key(`step-${i}`)
    .class(css(web.stepRow))
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(css(web.stepIcon, isDone && web.stepIconDone))
        .children(stepIconChild(h, isDone, isActive)),
      h.span
        .class(
          css(web.stepLabel, blockChromeWeb.truncate, (isDone || isActive) && web.stepLabelActive),
        )
        .children(s.label, h.span.class(css(blockChromeWeb.srOnly)).children(srState)),
      h.span
        .class(css(web.stepMetric, blockChromeWeb.tabular, isDone && web.stepMetricDone))
        .children(s.metric),
    );
}

function statusIconView<M>(h: Html.H<M>, done: boolean, running: boolean) {
  return done
    ? icon(h, { icon: Check, size: 14 })
    : h.span.attr('aria-hidden', 'true').class(css(web.statusDot, running && web.statusDotRunning));
}

function sourceRowView<M>(
  h: Html.H<M>,
  n: number,
  pinned: number,
  active: number,
  onPeek: (n: number) => M,
  onUnpeek: () => M,
  onPin: (n: number) => M,
) {
  const s = BlockResearchRunData.SOURCES[n - 1] ?? BlockResearchRunData.SOURCES[0];
  if (s === undefined) {
    return null;
  }
  return h.li.key(`source-${n}`).children(
    h.button
      .attr('type', 'button')
      .attr('aria-label', `Source ${n}: ${s.title}, ${s.kind}`)
      .attr('aria-pressed', pinned === n ? 'true' : 'false')
      .class(css(web.sourceRowBtn, active === n && web.sourceRowActive))
      .on('pointerenter', onPeek(n))
      .on('pointerleave', onUnpeek())
      .on('focus', onPeek(n))
      .on('blur', onUnpeek())
      .on('click', onPin(n))
      .children(
        sourceTile(h, n, active === n),
        h.span
          .class(css(web.sourceRowCopy))
          .children(
            h.span.class(css(web.sourceRowTitle, blockChromeWeb.truncate)).children(s.title),
            h.span.class(css(web.sourceRowKind)).children(s.kind),
          ),
      ),
  );
}

function stepsPanelView<M>(
  h: Html.H<M>,
  steps: ReadonlyArray<ResearchStep>,
  read: ReadonlyArray<number>,
  finished: number,
  done: boolean,
  running: boolean,
  active: number,
) {
  return h.div
    .key('steps')
    .attr('id', 'research-steps')
    .class(css(web.stepsBox))
    .children(
      h.ol
        .attr('aria-label', 'Searches')
        .class(css(web.stepsList))
        .children(steps.map((s, i) => stepRowView(h, s, i, finished, done, running))),
      h.div.class(css(web.sourcesPanel)).children(
        h.p
          .class(css(web.sourcesCountRow))
          .children(
            h.span
              .class(css(web.sourcesCountNum, blockChromeWeb.tabular))
              .children(String(read.length)),
            h.span
              .class(css(web.sourcesCountLabel))
              .children(read.length === 1 ? 'source read' : 'sources read'),
          ),
        h.ul
          .attr('aria-label', 'Sources read')
          .class(css(web.sourcesTiles))
          .children(
            read.map((n) =>
              h.li
                .key(`read-${n}`)
                .children(
                  sourceTile(h, n, active === n).attr(
                    'title',
                    BlockResearchRunData.SOURCES[n - 1]?.title ?? '',
                  ),
                ),
            ),
          ),
      ),
    );
}

const Control = Html.component(BlockResearchRunState.blockResearchRunSpec).make({
  ...BlockResearchRunState.blockResearchRunState,
  view: (h, model) => {
    const {
      run,
      running,
      done,
      stopped,
      finished,
      read,
      pieces,
      writing,
      active,
      hasDraft,
      statusText,
    } = BlockResearchRunState.blockResearchRunView(model);

    const stepsPanel = stepsPanelView(h, run.steps, read, finished, done, running, active);

    const chip = (n: number) =>
      h.button
        .key(`cite-${n}`)
        .attr('type', 'button')
        .attr('aria-label', `Source ${n}: ${BlockResearchRunData.SOURCES[n - 1]?.title ?? ''}`)
        .attr('aria-pressed', model.pinned === n ? 'true' : 'false')
        .class(css(web.citeChip, blockChromeWeb.tabular, active === n && web.citeChipActive))
        .on('pointerenter', BlockResearchRunState.BlockResearchRunMessage.Peek({ n }))
        .on('pointerleave', BlockResearchRunState.BlockResearchRunMessage.Unpeek())
        .on('focus', BlockResearchRunState.BlockResearchRunMessage.Peek({ n }))
        .on('blur', BlockResearchRunState.BlockResearchRunMessage.Unpeek())
        .on('click', BlockResearchRunState.BlockResearchRunMessage.Pinned({ n }))
        .children(String(n));

    const answerNodes: (
      | View.Content<typeof BlockResearchRunState.BlockResearchRunMessage.Type>
      | string
    )[] = [];
    for (const [i, p] of pieces.entries()) {
      if ('t' in p) {
        answerNodes.push(p.t);
      } else {
        answerNodes.push(
          h.span.key(`cites-${i}`).class(css(blockChromeWeb.nowrap)).children(p.c.map(chip)),
          ' ',
        );
      }
    }
    if (writing) {
      answerNodes.push(h.span.key('caret').attr('aria-hidden', 'true').class(css(web.caret)));
    }

    const sourceRow = (n: number) =>
      sourceRowView(
        h,
        n,
        model.pinned,
        active,
        (num) => BlockResearchRunState.BlockResearchRunMessage.Peek({ n: num }),
        () => BlockResearchRunState.BlockResearchRunMessage.Unpeek(),
        (num) => BlockResearchRunState.BlockResearchRunMessage.Pinned({ n: num }),
      );

    const sendBtn = button(h, {
      variant: running ? 'outline' : 'primary',
      size: 'icon',
      disabled: !running && !hasDraft,
      onPress: running
        ? BlockResearchRunState.BlockResearchRunMessage.Stopped()
        : BlockResearchRunState.BlockResearchRunMessage.Submitted(),
    })
      .key('send')
      .attr('type', 'button')
      .attr('aria-label', running ? 'Stop the research' : 'Send the question')
      .children(icon(h, { icon: running ? Square : ArrowUp, size: running ? 12 : 16 }));

    return h.section
      .class(css(blockChrome.card, web.card), h.props.className)
      .attr('aria-label', 'Research run')
      .on(
        'keydown',
        ({ key }: { readonly key: string }) =>
          key === 'Escape' && running
            ? BlockResearchRunState.BlockResearchRunMessage.Stopped()
            : undefined,
        { preventDefault: false },
      )
      .children(
        h.h2.class(css(web.question)).children(run.question),
        h.div.class(css(web.statusRow)).children(
          h.p
            .attr('role', 'status')
            .class(css(web.statusTextWrap))
            .children(
              statusIconView(h, done, running),
              h.span.class(css(blockChromeWeb.truncate)).children(statusText),
            ),
          h.div.class(css(web.statusControls)).children(
            button(h, {
              variant: 'ghost',
              size: 'sm',
              onPress: BlockResearchRunState.BlockResearchRunMessage.ToggledSteps(),
            })
              .key('steps-toggle')
              .attr('type', 'button')
              .attr('aria-expanded', model.stepsOpen ? 'true' : 'false')
              .attr('aria-controls', 'research-steps')
              .children(
                model.stepsOpen ? 'Hide steps' : 'Show steps',
                icon(h, { icon: model.stepsOpen ? ChevronUp : ChevronDown, size: 14 }),
              ),
            running &&
              button(h, {
                variant: 'outline',
                size: 'sm',
                onPress: BlockResearchRunState.BlockResearchRunMessage.Stopped(),
              })
                .key('stop')
                .attr('type', 'button')
                .attr('aria-label', 'Stop')
                .children(icon(h, { icon: Square, size: 12 }), 'Stop'),
          ),
        ),
        model.stepsOpen && stepsPanel,
        h.div.class(css(web.answerSection)).children(
          pieces.length > 0 && h.p.key('answer').class(css(web.answerText)).children(answerNodes),
          stopped &&
            h.div
              .key('again')
              .class(css(web.actionsRow))
              .children(
                button(h, {
                  variant: 'outline',
                  size: 'sm',
                  onPress: BlockResearchRunState.BlockResearchRunMessage.Restarted(),
                })
                  .attr('type', 'button')
                  .children(icon(h, { icon: RotateCcw, size: 14 }), 'Start again'),
              ),
          done &&
            h.div
              .key('actions')
              .class(css(web.actionsRow))
              .children(
                copyButton(h, {
                  key: 'copy-answer',
                  value: BlockResearchRunData.plainAnswer(run),
                  label: 'Copy the answer',
                }),
                button(h, {
                  variant: 'outline',
                  size: 'sm',
                  onPress: BlockResearchRunState.BlockResearchRunMessage.Restarted(),
                })
                  .attr('type', 'button')
                  .children(icon(h, { icon: RotateCcw, size: 14 }), 'Research again'),
              ),
          done &&
            h.div
              .key('sources')
              .class(css(web.sourcesSection))
              .children(
                h.p.class(css(web.sourcesHeading)).children('Sources'),
                h.ul
                  .class(css(web.sourcesGrid))
                  .children(BlockResearchRunData.citedSources(run).map(sourceRow)),
              ),
          done &&
            h.div
              .key('chips')
              .class(css(web.chipsRow))
              .children(
                BlockResearchRunData.FOLLOW_UPS.map((f, i) => ({ f, i }))
                  .filter(({ i }) => i !== model.which)
                  .map(({ f, i }) =>
                    button(h, {
                      variant: 'secondary',
                      size: 'sm',
                      onPress: BlockResearchRunState.BlockResearchRunMessage.Asked({ index: i }),
                    })
                      .key(`chip-${i}`)
                      .attr('type', 'button')
                      .children(f.question),
                  ),
              ),
        ),
        h.div.class(css(web.boxRow)).children(
          input(h, { className: css(web.boxInput) })
            .attr('aria-label', 'Ask a follow-up')
            .attr('aria-describedby', 'research-hint')
            .attr('placeholder', 'Ask a follow-up')
            .attr('autocomplete', 'off')
            .value(model.draft)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockResearchRunState.BlockResearchRunMessage.Typed({ value }),
            )
            .on(
              'keydown',
              ({ key }: { readonly key: string }) => {
                if (key === 'Enter') {
                  return BlockResearchRunState.BlockResearchRunMessage.Submitted();
                }
                return key === 'Escape' && running
                  ? BlockResearchRunState.BlockResearchRunMessage.Stopped()
                  : undefined;
              },
              { preventDefault: false },
            ),
          sendBtn,
          h.span
            .attr('id', 'research-hint')
            .class(css(blockChromeWeb.srOnly))
            .children('Enter sends. Escape stops the research.'),
        ),
      );
  },
});

export function blockResearchRun<M>(h: Html.H<M>, options: BlockResearchRunOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
