import SwiftUI

/// A row that reveals destructive and secondary actions on a leftward drag.
///
/// SwiftUI's `.swipeActions` only works inside a `List`, and the design's cards
/// are not lists — using it there silently does nothing, which is how a
/// non-functional swipe can pass review. This implements the gesture directly.
struct SwipeActionRow<Content: View>: View {
    let onEdit: () -> Void
    let onDelete: () -> Void
    var editLabel: String
    var deleteLabel: String
    @ViewBuilder let content: () -> Content

    @State private var offset: CGFloat = 0
    @State private var isOpen = false

    private let actionWidth: CGFloat = 72
    private var revealed: CGFloat { actionWidth * 2 }

    var body: some View {
        ZStack(alignment: .trailing) {
            actions
            content()
                .background(FondColor.surface)
                .offset(x: offset)
                .gesture(dragGesture)
        }
        .clipped()
    }

    private var actions: some View {
        HStack(spacing: 0) {
            actionButton(
                label: editLabel,
                systemImage: "pencil",
                tint: FondColor.hairline,
                foreground: FondColor.brass
            ) {
                close()
                onEdit()
            }
            actionButton(
                label: deleteLabel,
                systemImage: "trash",
                tint: FondColor.State.needsCare,
                foreground: FondColor.canvas
            ) {
                close()
                onDelete()
            }
        }
    }

    private func actionButton(
        label: String,
        systemImage: String,
        tint: Color,
        foreground: Color,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            VStack(spacing: 3) {
                Image(systemName: systemImage)
                    .font(.system(size: 15, weight: .semibold))
                Text(label)
                    .fondType(FondTypography.metadata(size: 12))
            }
            .foregroundStyle(foreground)
            .frame(width: actionWidth)
            .frame(maxHeight: .infinity)
            .background(tint)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        // Hidden until revealed, so a closed row does not offer phantom targets
        // to VoiceOver or to a UI query.
        .accessibilityHidden(!isOpen)
        .accessibilityLabel(label)
    }

    private var dragGesture: some Gesture {
        DragGesture(minimumDistance: 12)
            .onChanged { value in
                guard value.translation.width < 0 || isOpen else { return }
                let base = isOpen ? -revealed : 0
                offset = min(max(base + value.translation.width, -revealed), 0)
            }
            .onEnded { _ in
                withAnimation(FondMotion.state) {
                    isOpen = offset < -revealed / 2
                    offset = isOpen ? -revealed : 0
                }
            }
    }

    private func close() {
        withAnimation(FondMotion.state) {
            isOpen = false
            offset = 0
        }
    }
}
