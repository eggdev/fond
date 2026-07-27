import SwiftUI

/// A scrolling screen with a micro-label chapter heading and an optional pinned
/// footer action.
///
/// The dark replacement for the editorial scaffold. It keeps the same shape —
/// chapter, content, action — so the capture and onboarding flows change how
/// they look without changing how they are built or what they bind to.
struct FondScaffold<Content: View, Action: View>: View {
    let chapter: String
    /// Whether a footer was supplied. Without it the bottom inset must be
    /// omitted entirely: an inset built around an `EmptyView` still carries the
    /// footer's padding and opaque background, which covers the scroll content
    /// and silently swallows every tap inside it.
    private let hasAction: Bool
    @ViewBuilder let content: () -> Content
    @ViewBuilder let action: () -> Action

    init(
        chapter: String,
        @ViewBuilder content: @escaping () -> Content,
        @ViewBuilder action: @escaping () -> Action
    ) {
        self.chapter = chapter
        self.hasAction = true
        self.content = content
        self.action = action
    }

    fileprivate init(
        chapter: String,
        hasAction: Bool,
        @ViewBuilder content: @escaping () -> Content,
        @ViewBuilder action: @escaping () -> Action
    ) {
        self.chapter = chapter
        self.hasAction = hasAction
        self.content = content
        self.action = action
    }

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
            if hasAction {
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
}

extension FondScaffold where Action == EmptyView {
    init(chapter: String, @ViewBuilder content: @escaping () -> Content) {
        self.init(
            chapter: chapter,
            hasAction: false,
            content: content,
            action: { EmptyView() }
        )
    }
}

extension FondMetrics.Space {
    /// Breathing room between a screen's chapter label and the status bar.
    static let lrgTop: CGFloat = 26
}
