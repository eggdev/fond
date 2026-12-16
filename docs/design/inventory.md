# Component inventory

Every module in `packages/design-system/ui/web/`, grouped by kind. The [chooser](./components.md) says which one a job takes. Only the interaction studies (`ix-*`) are template inventory, outside the system. Every other group is in the system, the blocks too.

**Core**, documented in the topic files:

```text
accordion alert alert-dialog aspect-ratio avatar avatar-group badge breadcrumb button
button-group card checkbox checkbox-group collapsible combobox command command-search
context-menu copy-button data-grid data-table dialog drawer dropdown-menu empty empty-state
field form heading hover-card icon icon-button input input-group input-otp item kbd label list
loading-state menu menubar mega-menu multi-select native-select navigation-menu notification
number-input pagination password-input popover progress radio-group records-table filter-table
screen scroll-area search-input section-header select separator sheet sidebar sidebar-nav
skeleton slider sonner spinner stat-card status-indicator steps swipe-row switch table tabs tabs-subtle
code-tabs tag-input text text-area textarea text-field timeline toast toaster toggle
toggle-group tooltip typography workspace
```

`accordion` and `collapsible` show and hide a section: `collapsible` for one, `accordion` for a set. `accordion` puts each trigger in a heading of `headingLevel`: 3 by default, 2 under a page title, on web only. A trigger's `meta` shows a short note before the chevron, such as `3 files`. `scroll-area` scrolls a fixed box. `command` and `command-search` build a command palette: open it with `commandDialog`.

**Specialty inputs and data**:

```text
calendar date-picker date-range-picker time-picker event-calendar wheel-picker phone-input
file-input input-copy inline-edit rating filter-builder comparison-table diff-table file-diff
code-block kanban pipeline-board gantt-chart onboarding-stepper resizable carousel scroll-fade-list
color-swatch icon-tile icon-stack
```

**Charts**:

```text
area-chart bar-chart line-chart pie-chart radar-chart radial-chart ring-chart scatter-chart
composed-chart candlestick-chart choropleth-chart funnel-chart gauge-chart heatmap-chart
sankey-chart sparkline-chart sunburst-chart stat-flow-chart live-line-chart liveline
chart-chrome shadcn-chart-showcase advanced-bar-chart advanced-line-annotation
advanced-line-overlay advanced-pie-center advanced-pie-chart advanced-pie-legend
advanced-radar-chart advanced-series-chart studio-member-chart studio-payments-chart
studio-plan-donut
```

**AI and agent surfaces**:

```text
agent-chat ai-agent-input advanced-model-selector aicss-code-block aicss-data-table
aicss-streaming-text approval-card context-cards fine-tune-card image-generation
inline-citations insight-cards recommendation-card streaming-code streaming-text task-list
task-rows text-response thinking-indicator thinking-reasoning thinking-state thinking-steps
thinking-trace tool-chips web-search logo-trace-loader
```

**Novelty**:

```text
animated-signature apple-hello cursor github-stars gooey-dropdown holo-sticker
magnetic-drop-zone orbs rolling-number scramble-text shimmering-text slide-to-unlock text-flip
```

**Interaction studies**, template inventory outside the system:

```text
ix-accordion ix-blur-up-image ix-collapsible-banner ix-command-palette ix-context-menu
ix-drawer ix-dropdown ix-expanding-search ix-filter-grid ix-floating-label ix-hide-on-scroll
ix-icon-morph ix-inline-validation ix-lightbox ix-like-burst ix-live-activity
ix-loading-button ix-load-more ix-logo-marquee ix-modal ix-new-items-pill ix-otp-input
ix-pagination ix-password-strength ix-poll-results ix-popover ix-presence-avatars
ix-progress-bar ix-reading-progress ix-reorder-list ix-scroll-spy ix-segmented-control
ix-show-more ix-signature-pad ix-skeleton-swap ix-slider-detents ix-snap-carousel
ix-sortable-table ix-sticky-header ix-streaming-text ix-swipe-deck ix-tabs ix-tag-input
ix-task-steps ix-text-reveal ix-tooltip-group ix-tree-view ix-typing-indicator ix-value-flash
ix-wizard-steps
```

**Blocks**, in the system: the 114 `block-*` modules. [Layout](./layout-and-shell.md#blocks) names the ones to read first for each kind of screen. List them all with `ls packages/design-system/ui/web/block-*.ts`.
