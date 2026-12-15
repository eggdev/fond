import * as BlockAiSetupWizardData from '@repo/design-system/ui/block-ai-setup-wizard-data';
import type { Source } from '@repo/design-system/ui/block-ai-setup-wizard-data';
import * as BlockAiSetupWizardState from '@repo/design-system/ui/block-ai-setup-wizard-state';
import type { WizardModel, wizardView } from '@repo/design-system/ui/block-ai-setup-wizard-state';
import { blockAiSetupWizardSteps as styles } from '@repo/design-system/ui/styles/block-ai-setup-wizard-steps';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiSetupWizardWeb as web } from '@repo/design-system/ui/web/internal/block-ai-setup-wizard.stylex';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import type { View as Ui } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { ArrowUp, Check, Info, Plug, ShieldCheck, Sparkles } from 'lucide';

type H = Html.H<typeof BlockAiSetupWizardState.WizardMessage.Type>;
type View = ReturnType<typeof wizardView>;
type Keys = { readonly key: string };

const status = (h: H, s: Source, i: number, state: number, pct: number) => {
  if (state === -2) {
    return h.span
      .key('synced')
      .class(AgentKit.css(styles.synced))
      .style({ color: BlockAiSetupWizardData.WIZARD.synced })
      .children(icon(h, { icon: Check, size: 12 }), 'Synced');
  }
  if (state >= 0) {
    return h.span.key('syncing').class(AgentKit.css(styles.syncing)).children(`Syncing ${pct}%`);
  }
  return AgentKit.agentButton(h, { variant: 'outline', height: 8, pad: 3 })
    .key('connect')
    .attr('aria-label', `Connect ${s.name}`)
    .on('click', BlockAiSetupWizardState.WizardMessage.Connect({ index: i }))
    .children(icon(h, { icon: Plug, size: 14 }), 'Connect');
};

const sourceRow = (h: H, s: Source, i: number, model: WizardModel) => {
  const state = model.sync[i] ?? -1;
  const syncing = state >= 0;
  const pct = syncing ? BlockAiSetupWizardData.percentOf(model.syncTick, state) : 0;
  return h.li
    .key(`source-${i}`)
    .class(AgentKit.css(styles.source))
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(AgentKit.css(styles.letter))
        .style({ backgroundColor: s.wash, color: s.ink })
        .children(s.letter),
      h.div.class(AgentKit.css(styles.sourceText)).children(
        h.p.class(AgentKit.css(styles.sourceName)).children(s.name),
        syncing
          ? h.div
              .key('bar')
              .attr('role', 'progressbar')
              .attr('aria-label', `Syncing ${s.name}`)
              .attr('aria-valuemin', '0')
              .attr('aria-valuemax', '100')
              .attr('aria-valuenow', String(pct))
              .class(AgentKit.css(styles.bar))
              .children(
                h.div
                  .class(AgentKit.css(styles.barFill))
                  .style({ width: `${pct}%`, backgroundColor: BlockAiSetupWizardData.WIZARD.blue }),
              )
          : h.p.key('detail').class(AgentKit.css(styles.detail)).children(s.detail),
      ),
      status(h, s, i, state, pct),
    );
};

export const stepOne = (h: H, model: WizardModel) =>
  h.div
    .key('step-1')
    .class(AgentKit.css(styles.one))
    .children(
      h.ul
        .class(AgentKit.css(styles.sources, web.well))
        .children(...BlockAiSetupWizardData.SOURCES.map((s, i) => sourceRow(h, s, i, model))),
      h.p.class(AgentKit.css(styles.note)).children(
        icon(h, {
          icon: Info,
          size: 14,
          color: 'var(--fg-muted)',
          className: AgentKit.css(web.nowrap),
        }),
        'The assistant only reads these sources. It never books, moves or cancels a visit.',
      ),
    );

