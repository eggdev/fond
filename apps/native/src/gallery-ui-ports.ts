import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { galleryAdvancedPickers } from '@/src/gallery-advanced-pickers';
import { galleryAgentChat } from '@/src/gallery-agent-chat';
import { galleryAiAgentInput } from '@/src/gallery-ai-agent-input';
import { galleryAiCards } from '@/src/gallery-ai-cards';
import { galleryAiVisuals } from '@/src/gallery-ai-visuals';
import { galleryAicss } from '@/src/gallery-aicss';
import { galleryBlockPorts } from '@/src/gallery-block-ports';
import { galleryCalendar } from '@/src/gallery-calendar';
import { galleryCarousel } from '@/src/gallery-carousel';
import { galleryCode } from '@/src/gallery-code';
import { galleryCommand } from '@/src/gallery-command';
import { galleryContextInsight } from '@/src/gallery-context-insight';
import { galleryDataTables } from '@/src/gallery-data-tables';
import { galleryDiffs } from '@/src/gallery-diffs';
import { galleryFormInputs } from '@/src/gallery-form-inputs';
import { galleryInputOtp } from '@/src/gallery-input-otp';
import { galleryItem } from '@/src/gallery-item';
import { galleryIxActions } from '@/src/gallery-ix-actions';
import { galleryIxCards } from '@/src/gallery-ix-cards';
import { galleryIxData } from '@/src/gallery-ix-data';
import { galleryIxDisclosure } from '@/src/gallery-ix-disclosure';
import { galleryIxInputsA } from '@/src/gallery-ix-inputs-a';
import { galleryIxInputsB } from '@/src/gallery-ix-inputs-b';
import { galleryIxLists } from '@/src/gallery-ix-lists';
import { galleryIxLive } from '@/src/gallery-ix-live';
import { galleryIxMedia } from '@/src/gallery-ix-media';
import { galleryIxNavOverlays } from '@/src/gallery-ix-nav-overlays';
import { galleryIxNavSteps } from '@/src/gallery-ix-nav-steps';
import { galleryIxOverlays } from '@/src/gallery-ix-overlays';
import { galleryIxPopups } from '@/src/gallery-ix-popups';
import { galleryIxProgress } from '@/src/gallery-ix-progress';
import { galleryIxScroll } from '@/src/gallery-ix-scroll';
import { galleryIxText } from '@/src/gallery-ix-text';
import { galleryKanban } from '@/src/gallery-kanban';
import { galleryMenus } from '@/src/gallery-menus';
import { galleryMicroCraft } from '@/src/gallery-micro-craft';
import { galleryNavigation } from '@/src/gallery-navigation';
import { galleryPipelineBoard } from '@/src/gallery-pipeline-board';
import { galleryPopovers } from '@/src/gallery-popovers';
import { galleryRecordsComparison } from '@/src/gallery-records-comparison';
import { galleryResizable } from '@/src/gallery-resizable';
import { galleryScheduling } from '@/src/gallery-scheduling';
import { galleryScrollArea } from '@/src/gallery-scroll-area';
import { gallerySidebar } from '@/src/gallery-sidebar';
import { galleryStreaming } from '@/src/gallery-streaming';
import { galleryStudioKit } from '@/src/gallery-studio-kit';
import { gallerySvgTraces } from '@/src/gallery-svg-traces';
import { galleryTabsVariants } from '@/src/gallery-tabs-variants';
import { galleryTasks } from '@/src/gallery-tasks';
import { galleryTextArea } from '@/src/gallery-text-area';
import { galleryTextCitations } from '@/src/gallery-text-citations';
import { galleryTextEffects } from '@/src/gallery-text-effects';
import { galleryThinkingBasic } from '@/src/gallery-thinking-basic';
import { galleryThinkingTrace } from '@/src/gallery-thinking-trace';
import { galleryToast } from '@/src/gallery-toast';
import { galleryToolSearch } from '@/src/gallery-tool-search';
import { galleryVariantsA } from '@/src/gallery-variants-a';
import { galleryVariantsB } from '@/src/gallery-variants-b';
import { galleryWorkspaceViews } from '@/src/gallery-workspace-views';

/** The demos of the UI components ported from the Effect gallery. */
export function galleryUiPorts<M>(h: ThemedH<M>) {
  return {
    ...galleryCalendar(h),
    ...galleryMenus(h),
    ...galleryPopovers(h),
    ...galleryCommand(h),
    ...galleryVariantsA(h),
    ...galleryVariantsB(h),
    ...galleryTabsVariants(h),
    ...galleryToast(h),
    ...galleryInputOtp(h),
    ...galleryTextArea(h),
    ...galleryCarousel(h),
    ...galleryScrollArea(h),
    ...galleryResizable(h),
    ...galleryNavigation(h),
    ...gallerySidebar(h),
    ...galleryFormInputs(h),
    ...galleryItem(h),
    ...galleryDataTables(h),
    ...galleryRecordsComparison(h),
    ...galleryDiffs(h),
    ...galleryCode(h),
    ...galleryStreaming(h),
    ...galleryAicss(h),
    ...galleryThinkingBasic(h),
    ...galleryThinkingTrace(h),
    ...galleryTextCitations(h),
    ...galleryToolSearch(h),
    ...galleryTasks(h),
    ...galleryAiCards(h),
    ...galleryContextInsight(h),
    ...galleryAiAgentInput(h),
    ...galleryAgentChat(h),
    ...galleryAiVisuals(h),
    ...galleryIxDisclosure(h),
    ...galleryIxOverlays(h),
    ...galleryIxPopups(h),
    ...galleryIxNavOverlays(h),
    ...galleryIxNavSteps(h),
    ...galleryIxScroll(h),
    ...galleryIxInputsA(h),
    ...galleryIxInputsB(h),
    ...galleryIxActions(h),
    ...galleryIxData(h),
    ...galleryIxLists(h),
    ...galleryKanban(h),
    ...galleryIxCards(h),
    ...galleryIxProgress(h),
    ...galleryIxLive(h),
    ...galleryIxMedia(h),
    ...galleryIxText(h),
    ...gallerySvgTraces(h),
    ...galleryTextEffects(h),
    ...galleryMicroCraft(h),
    ...galleryAdvancedPickers(h),
    ...galleryWorkspaceViews(h),
    ...galleryPipelineBoard(h),
    ...galleryScheduling(h),
    ...galleryStudioKit(h),
    ...galleryBlockPorts(h),
  };
}
