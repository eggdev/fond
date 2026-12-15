import { Pressable } from '@effect/ui-native/kit';
import * as BlockAiSetupWizardData from '@repo/design-system/ui/block-ai-setup-wizard-data';
import type { Source } from '@repo/design-system/ui/block-ai-setup-wizard-data';
import * as BlockAiSetupWizardState from '@repo/design-system/ui/block-ai-setup-wizard-state';
import type { WizardModel, wizardView } from '@repo/design-system/ui/block-ai-setup-wizard-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockAiSetupWizardSteps } from '@repo/design-system/ui/native/styles/block-ai-setup-wizard-steps';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View as Ui } from 'effect/ui';
import { ArrowUp, Check, Info, Plug, ShieldCheck, Sparkles } from 'lucide';

type H = ThemedH<typeof BlockAiSetupWizardState.WizardMessage.Type>;
type View = ReturnType<typeof wizardView>;

/** The text style of a node that is only text: its box and its type together. */
const textOf = (s: { readonly view: object; readonly text: object }) => ({ ...s.view, ...s.text });

const status = (h: H, s: Source, i: number, state: number, pct: number) => {
  const st = blockAiSetupWizardSteps(h.reads.theme);
  if (state === -2) {
    return h.view
      .key('synced')
      .style(st.synced.view)
      .children(
        icon(h, {
          icon: Check,
          size: 12,
          color: nativeColor(BlockAiSetupWizardData.WIZARD.synced),
        }),
        h.text
          .style({ ...st.synced.text, color: nativeColor(BlockAiSetupWizardData.WIZARD.synced) })
          .children('Synced'),
      );
  }
  if (state >= 0) {
    return h.text.key('syncing').style(textOf(st.syncing)).children(`Syncing ${pct}%`);
  }
  return AgentKit.textButton(h, {
    label: `Connect ${s.name}`,
    text: 'Connect',
    variant: 'outline',
    icon: Plug,
    onPress: BlockAiSetupWizardState.WizardMessage.Connect({ index: i }),
  }).key('connect');
};

const sourceRow = (h: H, s: Source, i: number, model: WizardModel) => {
  const st = blockAiSetupWizardSteps(h.reads.theme);
  const state = model.sync[i] ?? -1;
  const syncing = state >= 0;
  const pct = syncing ? BlockAiSetupWizardData.percentOf(model.syncTick, state) : 0;
  return h.view
    .key(`source-${i}`)
    .style(st.source.view)
    .children(
      h.view
        .prop('accessibilityElementsHidden', true)
        .style({ ...st.letter.view, backgroundColor: nativeColor(s.wash) })
        .children(
          h.text.style({ ...st.letter.text, color: nativeColor(s.ink) }).children(s.letter),
        ),
      h.view.style(st.sourceText.view).children(
        h.text.style(textOf(st.sourceName)).children(s.name),
        syncing
          ? h.view
              .key('bar')
              .prop('accessible', true)
              .prop('accessibilityRole', 'progressbar')
              .prop('accessibilityLabel', `Syncing ${s.name}`)
              .prop('accessibilityValue', { min: 0, max: 100, now: pct })
              .style(st.bar.view)
              .children(
                h.view.style({
                  ...st.barFill.view,
                  width: `${pct}%`,
                  backgroundColor: nativeColor(BlockAiSetupWizardData.WIZARD.blue),
                }),
              )
          : h.text.key('detail').style(textOf(st.detail)).children(s.detail),
      ),
      status(h, s, i, state, pct),
    );
};

export const stepOne = (h: H, model: WizardModel) => {
  const st = blockAiSetupWizardSteps(h.reads.theme);
  return h.view
    .key('step-1')
    .style(st.one.view)
    .children(
      h.view
        .style(st.sources.view)
        .children(...BlockAiSetupWizardData.SOURCES.map((s, i) => sourceRow(h, s, i, model))),
      h.view
        .style(st.note.view)
        .children(
          icon(h, { icon: Info, size: 14, color: h.reads.theme.fgMuted }),
          h.text
            .style({ ...st.note.text, flexShrink: 1 })
            .children(
              'The assistant only reads these sources. It never books, moves or cancels a visit.',
            ),
        ),
    );
};

