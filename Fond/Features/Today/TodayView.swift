import SwiftUI

/// Today: what the day looks like, and what is left of it.
///
/// Order follows the design — date rail, adaptive statement, calorie hero,
/// recorded workout, logged meals. The rail is pinned outside the scroll view
/// because it decides what everything below it is showing.
struct TodayView: View {
    @Bindable var model: TodayViewModel
    let quickLogModel: QuickLogViewModel
    @Binding var showsEnergyDetail: Bool
    let quickLogNavigationIntent: QuickLogNavigationIntent?
    let onChromeScrollStateChange: (QuickLogScrollState) -> Void
    let onUserScrollEnded: () -> Void
    let onExplicitNavigation: () -> Void
    let onTodayRootChange: (Bool) -> Void
    let onQuickLogNavigationReady: (QuickLogNavigationIntent) -> Void
    let editMeal: (Meal) -> Void

    @State private var acknowledgedDays: Set<String> = []
    @State private var mealPendingDeletion: Meal?
    @State private var scrollState = QuickLogScrollState.top
    @State private var hasUserScrollSession = false

    private var todayLocalDay: String { LocalDay.identifier() }

    var body: some View {
        VStack(spacing: 0) {
            DateRail(
                selectedDay: model.localDay,
                todayLocalDay: todayLocalDay,
                summaries: model.daySummaries,
                daysBack: railDaysBack,
                daysForward: 3,
                onSelect: { day in
                    onExplicitNavigation()
                    Task { await model.select(day: day, todayLocalDay: todayLocalDay) }
                },
                onReachedStart: {
                    let expandedDaysBack = min(
                        railDaysBack + 30,
                        Self.maximumRailDaysBack
                    )
                    guard expandedDaysBack != railDaysBack else { return }
                    railDaysBack = expandedDaysBack
                    Task {
                        await model.loadRail(
                            around: todayLocalDay,
                            daysBack: expandedDaysBack
                        )
                    }
                }
            )

            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                        Color.clear
                            .frame(height: 0)
                            .id(Self.topAnchorID)
                            .accessibilityHidden(true)

                        adaptiveStatement
                        hero

                        if let target = model.target {
                            FondCard {
                                TargetExplanationView(
                                    target: target,
                                    lastCalibration: model.lastCalibrationDecision
                                )
                            }
                        }

                        if !model.recordedWorkouts.isEmpty {
                            RecordedWorkoutCard(workouts: model.recordedWorkouts)
                        }

                        LoggedEntriesList(
                            entries: model.ledgerEntries,
                            totalCalories: model.confirmedCalories,
                            quickLogModel: quickLogModel,
                            onEdit: editMeal,
                            onDelete: { mealPendingDeletion = $0 }
                        )

                        dayCompletionRow

                        if let errorMessage = model.errorMessage {
                            Text(errorMessage)
                                .fondType(FondTypography.metadata())
                                .foregroundStyle(FondColor.State.needsCare)
                                .accessibilityIdentifier("today-error")
                        }
                    }
                    .padding(.horizontal, FondMetrics.Space.gutter)
                    .padding(.top, FondMetrics.Space.step16)
                    .padding(.bottom, FondMetrics.Space.step16)
                }
                .scrollDismissesKeyboard(.interactively)
                .accessibilityIdentifier("today-scroll")
                .onScrollGeometryChange(for: Double.self) { geometry in
                    max(0, Double(geometry.contentOffset.y + geometry.contentInsets.top))
                } action: { _, newDistance in
                    updateScrollState(
                        topDistance: newDistance,
                        isUserScrolling: hasUserScrollSession
                    )
                }
                .onScrollPhaseChange { oldPhase, newPhase, context in
                    if newPhase == .interacting {
                        hasUserScrollSession = true
                    }
                    let distance = max(
                        0,
                        Double(context.geometry.contentOffset.y + context.geometry.contentInsets.top)
                    )
                    updateScrollState(
                        topDistance: distance,
                        isUserScrolling: hasUserScrollSession || oldPhase == .interacting
                    )
                    if newPhase == .idle {
                        let endedUserScroll = hasUserScrollSession
                        hasUserScrollSession = false
                        if endedUserScroll {
                            onUserScrollEnded()
                        }
                    }
                }
                .task(id: quickLogNavigationIntent?.generation) {
                    guard let intent = quickLogNavigationIntent else { return }
                    hasUserScrollSession = false
                    showsEnergyDetail = false
                    onTodayRootChange(true)
                    await model.select(day: todayLocalDay, todayLocalDay: todayLocalDay)
                    guard !Task.isCancelled,
                          quickLogNavigationIntent?.generation == intent.generation else { return }
                    await Task.yield()
                    hasUserScrollSession = false
                    proxy.scrollTo(Self.topAnchorID, anchor: .top)
                    await Task.yield()
                    guard !Task.isCancelled,
                          quickLogNavigationIntent?.generation == intent.generation else { return }
                    scrollState = .top
                    onChromeScrollStateChange(.top)
                    onQuickLogNavigationReady(intent)
                }
            }
        }
        .background(FondColor.canvas.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .task {
            model.restoreHeroMode()
            onTodayRootChange(!showsEnergyDetail)
            onChromeScrollStateChange(scrollState)
            await model.start()
            await model.loadRail(around: model.localDay, daysBack: railDaysBack)
            await model.loadWorkouts()
        }
        .onChange(of: model.localDay) { _, localDay in
            Task {
                await model.loadWorkouts()
                if localDay == todayLocalDay {
                    await model.loadRail(around: todayLocalDay, daysBack: railDaysBack)
                }
            }
        }
        .onChange(of: showsEnergyDetail) { _, showsDetail in
            onTodayRootChange(!showsDetail)
            if showsDetail {
                onExplicitNavigation()
            }
        }
        .navigationDestination(isPresented: $showsEnergyDetail) {
            EnergyDetailView(
                meals: model.meals,
                target: model.target?.targetKcal,
                localDay: model.localDay
            )
        }
        .alert(
            "Delete this meal?",
            isPresented: deletionIsPresented,
            presenting: mealPendingDeletion
        ) { meal in
            Button("Delete", role: .destructive) {
                Task { await delete(meal) }
            }
            Button("Cancel", role: .cancel) { mealPendingDeletion = nil }
        } message: { meal in
            Text("\(meal.items.first?.name ?? "This meal") will be removed from this day.")
        }
    }

    @State private var railDaysBack = 45
    /// Roughly two years. The rail pages backwards on demand, but not forever —
    /// past this the query and the accessibility tree both stop being cheap.
    private static let maximumRailDaysBack = 730

    private static let topAnchorID = "today-scroll-top"

    private func updateScrollState(topDistance: Double, isUserScrolling: Bool) {
        let resolved = QuickLogScrollHysteresis.resolve(
            current: scrollState,
            topDistance: topDistance,
            isUserScrolling: isUserScrolling
        )
        guard resolved != scrollState else { return }
        scrollState = resolved
        onChromeScrollStateChange(resolved)
    }

    // MARK: - Sections

    /// Every coach message, not just the first.
    ///
    /// The engine emits several at once — a provisional target, a sleep note, a
    /// calibration count — and each is a distinct thing the person needs to see.
    /// The leading one takes the full adaptive treatment; the rest read as quiet
    /// lines beneath it.
    @ViewBuilder
    private var adaptiveStatement: some View {
        if let messages = model.coachGuidance?.messages, !messages.isEmpty {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
                ForEach(Array(messages.enumerated()), id: \.element.code) { index, message in
                    AdaptiveStatementCard(
                        title: guidanceTitle(for: message),
                        message: guidanceBody(for: message),
                        isAcknowledged: index > 0 || acknowledgedDays.contains(model.localDay),
                        onAccept: { acknowledge() },
                        onRevert: { acknowledge() }
                    )
                    .accessibilityIdentifier("today-guidance-\(message.code.rawValue)")
                }
            }
        }
    }

    private var hero: some View {
        CalorieHero(
            balance: model.calorieBalance,
            mode: model.heroMode,
            consumed: model.confirmedCalories,
            target: model.target?.targetKcal,
            macroSummary: model.macroSummary,
            proteinTarget: model.proteinTarget,
            onToggleMode: { model.toggleHeroMode() },
            onOpenDetail: { showsEnergyDetail = true }
        )
        .accessibilityIdentifier("today-target")
    }

    /// Marking a day complete is what feeds calibration. It moved here from the
    /// History screen and must stay reachable for any day the rail can select.
    private var dayCompletionRow: some View {
        Button {
            Task { await model.setSelectedDayComplete(!model.isComplete) }
        } label: {
            HStack {
                Image(systemName: model.isComplete ? "checkmark.circle.fill" : "circle")
                    .foregroundStyle(model.isComplete ? FondColor.State.optimal : FondColor.textTertiary)
                VStack(alignment: .leading, spacing: 2) {
                    Text(model.isComplete ? "Counted in calibration" : "Mark this day complete")
                        .fondType(FondTypography.rowTitle())
                        .foregroundStyle(FondColor.textPrimary)
                    Text(model.isComplete
                        ? "Tap again if this day is missing anything."
                        : "Only complete days teach Fond’s calibration.")
                        .fondType(FondTypography.metadata())
                        .foregroundStyle(FondColor.textTertiary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 0)
            }
            .padding(FondMetrics.Space.step16)
            .frame(minHeight: FondMetrics.minimumTapTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .background(FondColor.surface)
        .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.card, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: FondMetrics.Radius.card, style: .continuous)
                .stroke(FondColor.border, lineWidth: 1)
        }
        .accessibilityLabel(model.isComplete ? "Mark day incomplete" : "Mark day complete")
        .accessibilityIdentifier("today-complete-\(model.localDay)")
    }

    // MARK: - Actions

    private var deletionIsPresented: Binding<Bool> {
        Binding(
            get: { mealPendingDeletion != nil },
            set: { if !$0 { mealPendingDeletion = nil } }
        )
    }

    private func delete(_ meal: Meal) async {
        await model.deleteMeal(id: meal.id)
        mealPendingDeletion = nil
    }

    private func acknowledge() {
        withAnimation(FondMotion.state) {
            _ = acknowledgedDays.insert(model.localDay)
        }
    }

    // MARK: - Coach copy

    private func guidanceTitle(for message: CoachMessage) -> String {
        switch message.code {
        case .onTrack:
            "Your day is in view."
        case .expectMoreHunger:
            "Sleep was shorter than your recent baseline."
        case .targetProvisional:
            "Your target is still learning."
        case .insufficientTracking:
            "Complete days make calibration possible."
        case .targetAdjusted:
            "Your latest review is reflected here."
        case .bodyCompositionProgress:
            "The scale is only one part of progress."
        }
    }

    private func guidanceBody(for message: CoachMessage) -> String {
        switch message.code {
        case .onTrack:
            let logged = kcalFact(.caloriesLogged, in: message)
            let target = kcalFact(.targetCalories, in: message)
            return "\(logged) of \(target) is logged. Use the remaining number as context, not a command."
        case .expectMoreHunger:
            let sleep = hourFact(.sleepHours, in: message)
            let baseline = hourFact(.sleepBaselineHours, in: message)
            return "You logged \(sleep) of sleep versus a recent \(baseline) baseline. "
                + "This changes coaching context, never today’s target."
        case .targetProvisional:
            return "Today’s \(kcalFact(.targetCalories, in: message)) target is provisional "
                + "while your evidence builds."
        case .insufficientTracking:
            let completeDays = fact(.completeDays, in: message)?
                .formatted(.number.precision(.fractionLength(0))) ?? "Not recorded"
            return "\(completeDays) complete days are recorded. Fond waits for 14 before calibrating."
        case .targetAdjusted:
            return "An eligible weekly review set today’s target to \(kcalFact(.targetCalories, in: message))."
        case .bodyCompositionProgress:
            return "Your weight is above your chosen range while recent body-composition readings "
                + "moved favorably. Fond keeps your range unchanged and treats both signals as context."
        }
    }

    private func fact(_ key: CoachFactKey, in message: CoachMessage) -> Double? {
        message.facts.first { $0.key == key }?.value
    }

    private func kcalFact(_ key: CoachFactKey, in message: CoachMessage) -> String {
        guard let value = fact(key, in: message) else { return "Not recorded" }
        return "\(value.formatted(.number.precision(.fractionLength(0)))) kcal"
    }

    private func hourFact(_ key: CoachFactKey, in message: CoachMessage) -> String {
        guard let value = fact(key, in: message) else { return "Not recorded" }
        return "\(value.formatted(.number.precision(.fractionLength(0...1)))) hours"
    }
}
