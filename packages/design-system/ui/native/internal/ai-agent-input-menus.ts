import { Pressable } from '@effect/ui-native/kit';
import * as AiAgentInputHelpers from '@repo/design-system/ui/ai-agent-input-helpers';
import type {
  AiAgentInputAttachment,
  AiAgentInputModelOption,
  AiAgentInputSkillOption,
} from '@repo/design-system/ui/ai-agent-input-options';
import type { AiAgentInputModel } from '@repo/design-system/ui/ai-agent-input-state';
import * as AiAgentInputState from '@repo/design-system/ui/ai-agent-input-state';
import { icon } from '@repo/design-system/ui/native/icon';
import type { aiAgentInput as styles } from '@repo/design-system/ui/native/styles/ai-agent-input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  BookOpen,
  Bot,
  Check,
  ChevronRight,
  Cpu,
  Image as ImageIcon,
  Paperclip,
  Sparkles,
  X,
} from 'lucide';

type Msg = typeof AiAgentInputState.AiAgentInputMessage.Type;
type ResolvedStyles = ReturnType<typeof styles>;

const modelIconFor = (id: string) => {
  if (id.startsWith('gpt')) {
    return Bot;
  }
  if (id.startsWith('gemini')) {
    return Sparkles;
  }
  return Cpu;
};

