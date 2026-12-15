import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { galleryBlockAccountHealth } from '@/src/gallery-block-account-health';
import { galleryBlockActivityFeed } from '@/src/gallery-block-activity-feed';
import { galleryBlockActivityTerrain } from '@/src/gallery-block-activity-terrain';
import { galleryBlockAgentApprovals } from '@/src/gallery-block-agent-approvals';
import { galleryBlockAgentBuilder } from '@/src/gallery-block-agent-builder';
import { galleryBlockAgentGallery } from '@/src/gallery-block-agent-gallery';
import { galleryBlockAgentMemory } from '@/src/gallery-block-agent-memory';
import { galleryBlockAgentOrchestrator } from '@/src/gallery-block-agent-orchestrator';
import { galleryBlockAgentRoutines } from '@/src/gallery-block-agent-routines';
import { galleryBlockAgentRun } from '@/src/gallery-block-agent-run';
import { galleryBlockAgentTasks } from '@/src/gallery-block-agent-tasks';
import { galleryBlockAiAnswer } from '@/src/gallery-block-ai-answer';
import { galleryBlockAiChat } from '@/src/gallery-block-ai-chat';
import { galleryBlockAiComposer } from '@/src/gallery-block-ai-composer';
import { galleryBlockAiFeatureLaunch } from '@/src/gallery-block-ai-feature-launch';
import { galleryBlockAiInlineEdit } from '@/src/gallery-block-ai-inline-edit';
import { galleryBlockAiInsightCard } from '@/src/gallery-block-ai-insight-card';
import { galleryBlockAiSearchBar } from '@/src/gallery-block-ai-search-bar';
import { galleryBlockAiSetupWizard } from '@/src/gallery-block-ai-setup-wizard';
import { galleryBlockAiSidePanel } from '@/src/gallery-block-ai-side-panel';
import { galleryBlockApiKeys } from '@/src/gallery-block-api-keys';
import { galleryBlockAvailabilityPicker } from '@/src/gallery-block-availability-picker';
import { galleryBlockBillingOverview } from '@/src/gallery-block-billing-overview';
import { galleryBlockBudgetVariance } from '@/src/gallery-block-budget-variance';
import { galleryBlockCallInsights } from '@/src/gallery-block-call-insights';
import { galleryBlockCancelFlow } from '@/src/gallery-block-cancel-flow';
import { galleryBlockCartDrawer } from '@/src/gallery-block-cart-drawer';
import { galleryBlockCatchUp } from '@/src/gallery-block-catch-up';
import { galleryBlockCheckoutLive } from '@/src/gallery-block-checkout-live';
import { galleryBlockCheckoutSummary } from '@/src/gallery-block-checkout-summary';
import { galleryBlockChoroplethExplorer } from '@/src/gallery-block-choropleth-explorer';
import { galleryBlockCohortRetention } from '@/src/gallery-block-cohort-retention';
import { galleryBlockConnectedScatter } from '@/src/gallery-block-connected-scatter';
import { galleryBlockCreditTopup } from '@/src/gallery-block-credit-topup';
import { galleryBlockCustomerGalaxy } from '@/src/gallery-block-customer-galaxy';
import { galleryBlockCycleProgress } from '@/src/gallery-block-cycle-progress';
import { galleryBlockDeliveryTracker } from '@/src/gallery-block-delivery-tracker';
import { galleryBlockDocumentExtract } from '@/src/gallery-block-document-extract';
import { galleryBlockDomainVerify } from '@/src/gallery-block-domain-verify';
import { galleryBlockEnvVariables } from '@/src/gallery-block-env-variables';
import { galleryBlockEvalSuite } from '@/src/gallery-block-eval-suite';
import { galleryBlockExplodedView } from '@/src/gallery-block-exploded-view';
import { galleryBlockFeatureVoting } from '@/src/gallery-block-feature-voting';
import { galleryBlockFeedbackBoard } from '@/src/gallery-block-feedback-board';
import { galleryBlockGanttTimeline } from '@/src/gallery-block-gantt-timeline';
import { galleryBlockGoalTracker } from '@/src/gallery-block-goal-tracker';
import { galleryBlockHelpCenter } from '@/src/gallery-block-help-center';
import { galleryBlockHorizonChart } from '@/src/gallery-block-horizon-chart';
import { galleryBlockInboxTriage } from '@/src/gallery-block-inbox-triage';
import { galleryBlockIntegrations } from '@/src/gallery-block-integrations';
import { galleryBlockInvitePeople } from '@/src/gallery-block-invite-people';
import { galleryBlockInvoiceStudio } from '@/src/gallery-block-invoice-studio';
import { galleryBlockIssueTracker } from '@/src/gallery-block-issue-tracker';
import { galleryBlockJourneyFlow } from '@/src/gallery-block-journey-flow';
import { galleryBlockKanbanBoard } from '@/src/gallery-block-kanban-board';
import { galleryBlockKnowledgeBase } from '@/src/gallery-block-knowledge-base';
import { galleryBlockKpiDrilldown } from '@/src/gallery-block-kpi-drilldown';
import { galleryBlockLayoutMorph } from '@/src/gallery-block-layout-morph';
import { galleryBlockLeadScoring } from '@/src/gallery-block-lead-scoring';
import { galleryBlockLineReplay } from '@/src/gallery-block-line-replay';
import { galleryBlockLogin } from '@/src/gallery-block-login';
import { galleryBlockMagicLink } from '@/src/gallery-block-magic-link';
import { galleryBlockMarketTerminal } from '@/src/gallery-block-market-terminal';
import { galleryBlockMcpServers } from '@/src/gallery-block-mcp-servers';
import { galleryBlockMediaPlayer } from '@/src/gallery-block-media-player';
import { galleryBlockMetricExplorer } from '@/src/gallery-block-metric-explorer';
import { galleryBlockMetricsDashboard } from '@/src/gallery-block-metrics-dashboard';
import { galleryBlockModelArena } from '@/src/gallery-block-model-arena';
import { galleryBlockModelPicker } from '@/src/gallery-block-model-picker';
import { galleryBlockMrrWaterfall } from '@/src/gallery-block-mrr-waterfall';
import { galleryBlockMultiStepForm } from '@/src/gallery-block-multi-step-form';
import { galleryBlockOnboardingIllustration } from '@/src/gallery-block-onboarding-illustration';
import { galleryBlockOnboardingSurvey } from '@/src/gallery-block-onboarding-survey';
import { galleryBlockPivotBuilder } from '@/src/gallery-block-pivot-builder';
import { galleryBlockPricingCalculator } from '@/src/gallery-block-pricing-calculator';
import { galleryBlockPriorityBadges } from '@/src/gallery-block-priority-badges';
import { galleryBlockProductDetail } from '@/src/gallery-block-product-detail';
import { galleryBlockProductListing } from '@/src/gallery-block-product-listing';
import { galleryBlockProfilePage } from '@/src/gallery-block-profile-page';
import { galleryBlockProjectBoard } from '@/src/gallery-block-project-board';
import { galleryBlockProjectOverview } from '@/src/gallery-block-project-overview';
import { galleryBlockPromptStudio } from '@/src/gallery-block-prompt-studio';
import { galleryBlockReleaseReadiness } from '@/src/gallery-block-release-readiness';
import { galleryBlockResearchRun } from '@/src/gallery-block-research-run';
import { galleryBlockRevenueExplorer } from '@/src/gallery-block-revenue-explorer';
import { galleryBlockRevenueGlobe } from '@/src/gallery-block-revenue-globe';
import { galleryBlockRolesPermissions } from '@/src/gallery-block-roles-permissions';
import { galleryBlockSearchResults } from '@/src/gallery-block-search-results';
import { galleryBlockSeatManager } from '@/src/gallery-block-seat-manager';
import { galleryBlockSeatMap } from '@/src/gallery-block-seat-map';
import { galleryBlockSecuritySettings } from '@/src/gallery-block-security-settings';
import { galleryBlockSelectionToolbar } from '@/src/gallery-block-selection-toolbar';
import { galleryBlockSemanticZoom } from '@/src/gallery-block-semantic-zoom';
import { galleryBlockSettingsCommand } from '@/src/gallery-block-settings-command';
import { galleryBlockSettingsPage } from '@/src/gallery-block-settings-page';
import { galleryBlockSidebar } from '@/src/gallery-block-sidebar';
import { galleryBlockSmallMultiples } from '@/src/gallery-block-small-multiples';
import { galleryBlockSmartScheduler } from '@/src/gallery-block-smart-scheduler';
import { galleryBlockSpendAlert } from '@/src/gallery-block-spend-alert';
import { galleryBlockSupportConversation } from '@/src/gallery-block-support-conversation';
import { galleryBlockSupportWidget } from '@/src/gallery-block-support-widget';
import { galleryBlockTaskBreakdown } from '@/src/gallery-block-task-breakdown';
import { galleryBlockTeamDirectory } from '@/src/gallery-block-team-directory';
import { galleryBlockTeamMembers } from '@/src/gallery-block-team-members';
import { galleryBlockTwoFactorSetup } from '@/src/gallery-block-two-factor-setup';
import { galleryBlockUptimeStatus } from '@/src/gallery-block-uptime-status';
import { galleryBlockUsageBilling } from '@/src/gallery-block-usage-billing';
import { galleryBlockUsageForecast } from '@/src/gallery-block-usage-forecast';
import { galleryBlockUsagePricing } from '@/src/gallery-block-usage-pricing';
import { galleryBlockWalletCard } from '@/src/gallery-block-wallet-card';
import { galleryBlockWebhookTester } from '@/src/gallery-block-webhook-tester';
import { galleryBlockWebhooks } from '@/src/gallery-block-webhooks';
import { galleryBlockWeekCalendar } from '@/src/gallery-block-week-calendar';

