import SwiftUI

struct PrimaryActionButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .foregroundStyle(isEnabled ? AppPalette.paper : AppPalette.secondaryInk)
            .frame(maxWidth: .infinity, minHeight: 54)
            .padding(.horizontal, 20)
            .background(isEnabled
                ? AppPalette.ink.opacity(configuration.isPressed ? 0.78 : 1)
                : AppPalette.paper)
            .overlay {
                RoundedRectangle(cornerRadius: FondTheme.Radius.control, style: .continuous)
                    .stroke(isEnabled ? Color.clear : AppPalette.rule, lineWidth: 1)
            }
            .clipShape(RoundedRectangle(cornerRadius: FondTheme.Radius.control, style: .continuous))
            .contentShape(Rectangle())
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
        .buttonStyle(PrimaryActionButtonStyle())
    }
}

extension View {
    func primaryActionStyle() -> some View {
        buttonStyle(PrimaryActionButtonStyle())
    }
}
