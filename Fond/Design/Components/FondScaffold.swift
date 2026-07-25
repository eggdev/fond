import SwiftUI

/// A scrolling screen with a micro-label chapter heading and an optional pinned
/// footer action.
///
/// The dark replacement for the editorial scaffold. It keeps the same shape —
/// chapter, content, action — so the capture and onboarding flows change how
/// they look without changing how they are built or what they bind to.
struct FondScaffold<Content: View, Action: View>: View {
    let chapter: String
    @ViewBuilder let content: () -> Content
    @ViewBuilder let action: () -> Action

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                MicroLabel(chapter)
                content()
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, FondMetrics.Space.gutter)
            .padding(.top, FondMetrics.Space.lrgTop)
            .padding(.bottom, FondMetrics.Space.tabBarClearance)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(FondColor.canvas.ignoresSafeArea())
        .safeAreaInset(edge: .bottom) {
            action()
                .frame(maxWidth: .infinity)
                .padding(.horizontal, FondMetrics.Space.gutter)
                .padding(.top, FondMetrics.Space.step12)
                .padding(.bottom, FondMetrics.Space.step12)
                .background(FondColor.canvas)
                .overlay(alignment: .top) {
                    Rectangle()
                        .fill(FondColor.border)
                        .frame(height: 1)
                        .accessibilityHidden(true)
                }
        }
    }
}

extension FondScaffold where Action == EmptyView {
    init(chapter: String, @ViewBuilder content: @escaping () -> Content) {
        self.chapter = chapter
        self.content = content
        self.action = { EmptyView() }
    }
}

extension FondMetrics.Space {
    /// Breathing room between a screen's chapter label and the status bar.
    static let lrgTop: CGFloat = 26
}
