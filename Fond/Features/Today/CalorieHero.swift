import SwiftUI

/// The centrepiece of Today: a ring, a large number, and the three macro bars.
///
/// Two taps live here and must not collide — the numeral flips how the number
/// reads, the card opens the detail screen.
struct CalorieHero: View {
    let balance: CalorieBalance
    let mode: HeroMode
    let consumed: Double
    let target: Double?
    let macroSummary: MacroSummary
    let proteinTarget: ProteinTarget?
    let onToggleMode: () -> Void
    let onOpenDetail: () -> Void

    private var isOverTarget: Bool {
        if case .over = balance { return true }
        return false
    }

    var body: some View {
        FondCard(surface: .raised, radius: FondMetrics.Radius.sheet, padding: FondMetrics.Space.gutter, isOverTarget: isOverTarget) {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step16) {
                header
                bodyRow
                macros
            }
        }
        .contentShape(Rectangle())
        .onTapGesture(perform: onOpenDetail)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("today-hero")
    }

    // MARK: - Header

    private var header: some View {
        HStack {
            MicroLabel(
                headerLabel,
                color: isOverTarget ? FondColor.State.needsCare : FondColor.textTertiary
            )
            Spacer(minLength: FondMetrics.Space.step8)
            Button(action: onOpenDetail) {
                HStack(spacing: FondMetrics.Space.step4) {
                    if let target {
                        MicroLabel("Target \(Self.whole(target))")
                    } else {
                        MicroLabel("Details")
                    }
                    Image(systemName: "chevron.right")
                        .font(.system(size: 11, weight: .semibold))
                }
                .foregroundStyle(FondColor.textTertiary)
                .frame(minHeight: FondMetrics.minimumTapTarget)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Open calorie details")
            .accessibilityIdentifier("today-hero-detail")
        }
    }

    private var headerLabel: String {
        switch balance {
        case .over: "Over target"
        case .remaining, .unknown: mode == .remaining ? "Remaining today" : "Eaten today"
        }
    }

    // MARK: - Body

    private var bodyRow: some View {
        HStack(alignment: .center, spacing: FondMetrics.Space.step16) {
            CalorieRing(consumed: consumed, target: target ?? 0)
            numerals
            Spacer(minLength: 0)
        }
    }

    private var numerals: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: FondMetrics.Space.step4) {
                Text(Self.whole(heroValue))
                    .fondType(FondTypography.metric())
                    .foregroundStyle(isOverTarget ? FondColor.State.needsCareText : FondColor.textPrimary)
                Text(unitLabel)
                    .fondType(FondTypography.unit(forNumeralSize: 44))
                    .foregroundStyle(FondColor.textSecondary)
            }

            if let subline {
                Text(subline)
                    .fondType(FondTypography.metadata(size: 13.5))
                    .foregroundStyle(FondColor.textTertiary)
            }

            MicroLabel("Tap to switch")
                .padding(.top, 2)
        }
        .contentShape(Rectangle())
        // The numeral owns its own tap so flipping the mode does not also open
        // the detail screen behind it.
        .onTapGesture(perform: onToggleMode)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityValue)
        .accessibilityHint("Double tap to switch between remaining and eaten")
        .accessibilityAddTraits(.isButton)
        .accessibilityIdentifier("today-hero-numeral")
    }

    private var heroValue: Double {
        switch balance {
        case .over(let kcal): kcal
        case .remaining(let kcal): mode == .remaining ? kcal : consumed
        case .unknown: consumed
        }
    }

    private var unitLabel: String {
        switch balance {
        case .over: "kcal over"
        case .remaining: mode == .remaining ? "kcal left" : "kcal eaten"
        case .unknown: "kcal eaten"
        }
    }

    /// `1,340 of 2,500 · 54%` — the percentage is deliberately uncapped.
    private var subline: String? {
        guard let target, target > 0 else { return nil }
        let percent = (consumed / target * 100).rounded()
        return "\(Self.whole(consumed)) of \(Self.whole(target)) · \(Self.whole(percent))%"
    }

    private var accessibilityValue: String {
        switch balance {
        case .remaining(let kcal):
            "\(Self.whole(kcal)) calories left today. \(subline ?? "")"
        case .over(let kcal):
            "\(Self.whole(kcal)) calories over target today. \(subline ?? "")"
        case .unknown:
            "\(Self.whole(consumed)) calories eaten today."
        }
    }

    // MARK: - Macros

    private var macros: some View {
        HStack(alignment: .top, spacing: FondMetrics.Space.step12) {
            macroColumn("Pro", macroSummary.protein, target: proteinTarget?.range.preferredGrams, channel: FondColor.Macro.protein)
            macroColumn("Carb", macroSummary.carbohydrate, target: nil, channel: FondColor.Macro.carbohydrate)
            macroColumn("Fat", macroSummary.fat, target: nil, channel: FondColor.Macro.fat)
        }
    }

    private func macroColumn(
        _ label: String,
        _ amount: MacroAmount,
        target: Double?,
        channel: Color
    ) -> some View {
        let value = amount.knownGrams ?? 0
        let bar = MacroBar(value: value, target: target ?? 0, channel: channel)

        return VStack(alignment: .leading, spacing: 5) {
            MicroLabel(label)
            HStack(spacing: 1) {
                Text(Self.whole(value))
                    .fondType(FondTypography.value(size: 13))
                    .foregroundStyle(bar.isOverTarget ? FondColor.State.needsCareText : FondColor.textPrimary)
                if let target {
                    Text("/\(Self.whole(target))g")
                        .fondType(FondTypography.metadata(size: 12.5))
                        .foregroundStyle(FondColor.textTertiary)
                } else {
                    Text("g")
                        .fondType(FondTypography.metadata(size: 12.5))
                        .foregroundStyle(FondColor.textTertiary)
                }
            }
            bar
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("\(label), \(Self.whole(value)) grams")
        .accessibilityIdentifier("today-macro-\(label.lowercased())")
    }

    private static func whole(_ value: Double) -> String {
        value.rounded().formatted(.number.precision(.fractionLength(0)))
    }
}
