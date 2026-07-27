import SwiftUI
import UIKit

/// One point on a scrubbable series.
struct ScrubPoint: Identifiable, Equatable, Sendable {
    let id: Int
    let occurredAt: Date
    let value: Double
}

/// A cumulative area chart the finger can scrub.
///
/// Scrubbing tracks the finger with no easing — the design is explicit that
/// direct manipulation must feel physical, and any animation here reads as lag.
/// The readout lives in the caller's header rather than in a tooltip over the
/// curve, so the number never covers the shape it describes.
struct ScrubChart: View {
    let points: [ScrubPoint]
    @Binding var scrubIndex: Int?

    private let markerRadius: CGFloat = 5.5

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            ZStack(alignment: .topLeading) {
                gridlines(in: size)

                if points.count >= 2 {
                    area(in: size)
                    line(in: size)
                    marker(in: size)
                }
            }
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { value in scrub(to: value.location.x, width: size.width) }
                    .onEnded { _ in }
            )
        }
        .frame(height: 160)
        .accessibilityElement()
        .accessibilityLabel("Cumulative energy through the day")
        .accessibilityValue(accessibilitySummary)
    }

    // MARK: - Geometry

    private var maximum: Double {
        max(points.map(\.value).max() ?? 1, 1)
    }

    private func position(_ index: Int, in size: CGSize) -> CGPoint {
        guard points.count > 1 else { return CGPoint(x: 0, y: size.height) }
        let horizontal = size.width * CGFloat(index) / CGFloat(points.count - 1)
        let vertical = size.height * (1 - CGFloat(points[index].value / maximum))
        return CGPoint(x: horizontal, y: vertical)
    }

    private func gridlines(in size: CGSize) -> some View {
        VStack(spacing: 0) {
            ForEach(0..<3, id: \.self) { index in
                Rectangle()
                    .fill(FondColor.hairline)
                    .frame(height: 1)
                if index < 2 { Spacer() }
            }
        }
        .frame(height: size.height)
        .accessibilityHidden(true)
    }

    private func line(in size: CGSize) -> some View {
        Path { path in
            path.move(to: position(0, in: size))
            for index in points.indices.dropFirst() {
                path.addLine(to: position(index, in: size))
            }
        }
        .stroke(
            LinearGradient(
                colors: [FondColor.State.optimal, FondColor.State.good, FondColor.brass],
                startPoint: .leading,
                endPoint: .trailing
            ),
            style: StrokeStyle(lineWidth: 3, lineCap: .round, lineJoin: .round)
        )
    }

    private func area(in size: CGSize) -> some View {
        Path { path in
            path.move(to: CGPoint(x: 0, y: size.height))
            for index in points.indices {
                path.addLine(to: position(index, in: size))
            }
            path.addLine(to: CGPoint(x: size.width, y: size.height))
            path.closeSubpath()
        }
        .fill(
            LinearGradient(
                colors: [FondColor.brass.opacity(0.2), FondColor.brass.opacity(0)],
                startPoint: .top,
                endPoint: .bottom
            )
        )
    }

    @ViewBuilder
    private func marker(in size: CGSize) -> some View {
        if let index = scrubIndex, points.indices.contains(index) {
            let point = position(index, in: size)
            Rectangle()
                .fill(FondColor.textPrimary.opacity(0.5))
                .frame(width: 1, height: size.height)
                .position(x: point.x, y: size.height / 2)
            Circle()
                .fill(FondColor.surface)
                .stroke(FondColor.textPrimary, lineWidth: 3)
                .frame(width: markerRadius * 2, height: markerRadius * 2)
                .position(point)
        }
    }

    // MARK: - Scrubbing

    /// Snaps to the nearest data point and clamps at both ends, so dragging past
    /// the edge holds the last reading rather than reading out of bounds.
    private func scrub(to locationX: CGFloat, width: CGFloat) {
        guard points.count > 1, width > 0 else { return }
        let fraction = min(max(locationX / width, 0), 1)
        let index = Int((fraction * CGFloat(points.count - 1)).rounded())
        guard index != scrubIndex else { return }
        scrubIndex = min(max(index, 0), points.count - 1)
        UISelectionFeedbackGenerator().selectionChanged()
    }

    private var accessibilitySummary: String {
        guard let last = points.last else { return "No entries yet." }
        let total = last.value.rounded().formatted(.number.precision(.fractionLength(0)))
        return "\(points.count - 1) entries totalling \(total) calories."
    }
}