/** The demos of the blocks ported from the Effect gallery. */
export function galleryBlockPorts<M>(h: ThemedH<M>) {
  return {
    ...galleryBlockAccountHealth(h),
    ...galleryBlockActivityFeed(h),
    ...galleryBlockActivityTerrain(h),
    ...galleryBlockAgentApprovals(h),
    ...galleryBlockAgentBuilder(h),
    ...galleryBlockAgentGallery(h),
    ...galleryBlockAgentMemory(h),
    ...galleryBlockAgentOrchestrator(h),
    ...galleryBlockAgentRoutines(h),
    ...galleryBlockAgentRun(h),
    ...galleryBlockAgentTasks(h),
    ...galleryBlockAiAnswer(h),
    ...galleryBlockAiChat(h),
    ...galleryBlockAiComposer(h),
    ...galleryBlockAiFeatureLaunch(h),
    ...galleryBlockAiInlineEdit(h),
    ...galleryBlockAiInsightCard(h),
    ...galleryBlockAiSearchBar(h),
    ...galleryBlockAiSetupWizard(h),
    ...galleryBlockAiSidePanel(h),
    ...galleryBlockApiKeys(h),
    ...galleryBlockAvailabilityPicker(h),
    ...galleryBlockBillingOverview(h),
    ...galleryBlockBudgetVariance(h),
    ...galleryBlockCallInsights(h),
    ...galleryBlockCancelFlow(h),
    ...galleryBlockCartDrawer(h),
    ...galleryBlockCatchUp(h),
    ...galleryBlockCheckoutLive(h),
    ...galleryBlockCheckoutSummary(h),
    ...galleryBlockChoroplethExplorer(h),
    ...galleryBlockCohortRetention(h),
    ...galleryBlockConnectedScatter(h),
    ...galleryBlockCreditTopup(h),
    ...galleryBlockCustomerGalaxy(h),
    ...galleryBlockCycleProgress(h),
    ...galleryBlockDeliveryTracker(h),
    ...galleryBlockDocumentExtract(h),
    ...galleryBlockDomainVerify(h),
    ...galleryBlockEnvVariables(h),
    ...galleryBlockEvalSuite(h),
    ...galleryBlockExplodedView(h),
    ...galleryBlockFeatureVoting(h),
    ...galleryBlockFeedbackBoard(h),
    ...galleryBlockGanttTimeline(h),
    ...galleryBlockGoalTracker(h),
    ...galleryBlockHelpCenter(h),
    ...galleryBlockHorizonChart(h),
    ...galleryBlockInboxTriage(h),
    ...galleryBlockIntegrations(h),
    ...galleryBlockInvitePeople(h),
    ...galleryBlockInvoiceStudio(h),
    ...galleryBlockIssueTracker(h),
    ...galleryBlockJourneyFlow(h),
    ...galleryBlockKanbanBoard(h),
    ...galleryBlockKnowledgeBase(h),
    ...galleryBlockKpiDrilldown(h),
    ...galleryBlockLayoutMorph(h),
    ...galleryBlockLeadScoring(h),
    ...galleryBlockLineReplay(h),
    ...galleryBlockLogin(h),
    ...galleryBlockMagicLink(h),
    ...galleryBlockMarketTerminal(h),
    ...galleryBlockMcpServers(h),
    ...galleryBlockMediaPlayer(h),
    ...galleryBlockMetricExplorer(h),
    ...galleryBlockMetricsDashboard(h),
    ...galleryBlockModelArena(h),
    ...galleryBlockModelPicker(h),
    ...galleryBlockMrrWaterfall(h),
    ...galleryBlockMultiStepForm(h),
    ...galleryBlockOnboardingIllustration(h),
    ...galleryBlockOnboardingSurvey(h),
    ...galleryBlockPivotBuilder(h),
    ...galleryBlockPricingCalculator(h),
    ...galleryBlockPriorityBadges(h),
    ...galleryBlockProductDetail(h),
    ...galleryBlockProductListing(h),
    ...galleryBlockProfilePage(h),
    ...galleryBlockProjectBoard(h),
    ...galleryBlockProjectOverview(h),
    ...galleryBlockPromptStudio(h),
    ...galleryBlockReleaseReadiness(h),
    ...galleryBlockResearchRun(h),
    ...galleryBlockRevenueExplorer(h),
    ...galleryBlockRevenueGlobe(h),
    ...galleryBlockRolesPermissions(h),
    ...galleryBlockSearchResults(h),
    ...galleryBlockSeatManager(h),
    ...galleryBlockSeatMap(h),
    ...galleryBlockSecuritySettings(h),
    ...galleryBlockSelectionToolbar(h),
    ...galleryBlockSemanticZoom(h),
    ...galleryBlockSettingsCommand(h),
    ...galleryBlockSettingsPage(h),
    ...galleryBlockSidebar(h),
    ...galleryBlockSmallMultiples(h),
    ...galleryBlockSmartScheduler(h),
    ...galleryBlockSpendAlert(h),
    ...galleryBlockSupportConversation(h),
    ...galleryBlockSupportWidget(h),
    ...galleryBlockTaskBreakdown(h),
    ...galleryBlockTeamDirectory(h),
    ...galleryBlockTeamMembers(h),
    ...galleryBlockTwoFactorSetup(h),
    ...galleryBlockUptimeStatus(h),
    ...galleryBlockUsageBilling(h),
    ...galleryBlockUsageForecast(h),
    ...galleryBlockUsagePricing(h),
    ...galleryBlockWalletCard(h),
    ...galleryBlockWebhookTester(h),
    ...galleryBlockWebhooks(h),
    ...galleryBlockWeekCalendar(h),
  };
}
