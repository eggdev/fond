import SwiftUI

/// The pinned strip of days above Today's scroll view.
///
/// Fixed rather than scrolling with the content: it is the control that decides
/// what the rest of the screen is showing, so it stays reachable.
struct DateRail: View {
    let selectedDay: String
    let todayLocalDay: String
    let summaries: [DaySummary]
    var calendar: Calendar = .current
    /// How far back the rail can be scanned before it asks for another page.
    var daysBack: Int
    var daysForward: Int
    let onSelect: (String) -> Void
    let onReachedStart: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            header
            cells
        }
        .padding(.horizontal, 14)
        .padding(.bottom, FondMetrics.Space.step12)
        .background(FondColor.canvas)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(FondColor.border)
                .frame(height: 1)
                .accessibilityHidden(true)
        }
    }

    // MARK: - Header

    private var header: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(headingText)
                .fondType(FondTypography.sectionHeading(size: 17))
                .foregroundStyle(FondColor.textPrimary)
                .accessibilityIdentifier("date-rail-heading")
            Spacer(minLength: FondMetrics.Space.step8)
            MicroLabel(badge.text, color: badge.color)
                .accessibilityIdentifier("date-rail-badge")
        }
        .padding(.horizontal, FondMetrics.Space.step4)
    }

    private var headingText: String {
        guard let date = LocalDay.date(for: selectedDay, calendar: calendar) else { return selectedDay }
        return date.formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated))
    }

    /// Whether the selected day is in the past, live, or still to come.
    var badge: (text: String, color: Color) {
        if selectedDay == todayLocalDay {
            ("Today", FondColor.brass)
        } else if selectedDay < todayLocalDay {
            ("History", FondColor.textTertiary)
        } else {
            ("Planned", FondColor.textTertiary)
        }
    }

    // MARK: - Cells

    private var cells: some View {
        ScrollViewReader { proxy in
            ScrollView(.horizontal, showsIndicators: false) {
                LazyHStack(spacing: 5) {
                    ForEach(days, id: \.self) { day in
                        cell(day)
                            .id(day)
                            .onAppear {
                                // Only paginate in response to a real drag, and
                                // only once per drag. Extending on plain
                                // appearance recurses: a wider window renders a
                                // new first cell, which appears, which extends
                                // again — the rail grows until the accessibility
                                // tree is too large to query.
                                guard day == days.first, hasDragged else { return }
                                hasDragged = false
                                onReachedStart()
                            }
                    }
                }
                .padding(.horizontal, FondMetrics.Space.step4)
                .scrollTargetLayout()
            }
            // Without an explicit height the strip expands to fill whatever the
            // parent offers and swallows the top of the screen.
            .frame(height: Self.cellHeight)
            // The recent end is where the rail is useful, and anchoring beats
            // scrolling on appear: the lazy stack has not built the target cell
            // yet when `onAppear` fires, so a programmatic scroll silently no-ops.
            .defaultScrollAnchor(.trailing)
            .onScrollPhaseChange { _, phase in
                if phase == .interacting { hasDragged = true }
            }
            .onChange(of: selectedDay) { _, day in
                withAnimation(FondMotion.state) { proxy.scrollTo(day, anchor: .center) }
            }
        }
    }

    private static let cellHeight: CGFloat = 62

    @State private var hasDragged = false

    /// Every day in the rail's window, oldest first.
    var days: [String] {
        guard let anchor = LocalDay.date(for: todayLocalDay, calendar: calendar) else { return [] }
        return (-daysBack...daysForward).compactMap { offset in
            calendar.date(byAdding: .day, value: offset, to: anchor)
                .map { LocalDay.identifier(for: $0, calendar: calendar) }
        }
    }

    private func cell(_ day: String) -> some View {
        let isSelected = day == selectedDay
        let isFuture = day > todayLocalDay
        let summary = summaries.first { $0.localDay == day }

        return Button {
            onSelect(day)
        } label: {
            VStack(spacing: 4) {
                Text(weekdayLetter(day))
                    .fondType(FondTypography.microLabel())
                    .foregroundStyle(isSelected ? FondColor.brass : FondColor.textTertiary)
                Text(dayNumber(day))
                    .fondType(FondTypography.value(size: 15))
                    .foregroundStyle(isSelected ? FondColor.textPrimary : FondColor.textSecondary)
                Circle()
                    .fill(dotColor(summary: summary, isFuture: isFuture))
                    .frame(width: 5, height: 5)
            }
            .frame(width: 44)
            .frame(minHeight: FondMetrics.minimumTapTarget)
            .padding(.vertical, FondMetrics.Space.step4)
            .background(isSelected ? FondColor.hairline : .clear)
            .clipShape(Capsule())
            .overlay {
                Capsule().stroke(isSelected ? FondColor.brass : .clear, lineWidth: 1)
            }
            .opacity(isFuture ? 0.45 : 1)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(accessibilityLabel(day, summary: summary))
        .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
        .accessibilityIdentifier("date-rail-day-\(day)")
    }

    /// The dot encodes whether anything was logged, not how well the day went —
    /// a day is a record, and the rail does not grade it.
    private func dotColor(summary: DaySummary?, isFuture: Bool) -> Color {
        guard !isFuture else { return .clear }
        guard let summary,
              summary.entryCount > 0 || summary.unresolvedQuickLogCount > 0 else {
            return FondColor.hairline
        }
        guard summary.entryCount > 0 else { return FondColor.brass }
        return summary.isComplete ? FondColor.State.optimal : FondColor.brass
    }

    private func weekdayLetter(_ day: String) -> String {
        guard let date = LocalDay.date(for: day, calendar: calendar) else { return "" }
        return String(date.formatted(.dateTime.weekday(.narrow)).prefix(1))
    }

    private func dayNumber(_ day: String) -> String {
        String(day.suffix(2))
    }

    private func accessibilityLabel(_ day: String, summary: DaySummary?) -> String {
        guard let date = LocalDay.date(for: day, calendar: calendar) else { return day }
        let formatted = date.formatted(.dateTime.weekday(.wide).day().month(.wide))
        guard let summary,
              summary.entryCount > 0 || summary.unresolvedQuickLogCount > 0 else {
            return "\(formatted). Nothing logged."
        }
        let unresolved = summary.unresolvedQuickLogCount == 0
            ? ""
            : " \(summary.unresolvedQuickLogCount) analyzing."
        guard summary.entryCount > 0 else {
            return "\(formatted).\(unresolved)"
        }
        let kcal = summary.confirmedCalories.rounded().formatted(.number.precision(.fractionLength(0)))
        return "\(formatted). \(summary.entryCount) entries, \(kcal) calories.\(unresolved)"
    }
}
