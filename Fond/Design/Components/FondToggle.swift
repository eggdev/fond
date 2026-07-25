import SwiftUI

/// The brass pill toggle: a 44x27 track with a 21pt knob.
///
/// Implemented as a `ToggleStyle` over a real `Toggle` rather than as a tappable
/// shape, so it inherits switch semantics, the on/off accessibility value, and
/// keyboard and Switch Control handling instead of announcing itself as a button.
struct FondToggleStyle: ToggleStyle {
    private let trackWidth: CGFloat = 44
    private let trackHeight: CGFloat = 27
    private let knobSize: CGFloat = 21

    func makeBody(configuration: Configuration) -> some View {
        HStack {
            configuration.label
            Spacer(minLength: FondMetrics.Space.step12)
            track(isOn: configuration.isOn)
        }
        .contentShape(Rectangle())
        .frame(minHeight: FondMetrics.minimumTapTarget)
        .onTapGesture {
            withAnimation(FondMotion.state) { configuration.isOn.toggle() }
        }
    }

    private func track(isOn: Bool) -> some View {
        Capsule()
            .fill(isOn ? FondColor.brass : FondColor.hairline)
            .frame(width: trackWidth, height: trackHeight)
            .overlay(alignment: isOn ? .trailing : .leading) {
                Circle()
                    .fill(isOn ? FondColor.canvas : FondColor.textTertiary)
                    .frame(width: knobSize, height: knobSize)
                    .padding(.horizontal, (trackHeight - knobSize) / 2)
            }
    }
}

extension ToggleStyle where Self == FondToggleStyle {
    static var fond: FondToggleStyle { FondToggleStyle() }
}