const modelCards = (h: H, model: WizardModel) => {
  const st = blockAiSetupWizardSteps(h.reads.theme);
  return h.view
    .prop('accessibilityRole', 'radiogroup')
    .prop('accessibilityLabel', 'Model')
    .style({ ...st.models.view, flexDirection: 'column' })
    .children(
      BlockAiSetupWizardData.MODELS.map((m, i) => {
        const on = model.model === i;
        return Pressable(h, { onPress: BlockAiSetupWizardState.WizardMessage.Picked({ index: i }) })
          .key(`model-${m.id}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', `${m.id}. ${m.detail}`)
          .prop('accessibilityState', { checked: on })
          .style({
            ...st.model.view,
            borderColor: nativeColor(
              on ? BlockAiSetupWizardData.WIZARD.blueLine : h.reads.theme.line,
            ),
            backgroundColor: nativeColor(
              on ? BlockAiSetupWizardData.WIZARD.blueTint : `${h.reads.theme.bg}66`,
            ),
          })
          .children(
            h.view.style(st.modelHead.view).children(
              h.text.style(textOf(st.modelName)).children(m.id),
              h.view
                .prop('accessibilityElementsHidden', true)
                .style({
                  ...st.radio.view,
                  borderColor: nativeColor(
                    on ? BlockAiSetupWizardData.WIZARD.blue : `${h.reads.theme.fgMuted}99`,
                  ),
                })
                .children(
                  on &&
                    h.view.style({
                      ...st.radioDot.view,
                      backgroundColor: nativeColor(BlockAiSetupWizardData.WIZARD.blue),
                    }),
                ),
            ),
            h.text.style(textOf(st.modelDetail)).children(m.detail),
          );
      }),
    );
};

const toneTabs = (h: H, model: WizardModel) => {
  const st = blockAiSetupWizardSteps(h.reads.theme);
  return h.view
    .prop('accessibilityRole', 'radiogroup')
    .prop('accessibilityLabel', 'Tone')
    .style(st.tones.view)
    .children(
      BlockAiSetupWizardData.TONES.map((t, i) => {
        const on = model.tone === i;
        return Pressable(h, { onPress: BlockAiSetupWizardState.WizardMessage.Tone({ index: i }) })
          .key(`tone-${t}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', `${t} tone`)
          .prop('accessibilityState', { checked: on })
          .style({
            ...st.tone.view,
            ...(on ? { backgroundColor: h.reads.theme.press } : {}),
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(
            h.text
              .style({
                ...st.tone.text,
                ...(on ? { color: h.reads.theme.fg, fontWeight: '500' } : {}),
              })
              .children(t),
          );
      }),
    );
};

const guardrail = (
  h: H,
  g: (typeof BlockAiSetupWizardData.GUARDRAILS)[number],
  i: number,
  model: WizardModel,
) => {
  const st = blockAiSetupWizardSteps(h.reads.theme);
  return h.view
    .key(`guard-${g.id}`)
    .style(st.guard.view)
    .children(
      icon(h, {
        icon: ShieldCheck,
        size: 14,
        color: nativeColor(BlockAiSetupWizardData.WIZARD.shield),
      }),
      h.view
        .style(st.guardText.view)
        .children(
          h.text.style(textOf(st.guardLabel)).children(g.label),
          h.text.style(textOf(st.guardHint)).children(g.hint),
        ),
      switchControl(h, {
        key: `guard-${g.id}`,
        checked: model.guardrails[i] === true,
        onCheckedChange: (on) => BlockAiSetupWizardState.WizardMessage.Guard({ index: i, on }),
        attrs: { 'aria-label': g.label },
      }),
    );
};

export const stepTwo = (h: H, model: WizardModel) => {
  const st = blockAiSetupWizardSteps(h.reads.theme);
  return h.view
    .key('step-2')
    .style(st.two.view)
    .children(
      h.text.style(textOf(st.label)).children('Model'),
      modelCards(h, model),
      h.view
        .style(st.toneRow.view)
        .children(h.text.style(textOf(st.label)).children('Tone'), toneTabs(h, model)),
      h.view
        .style(st.guards.view)
        .children(...BlockAiSetupWizardData.GUARDRAILS.map((g, i) => guardrail(h, g, i, model))),
    );
};

const reading = (h: H, model: WizardModel) =>
  h.text
    .style({ color: h.reads.theme.fgMuted })
    .children(model.model === 2 ? 'Checking two sources' : 'Reading sources');

const answerText = (h: H, model: WizardModel, v: View) => {
  const st = blockAiSetupWizardSteps(h.reads.theme);
  const body: (Ui.Content<typeof BlockAiSetupWizardState.WizardMessage.Type, never> | string)[] =
    [];
  for (const [i, p] of v.shown.entries()) {
    if ('t' in p) {
      body.push(p.t);
    } else {
      const source = BlockAiSetupWizardData.SOURCES[p.c - 1];
      body.push(
        h.text
          .key(`c-${i}`)
          .prop('accessibilityLabel', `Source ${p.c}: ${source?.name ?? ''}`)
          .style({
            fontSize: 11,
            lineHeight: 16,
            fontWeight: '600',
            backgroundColor: nativeColor(source?.wash ?? '#00000000'),
            color: nativeColor(source?.ink ?? h.reads.theme.fg),
          })
          .children(` ${p.c} `),
      );
    }
  }
  if (v.running && v.shown.length > 0) {
    body.push(AgentKit.caret(h));
  }
  return h.text
    .prop('accessibilityLiveRegion', 'polite')
    .style(textOf(st.answerText))
    .children(v.shown.length === 0 ? [reading(h, model)] : body);
};

const answerBox = (h: H, model: WizardModel, v: View) => {
  const st = blockAiSetupWizardSteps(h.reads.theme);
  return h.scroll
    .prop('nestedScrollEnabled', true)
    .prop('accessibilityLabel', 'Test answer')
    .style({ ...st.answerBox.view, backgroundColor: `${h.reads.theme.bg}66` })
    .children(
      model.answer === 'none'
        ? h.text
            .key('placeholder')
            .style(textOf(st.placeholder))
            .children(
              'Ask a question a patient might send. The answer uses only your connected sources.',
            )
        : h.view
            .key('answer')
            .style(st.answer.view)
            .children(
              icon(h, { icon: Sparkles, size: 14, color: h.reads.theme.accent }),
              h.view.style(st.answerBody.view).children(
                answerText(h, model, v),
                v.sourcesUnder &&
                  h.text
                    .key('under')
                    .style(textOf(st.under))
                    .children(
                      `Sources: ${v.cited.map((n) => BlockAiSetupWizardData.SOURCES[n - 1]?.name ?? '').join(', ')}`,
                    ),
              ),
            ),
    );
};

export const stepThree = (h: H, model: WizardModel, v: View) => {
  const st = blockAiSetupWizardSteps(h.reads.theme);
  const tf = textField(h.reads.theme);
  return h.view
    .key('step-3')
    .style(st.three.view)
    .children(
      h.view.style(st.questions.view).children(
        BlockAiSetupWizardData.QUESTIONS.map((q) =>
          AgentKit.textButton(h, {
            label: q,
            variant: 'outline',
            onPress: BlockAiSetupWizardState.WizardMessage.Ask({ question: q }),
          }).key(`q-${q}`),
        ),
      ),
      answerBox(h, model, v),
      h.view.style(st.composer.view).children(
        h.input
          .prop('accessibilityLabel', 'A patient question')
          .prop('placeholder', 'Ask as a patient')
          .prop('placeholderTextColor', tf.field.placeholderTextColor)
          .prop('returnKeyType', 'send')
          .value(model.draft)
          .style({ ...tf.field.view, ...tf.field.text, ...st.field.view, ...st.field.text })
          .on('input', ({ value }: { readonly value: string }) =>
            BlockAiSetupWizardState.WizardMessage.Typed({ value }),
          )
          .on('submit', () => BlockAiSetupWizardState.WizardMessage.Submitted()),
        AgentKit.iconButton(h, {
          variant: v.running ? 'outline' : 'primary',
          px: 10,
          label: v.running ? 'Stop the answer' : 'Send the question',
          onPress: v.running
            ? BlockAiSetupWizardState.WizardMessage.Stopped()
            : BlockAiSetupWizardState.WizardMessage.Submitted(),
          disabled: !v.canSend,
        })
          .key('send')
          .children(
            v.running
              ? AgentKit.stopGlyph(h, h.reads.theme.fg)
              : icon(h, { icon: ArrowUp, size: 16, color: h.reads.theme.onAccent }),
          ),
      ),
    );
};