const modelCards = (h: H, model: WizardModel) =>
  h.div
    .attr('role', 'radiogroup')
    .attr('aria-label', 'Model')
    .class(AgentKit.css(styles.models))
    .on(
      'keydown',
      ({ key }: Keys) => {
        const index = BlockAiSetupWizardState.modelAfterKey(
          key,
          model.model,
          BlockAiSetupWizardData.MODELS.length,
        );
        return index === null ? undefined : BlockAiSetupWizardState.WizardMessage.Picked({ index });
      },
      { preventDefault: true },
    )
    .children(
      ...BlockAiSetupWizardData.MODELS.map((m, i) => {
        const on = model.model === i;
        return h.button
          .key(`model-${m.id}`)
          .attr('type', 'button')
          .attr('role', 'radio')
          .attr('aria-checked', on ? 'true' : 'false')
          .attr('tabindex', on ? '0' : '-1')
          .class(AgentKit.css(styles.model, web.model))
          .style({
            borderColor: on ? BlockAiSetupWizardData.WIZARD.blueLine : 'var(--line)',
            ...(on ? { backgroundColor: BlockAiSetupWizardData.WIZARD.blueTint } : {}),
          })
          .on('click', BlockAiSetupWizardState.WizardMessage.Picked({ index: i }))
          .children(
            h.span.class(AgentKit.css(styles.modelHead)).children(
              h.span.class(AgentKit.css(styles.modelName)).children(m.id),
              h.span
                .attr('aria-hidden', 'true')
                .class(AgentKit.css(styles.radio))
                .style({
                  borderColor: on
                    ? BlockAiSetupWizardData.WIZARD.blue
                    : 'color-mix(in oklab, var(--fg-muted) 60%, transparent)',
                })
                .children(
                  on
                    ? h.span
                        .class(AgentKit.css(styles.radioDot))
                        .style({ backgroundColor: BlockAiSetupWizardData.WIZARD.blue })
                    : '',
                ),
            ),
            h.span.class(AgentKit.css(styles.modelDetail)).children(m.detail),
          );
      }),
    );

const toneTabs = (h: H, model: WizardModel) =>
  h.div
    .attr('role', 'group')
    .attr('aria-label', 'Tone')
    .class(AgentKit.css(styles.tones))
    .children(
      ...BlockAiSetupWizardData.TONES.map((t, i) =>
        h.button
          .key(`tone-${t}`)
          .attr('type', 'button')
          .attr('aria-pressed', model.tone === i ? 'true' : 'false')
          .class(
            AgentKit.css(styles.tone, web.tone, model.tone === i ? styles.toneOn : web.toneOff),
          )
          .on('click', BlockAiSetupWizardState.WizardMessage.Tone({ index: i }))
          .children(t),
      ),
    );

const guardrail = (
  h: H,
  g: (typeof BlockAiSetupWizardData.GUARDRAILS)[number],
  i: number,
  model: WizardModel,
) =>
  h.li
    .key(`guard-${g.id}`)
    .class(AgentKit.css(styles.guard))
    .children(
      icon(h, {
        icon: ShieldCheck,
        size: 14,
        color: BlockAiSetupWizardData.WIZARD.shield,
        className: AgentKit.css(web.nowrap),
      }),
      h.div
        .class(AgentKit.css(styles.guardText))
        .children(
          h.label
            .attr('for', `guard-${g.id}`)
            .class(AgentKit.css(styles.guardLabel))
            .children(g.label),
          h.span
            .attr('id', `guard-${g.id}-hint`)
            .class(AgentKit.css(styles.guardHint))
            .children(g.hint),
        ),
      switchControl(h, {
        key: `guard-${g.id}`,
        id: `guard-${g.id}`,
        checked: model.guardrails[i] === true,
        onCheckedChange: (on) => BlockAiSetupWizardState.WizardMessage.Guard({ index: i, on }),
        attrs: { 'aria-describedby': `guard-${g.id}-hint` },
      }),
    );

export const stepTwo = (h: H, model: WizardModel) =>
  h.div
    .key('step-2')
    .class(AgentKit.css(styles.two))
    .children(
      h.p.class(AgentKit.css(styles.label)).children('Model'),
      modelCards(h, model),
      h.div
        .class(AgentKit.css(styles.toneRow))
        .children(h.p.class(AgentKit.css(styles.label)).children('Tone'), toneTabs(h, model)),
      h.ul
        .class(AgentKit.css(styles.guards))
        .children(...BlockAiSetupWizardData.GUARDRAILS.map((g, i) => guardrail(h, g, i, model))),
    );

