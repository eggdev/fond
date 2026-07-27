enum WeightTrend {
    static func fit(_ points: [WeightPoint]) -> WeightTrendResult {
        guard points.allSatisfy({ $0.pounds.isFinite && $0.pounds > 0 }) else {
            return .insufficientEvidence
        }

        let dailyPoints = Dictionary(grouping: points, by: \.dayIndex)
            .map { dayIndex, measurements in
                DailyWeight(
                    dayIndex: dayIndex,
                    pounds: median(measurements.map(\.pounds))
                )
            }
            .sorted { $0.dayIndex < $1.dayIndex }

        guard dailyPoints.count >= 3 else {
            return WeightTrendResult(
                weeklyChangePounds: .nan,
                medianWeightPounds: dailyPoints.isEmpty
                    ? .nan
                    : median(dailyPoints.map(\.pounds)),
                medianAbsoluteResidualPounds: .nan,
                eligible: false
            )
        }

        var slopes: [Double] = []
        slopes.reserveCapacity(dailyPoints.count * (dailyPoints.count - 1) / 2)
        for firstIndex in dailyPoints.indices {
            for secondIndex in dailyPoints.index(after: firstIndex)..<dailyPoints.endIndex {
                let first = dailyPoints[firstIndex]
                let second = dailyPoints[secondIndex]
                slopes.append(
                    (second.pounds - first.pounds)
                        / Double(second.dayIndex - first.dayIndex)
                )
            }
        }

        let dailySlope = median(slopes)
        let intercept = median(dailyPoints.map {
            $0.pounds - dailySlope * Double($0.dayIndex)
        })
        let residual = median(dailyPoints.map {
            abs($0.pounds - (intercept + dailySlope * Double($0.dayIndex)))
        })
        let medianWeight = median(dailyPoints.map(\.pounds))
        let span = dailyPoints[dailyPoints.count - 1].dayIndex - dailyPoints[0].dayIndex
        let maximumGap = zip(dailyPoints, dailyPoints.dropFirst())
            .map { $1.dayIndex - $0.dayIndex }
            .max() ?? 0
        let eligible = span >= 14
            && maximumGap <= 7
            && residual <= medianWeight * 0.015

        return WeightTrendResult(
            weeklyChangePounds: dailySlope * 7,
            medianWeightPounds: medianWeight,
            medianAbsoluteResidualPounds: residual,
            eligible: eligible
        )
    }

    private static func median(_ values: [Double]) -> Double {
        precondition(!values.isEmpty)
        let sorted = values.sorted()
        let middle = sorted.count / 2
        if sorted.count.isMultiple(of: 2) {
            return (sorted[middle - 1] + sorted[middle]) / 2
        }
        return sorted[middle]
    }
}

private struct DailyWeight {
    let dayIndex: Int
    let pounds: Double
}

private extension WeightTrendResult {
    static let insufficientEvidence = WeightTrendResult(
        weeklyChangePounds: .nan,
        medianWeightPounds: .nan,
        medianAbsoluteResidualPounds: .nan,
        eligible: false
    )
}
