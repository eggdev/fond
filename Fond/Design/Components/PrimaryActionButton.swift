import SwiftUI

/// The two button treatments in the design: a brass pill for the primary action
/// and an outlined pill for the secondary one beside it.
struct FondButtonStyle: ButtonStyle {
    enum Emphasis {
        /// Brass fill, ink label. One per screen region.
        case primary
        /// Outlined, secondary label.
        case outlined
    }

    var emphasis: Emphasis = .primary
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .fondType(FondTypography.actionLabel())
            .foregroundStyle(foreground)
            .frame(maxWidth: .infinity)
            .frame(minHeight: FondMetrics.minimumTapTarget + 6)
            .padding(.horizontal, FondMetrics.Space.step24)
            .background(background(isPressed: configuration.isPressed))
            .clipShape(Capsule())
            .overlay {
                Capsule().stroke(borderColor, lineWidth: 1)
            }
            .contentShape(Capsule())
            .opacity(isEnabled ? 1 : 0.55)
    }

    private var foreground: Color {
        switch emphasis {
        case .primary: FondColor.canvas
        case .outlined: FondColor.textBodyWarm
        }
    }

    private func background(isPressed: Bool) -> Color {
        switch emphasis {
        case .primary: isPressed ? FondColor.brassHover : FondColor.brass
        case .outlined: isPressed ? FondColor.hairline : .clear
        }
    }

    private var borderColor: Color {
        switch emphasis {
        case .primary: .clear
        case .outlined: FondColor.borderStrong
        }
    }
}

struct PrimaryActionButton: View {
    let title: String
    let systemImage: String?
    let action: () -> Void

    init(_ title: String, systemImage: String? = nil, action: @escaping () -> Void) {
        self.title = title
        self.systemImage = systemImage
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            if let systemImage {
                Label(title, systemImage: systemImage)
            } else {
                Text(title)
            }
        }
        .buttonStyle(FondButtonStyle(emphasis: .primary))
    }
}

extension View {
    func primaryActionStyle() -> some View {
        buttonStyle(FondButtonStyle(emphasis: .primary))
    }

    func outlinedActionStyle() -> some View {
        buttonStyle(FondButtonStyle(emphasis: .outlined))
    }
}
