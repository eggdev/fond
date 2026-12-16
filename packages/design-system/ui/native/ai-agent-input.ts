import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as AiAgentInputHelpers from '@repo/design-system/ui/ai-agent-input-helpers';
import type { AiAgentInputOptions } from '@repo/design-system/ui/ai-agent-input-options';
import * as UiAiAgentInputOptions from '@repo/design-system/ui/ai-agent-input-options';
import type { AiAgentInputModel } from '@repo/design-system/ui/ai-agent-input-state';
import * as AiAgentInputState from '@repo/design-system/ui/ai-agent-input-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AiAgentInputMenus from '@repo/design-system/ui/native/internal/ai-agent-input-menus';
import { aiAgentInput as styles } from '@repo/design-system/ui/native/styles/ai-agent-input';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUp, Loader2, Plus } from 'lucide';

const renderNativeActionPill = (
  h: ThemedH<typeof AiAgentInputState.AiAgentInputMessage.Type>,
  s: ReturnType<typeof styles>,
  model: AiAgentInputModel,
  hasContent: boolean,
) => {
  const { theme } = h.reads;
  if (model.phase === 'enhancing') {
    return [
      h.view
        .key('spinner')
        .prop('accessible', true)
        .prop('accessibilityLabel', 'Enhancing prompt')
        .style(s.iconBtn.view)
        .children(icon(h, { icon: Loader2, size: 14, strokeWidth: 2, color: theme.fgMuted })),
      Pressable(h, {
        onPress: AiAgentInputState.AiAgentInputMessage.StopPressed(),
        props: { pressedStyle: { backgroundColor: theme.hover } },
      })
        .key('stop')
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Stop')
        .style(s.pill.view)
        .children(h.text.style(s.pill.text).children('Stop')),
    ];
  }
  if (!hasContent) {
    return null;
  }
  const enhanced = model.phase === 'enhanced';
  const label = enhanced ? 'Revert' : 'Enhance Prompt';
  return Pressable(h, {
    onPress: enhanced
      ? AiAgentInputState.AiAgentInputMessage.RevertPressed()
      : AiAgentInputState.AiAgentInputMessage.EnhancePressed(),
    props: { pressedStyle: { backgroundColor: theme.hover } },
  })
    .key('pill')
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', label)
    .style(s.pill.view)
    .children(h.text.style(s.pill.text).children(label));
};

const Control = Native.component({
  ...AiAgentInputState.aiAgentInputSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...AiAgentInputState.aiAgentInputState,
  init: ($) => AiAgentInputState.aiAgentInputState.init($.props),
  view: (h, model) => {
    const { theme } = h.reads;
    const s = styles(theme);
    const { placeholder, models, skills, className } = h.props;
    const enhancing = model.phase === 'enhancing';
    const hasContent = AiAgentInputHelpers.hasPromptContent(model);
    const sendActive = hasContent && !enhancing;
    const previewPrompt = AiAgentInputHelpers.formatPrompt(model.value, model.skills, skills);

    const editor = enhancing
      ? h.text
          .key('enhancing')
          .prop('accessibilityLiveRegion', 'polite')
          .style(s.enhancingText.text)
          .children(previewPrompt)
      : h.input
          .key('editor')
          .value(model.value)
          .prop('placeholder', placeholder)
          .prop('placeholderTextColor', theme.fgMuted)
          .prop('accessibilityLabel', placeholder)
          .prop('multiline', true)
          .style({ ...s.field.view, ...s.field.text })
          .on('input', ({ value }: { readonly value: string }) =>
            AiAgentInputState.AiAgentInputMessage.Edited({ value }),
          );

    const rightControls = h.view.style(s.right.view).children(
      renderNativeActionPill(h, s, model, hasContent),
      Pressable(h, {
        onPress: AiAgentInputState.AiAgentInputMessage.Submitted(),
        props: { disabled: !sendActive, pressedStyle: { opacity: 0.85 } },
      })
        .key('send')
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Send')
        .prop('accessibilityState', { disabled: !sendActive })
        .style({
          ...s.iconBtn.view,
          ...s.send.view,
          ...(sendActive && s.sendActive.view),
        })
        .children(
          icon(h, {
            icon: ArrowUp,
            size: 14,
            strokeWidth: 2,
            color: sendActive ? theme.onAccent : theme.fgMuted,
          }),
        ),
    );

    const notice =
      model.notice === 'none'
        ? null
        : h.view
            .key('notice')
            .prop('accessibilityLiveRegion', model.notice === 'failed' ? 'assertive' : 'polite')
            .style(s.notice.view)
            .children(
              h.text
                .style(model.notice === 'failed' ? s.noticeAlertText.text : s.noticeText.text)
                .children(
                  model.notice === 'failed'
                    ? 'The prompt could not be enhanced. Your prompt is unchanged.'
                    : 'Stopped. Your prompt is unchanged.',
                ),
              model.notice === 'failed' &&
                Pressable(h, {
                  onPress: AiAgentInputState.AiAgentInputMessage.EnhancePressed(),
                  props: { pressedStyle: { backgroundColor: theme.hover } },
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Try again')
                  .style(s.noticeAction.view)
                  .children(h.text.style(s.noticeAction.text).children('Try again')),
            );

    const root = h.view.style(s.wrap.view);
    return (className ? root.prop('className', className) : root).children(
      h.view
        .key('frame')
        .style({ ...s.frame.view, ...(enhancing && s.frameEnhancing.view) })
        .children(
          AiAgentInputMenus.renderNativeAttachmentChips(h, s, model.attachments),
          AiAgentInputMenus.renderNativeSkillPills(h, s, model.skills, skills),
          h.view
            .style(s.editorWrap.view)
            .children(editor, AiAgentInputMenus.renderNativeSlashMenu(h, s, model, skills)),
          h.view.style(s.row.view).children(
            h.view.style(s.plusWrap.view).children(
              Pressable(h, {
                onPress: AiAgentInputState.AiAgentInputMessage.MenuToggled(),
                props: { pressedStyle: { backgroundColor: theme.hover } },
              })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Add attachment or switch model')
                .prop('accessibilityState', { expanded: model.menuOpen })
                .style({ ...s.iconBtn.view, ...(model.menuOpen && s.plusBtnOpen.view) })
                .children(icon(h, { icon: Plus, size: 14, strokeWidth: 2, color: theme.fg })),
            ),
            rightControls,
          ),
        ),
      AiAgentInputMenus.renderNativePlusMenu(h, s, model, models, skills),
      notice,
    );
  },
});

/**
 * Interactive AI prompt composer with skill pills, `/` slash commands,
 * `+` menu for attachments, skills and model selection, and Enhance Prompt / Stop / Revert
 * flow with error recovery.
 */
export function aiAgentInput<M>(h: ThemedH<M>, options: AiAgentInputOptions<M> = {}) {
  const instance = options.key ?? 'ai-agent-input';
  const models = options.models ?? UiAiAgentInputOptions.defaultAiAgentModels;
  const skills = options.skills ?? UiAiAgentInputOptions.defaultAiAgentSkills;
  AiAgentInputHelpers.registerAiAgentEnhancer(instance, options.onEnhance);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      instance,
      placeholder: options.placeholder ?? UiAiAgentInputOptions.defaultAiAgentPlaceholder,
      models,
      skills,
      defaultModel: options.defaultModel ?? models[0]?.id ?? 'claude-opus-4.8',
      enhanceDelayMs: options.enhanceDelayMs ?? 2500,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Submitted: (payload) => options.onSubmit?.(payload),
    },
  });
}

export { aiAgentInput as promptInput };
