import Charts
import SwiftUI

struct WeightTrendChart: View {
    let points: [SmoothedWeightPoint]
    let textualSummary: String

    var body: some View {
        Chart(points) { point in
            LineMark(
                x: .value("Day", point.dayIndex),
                y: .value("Smoothed weight", point.pounds)
            )
            .foregroundStyle(AppPalette.terracotta)
            .lineStyle(StrokeStyle(lineWidth: 3, lineCap: .round, lineJoin: .round))
            .interpolationMethod(.linear)
            .accessibilityLabel(point.localDay)
            .accessibilityValue("\(point.pounds.formatted(.number.precision(.fractionLength(1)))) pounds")

            if point.id == points.last?.id {
                PointMark(
                    x: .value("Day", point.dayIndex),
                    y: .value("Smoothed weight", point.pounds)
                )
                .symbolSize(64)
                .foregroundStyle(AppPalette.terracotta)
            }
        }
        .chartYAxis {
            AxisMarks(position: .leading) { value in
                AxisGridLine(stroke: StrokeStyle(lineWidth: 0.5))
                    .foregroundStyle(AppPalette.rule)
                AxisValueLabel {
                    if let pounds = value.as(Double.self) {
                        Text(pounds, format: .number.precision(.fractionLength(0)))
                            .font(.caption2.monospacedDigit())
                            .foregroundStyle(AppPalette.secondaryInk)
                    }
                }
            }
        }
        .chartXAxis {
            AxisMarks(values: .automatic(desiredCount: 3)) { value in
                AxisGridLine().foregroundStyle(.clear)
                AxisTick().foregroundStyle(AppPalette.rule)
                AxisValueLabel {
                    if let dayIndex = value.as(Int.self),
                       let point = points.min(by: {
                           abs($0.dayIndex - dayIndex) < abs($1.dayIndex - dayIndex)
                       }) {
                        Text(Self.shortDate(point.localDay))
                            .font(.caption2)
                            .foregroundStyle(AppPalette.secondaryInk)
                    }
                }
            }
        }
        .chartYScale(domain: yDomain)
        .chartPlotStyle { plot in
            plot
                .background(AppPalette.paper)
                .border(AppPalette.rule.opacity(0.7), width: 0.5)
        }
        .frame(minHeight: 210, idealHeight: 230)
        .accessibilityRepresentation {
            VStack {
                Text("Smoothed weight trend")
                    .accessibilityIdentifier("weight-trend-chart")
                Text(textualSummary)
                    .accessibilityIdentifier("weight-trend-chart-summary")
            }
        }
    }

    private var yDomain: ClosedRange<Double> {
        guard let first = points.first else { return 0...1 }
        var lower = first.pounds
        var upper = first.pounds
        for point in points.dropFirst() {
            lower = min(lower, point.pounds)
            upper = max(upper, point.pounds)
        }
        let padding = max(1, (upper - lower) * 0.25)
        return (lower - padding)...(upper + padding)
    }

    private static func shortDate(_ localDay: String) -> String {
        let parts = localDay.split(separator: "-")
        guard parts.count == 3,
              let month = Int(parts[1]),
              let day = Int(parts[2]) else { return localDay }
        return "\(month)/\(day)"
    }
}