export function renderNativeAttachmentChips(
  h: ThemedH<Msg>,
  s: ResolvedStyles,
  attachments: ReadonlyArray<AiAgentInputAttachment>,
) {
  if (attachments.length === 0) {
    return null;
  }
  const { theme } = h.reads;
  return h.view
    .key('chips')
    .style(s.chips.view)
    .children(
      attachments.map((att) =>
        h.view
          .key(`att-${att.id}`)
          .style(s.chip.view)
          .children(
            icon(h, {
              icon: att.kind === 'image' ? ImageIcon : Paperclip,
              size: 13,
              strokeWidth: 1.75,
              color: theme.fgMuted,
            }),
            h.text.style(s.chipName.text).prop('numberOfLines', 1).children(att.name),
            Pressable(h, {
              onPress: AiAgentInputState.AiAgentInputMessage.AttachmentRemoved({ id: att.id }),
              props: { pressedStyle: { backgroundColor: theme.hover } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', `Remove ${att.name}`)
              .style(s.chipRemove.view)
              .children(icon(h, { icon: X, size: 11, strokeWidth: 2, color: theme.fgMuted })),
          ),
      ),
    );
}

export function renderNativeSkillPills(
  h: ThemedH<Msg>,
  s: ResolvedStyles,
  activeSkills: ReadonlyArray<string>,
  allSkills: ReadonlyArray<AiAgentInputSkillOption>,
) {
  if (activeSkills.length === 0) {
    return null;
  }
  const { theme } = h.reads;
  return h.view
    .key('skill-pills')
    .style(s.skillPills.view)
    .children(
      activeSkills.map((id) => {
        const name = AiAgentInputHelpers.skillNameById(allSkills, id);
        return h.view
          .key(`skill-${id}`)
          .style(s.skillPill.view)
          .children(
            h.text.style(s.skillPillLabel.text).children(`/${name}`),
            Pressable(h, {
              onPress: AiAgentInputState.AiAgentInputMessage.SkillRemoved({ id }),
              props: { pressedStyle: { backgroundColor: theme.hover } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', `Remove ${name}`)
              .style(s.skillPillRemove.view)
              .children(icon(h, { icon: X, size: 11, strokeWidth: 2, color: theme.infoFg })),
          );
      }),
    );
}

export function renderNativeSlashMenu(
  h: ThemedH<Msg>,
  s: ResolvedStyles,
  model: AiAgentInputModel,
  skills: ReadonlyArray<AiAgentInputSkillOption>,
) {
  if (!model.slashOpen || model.phase === 'enhancing') {
    return null;
  }
  const { theme } = h.reads;
  const results = AiAgentInputHelpers.filterSlashSkills(skills, model.slashQuery);
  return h.view
    .key('slash')
    .prop('accessibilityLabel', 'Skills')
    .style(s.slashMenu.view)
    .children(
      h.text.style(s.menuLabel.text).children('Skills'),
      results.length > 0
        ? results.map((skill, index) => {
            const active = index === model.slashIndex;
            return Pressable(h, {
              onPress: AiAgentInputState.AiAgentInputMessage.SlashPicked({ id: skill.id }),
              props: { pressedStyle: { backgroundColor: theme.hover } },
            })
              .key(skill.id)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', skill.name)
              .prop('accessibilityState', { selected: active })
              .style({ ...s.menuItem.view, ...(active && s.menuItemActive.view) })
              .children(
                h.text.style(s.menuName.text).prop('numberOfLines', 1).children(skill.name),
              );
          })
        : h.text.style(s.slashEmpty.text).children('No matching skills'),
    );
}

export function renderNativePlusMenu(
  h: ThemedH<Msg>,
  s: ResolvedStyles,
  model: AiAgentInputModel,
  models: ReadonlyArray<AiAgentInputModelOption>,
  skills: ReadonlyArray<AiAgentInputSkillOption>,
) {
  if (!model.menuOpen) {
    return null;
  }
  const { theme } = h.reads;
  const photoIndex = model.attachments.filter((item) => item.kind === 'image').length + 1;
  const fileIndex = model.attachments.filter((item) => item.kind === 'file').length + 1;
  const activeModel = models.find((item) => item.id === model.model);
  return h.view
    .key('menu')
    .style(s.menu.view)
    .children(
      Pressable(h, {
        onPress: AiAgentInputState.AiAgentInputMessage.AttachmentAdded({
          name: `photo-${photoIndex}.png`,
          kind: 'image',
        }),
        props: { pressedStyle: { backgroundColor: theme.hover } },
      })
        .key('photos')
        .prop('accessible', true)
        .prop('accessibilityRole', 'menuitem')
        .prop('accessibilityLabel', 'Add photos')
        .style(s.menuItem.view)
        .children(
          icon(h, { icon: ImageIcon, size: 14, strokeWidth: 1.75, color: theme.fgMuted }),
          h.text.style(s.menuName.text).children('Add photos'),
        ),
      Pressable(h, {
        onPress: AiAgentInputState.AiAgentInputMessage.AttachmentAdded({
          name: `document-${fileIndex}.md`,
          kind: 'file',
        }),
        props: { pressedStyle: { backgroundColor: theme.hover } },
      })
        .key('files')
        .prop('accessible', true)
        .prop('accessibilityRole', 'menuitem')
        .prop('accessibilityLabel', 'Attach files')
        .style(s.menuItem.view)
        .children(
          icon(h, { icon: Paperclip, size: 14, strokeWidth: 1.75, color: theme.fgMuted }),
          h.text.style(s.menuName.text).children('Attach files'),
        ),
      h.view.key('divider-1').style(s.menuDivider.view),
      h.view
        .key('skills')
        .style(s.menuSub.view)
        .children(
          Pressable(h, {
            onPress: AiAgentInputState.AiAgentInputMessage.SkillsToggled(),
            props: { pressedStyle: { backgroundColor: theme.hover } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'menuitem')
            .prop('accessibilityLabel', 'Skills')
            .prop('accessibilityState', { expanded: model.skillsOpen })
            .style(s.menuItem.view)
            .children(
              icon(h, { icon: BookOpen, size: 14, strokeWidth: 1.75, color: theme.fgMuted }),
              h.text.style(s.menuName.text).children('Skills'),
              icon(h, { icon: ChevronRight, size: 14, strokeWidth: 1.75, color: theme.fgMuted }),
            ),
          model.skillsOpen &&
            h.view
              .key('flyout')
              .style(s.menuFlyout.view)
              .children(
                skills.map((skill) =>
                  Pressable(h, {
                    onPress: AiAgentInputState.AiAgentInputMessage.SkillPicked({ id: skill.id }),
                    props: { pressedStyle: { backgroundColor: theme.hover } },
                  })
                    .key(skill.id)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'menuitem')
                    .prop('accessibilityLabel', skill.name)
                    .style(s.menuItem.view)
                    .children(h.text.style(s.menuName.text).children(skill.name)),
                ),
              ),
        ),
      h.view.key('divider-2').style(s.menuDivider.view),
      h.text.key('model-label').style(s.menuLabel.text).children('Model'),
      models.map((item) => {
        const selected = model.model === item.id;
        return Pressable(h, {
          onPress: AiAgentInputState.AiAgentInputMessage.ModelPicked({ id: item.id }),
          props: { pressedStyle: { backgroundColor: theme.hover } },
        })
          .key(item.id)
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', item.name)
          .prop('accessibilityState', { checked: selected })
          .style(s.menuItem.view)
          .children(
            icon(h, { icon: modelIconFor(item.id), size: 14, strokeWidth: 1.75, color: theme.fg }),
            h.text.style(s.menuName.text).prop('numberOfLines', 1).children(item.name),
            selected && icon(h, { icon: Check, size: 14, strokeWidth: 2, color: theme.fg }),
          );
      }),
      activeModel !== undefined &&
        h.view
          .key('model-meta')
          .style(s.menuPopover.view)
          .children(
            h.text.style(s.popoverTitle.text).children(activeModel.name),
            h.text.style(s.popoverDesc.text).children(activeModel.desc),
            h.text.style(s.popoverMeta.text).children(activeModel.context),
          ),
    );
}