const chip = (h: H, n: number) => {
  const source = BlockAiSetupWizardData.SOURCES[n - 1];
  return h.span
    .key(`cite-${n}`)
    .attr('title', source?.name ?? '')
    .attr('role', 'img')
    .attr('aria-label', `Source ${n}: ${source?.name ?? ''}`)
    .class(AgentKit.css(styles.chip, web.chip))
    .style({ backgroundColor: source?.wash ?? '', color: source?.ink ?? '' })
    .children(String(n));
};

const reading = (h: H, model: WizardModel) =>
  h.span
    .class(AgentKit.css(styles.reading))
    .children(model.model === 2 ? 'Checking two sources' : 'Reading sources');

const answerPanel = (h: H, model: WizardModel, v: View) => {
  const body: (Ui.Content<typeof BlockAiSetupWizardState.WizardMessage.Type, never> | string)[] =
    [];
  for (const [i, p] of v.shown.entries()) {
    body.push('t' in p ? p.t : h.span.key(`c-${i}`).children(chip(h, p.c)));
  }
  if (v.running && v.shown.length > 0) {
    body.push(AgentKit.caret(h));
  }
  return h.div
    .attr('tabindex', '0')
    .attr('aria-label', 'Test answer')
    .class(AgentKit.css(styles.answerBox, web.answerBox))
    .children(
      model.answer === 'none'
        ? h.p
            .key('placeholder')
            .class(AgentKit.css(styles.placeholder))
            .children(
              'Ask a question a patient might send. The answer uses only your connected sources.',
            )
        : h.div
            .key('answer')
            .class(AgentKit.css(styles.answer))
            .children(
              icon(h, {
                icon: Sparkles,
                size: 14,
                color: 'var(--accent)',
                className: AgentKit.css(
                  styles.answerIcon,
                  v.running && v.shown.length === 0 && web.pulse,
                ),
              }),
              h.div
                .class(AgentKit.css(styles.answerBody))
                .attr('aria-live', 'polite')
                .children(
                  h.p
                    .class(AgentKit.css(styles.answerText))
                    .children(v.shown.length === 0 ? [reading(h, model)] : body),
                  v.sourcesUnder
                    ? h.p
                        .key('under')
                        .class(AgentKit.css(styles.under))
                        .children(
                          `Sources: ${v.cited.map((n) => BlockAiSetupWizardData.SOURCES[n - 1]?.name ?? '').join(', ')}`,
                        )
                    : '',
                ),
            ),
    );
};

export const stepThree = (h: H, model: WizardModel, v: View) =>
  h.div
    .key('step-3')
    .class(AgentKit.css(styles.three))
    .children(
      h.div.class(AgentKit.css(styles.questions)).children(
        ...BlockAiSetupWizardData.QUESTIONS.map((q) =>
          AgentKit.agentButton(h, {
            variant: 'outline',
            height: 9,
            pad: 3,
            extra: [model.asked === q && styles.asked],
          })
            .key(`q-${q}`)
            .attr('aria-pressed', model.asked === q ? 'true' : 'false')
            .on('click', BlockAiSetupWizardState.WizardMessage.Ask({ question: q }))
            .children(q),
        ),
      ),
      answerPanel(h, model, v),
      h.div.class(AgentKit.css(styles.composer)).children(
        h.input
          .class(stylex.props(textField.field, styles.field).className ?? '')
          .attr('aria-label', 'A patient question')
          .attr('placeholder', 'Ask as a patient')
          .attr('autocomplete', 'off')
          .value(model.draft)
          .on('input', ({ value }: { readonly value: string }) =>
            BlockAiSetupWizardState.WizardMessage.Typed({ value }),
          )
          .on('keydown', ({ key }: Keys) => BlockAiSetupWizardState.questionKey(key, v.running), {
            preventDefault: false,
          }),
        AgentKit.agentButton(h, {
          variant: v.running ? 'outline' : 'primary',
          height: 9,
          square: true,
          extra: [styles.send, !v.canSend && styles.sendOff],
        })
          .key('send')
          .attr('aria-label', v.running ? 'Stop the answer' : 'Send the question')
          .attr('aria-disabled', v.canSend ? undefined : 'true')
          .on(
            'click',
            v.running
              ? BlockAiSetupWizardState.WizardMessage.Stopped()
              : BlockAiSetupWizardState.WizardMessage.Submitted(),
          )
          .children(v.running ? AgentKit.stopGlyph(h) : icon(h, { icon: ArrowUp, size: 16 })),
      ),
    );
