import SwiftUI
import UIKit

enum FondTheme {
    enum Spacing {
        static let hairline: CGFloat = 1
        static let compact: CGFloat = 8
        static let standard: CGFloat = 16
        static let section: CGFloat = 28
        static let page: CGFloat = 24
    }

    enum Radius {
        static let control: CGFloat = 4
        static let selection: CGFloat = 12
    }

    static let minimumTapTarget: CGFloat = 44
    /// Clears the floating tab material plus its shadow and comfortable visual breathing room.
    static let floatingTabContentClearance: CGFloat = 104
}

struct FloatingTabContentClearance: View {
    var body: some View {
        Color.clear
            .frame(height: FondTheme.floatingTabContentClearance)
            .accessibilityHidden(true)
    }
}

enum AppPalette {
    static let paper = adaptive(
        light: UIColor(red: 0.973, green: 0.953, blue: 0.914, alpha: 1),
        dark: UIColor(red: 0.090, green: 0.105, blue: 0.094, alpha: 1)
    )
    static let elevatedPaper = adaptive(
        light: UIColor(red: 0.995, green: 0.982, blue: 0.948, alpha: 1),
        dark: UIColor(red: 0.125, green: 0.145, blue: 0.130, alpha: 1)
    )
    static let ink = adaptive(
        light: UIColor(red: 0.137, green: 0.173, blue: 0.153, alpha: 1),
        dark: UIColor(red: 0.930, green: 0.906, blue: 0.842, alpha: 1)
    )
    static let secondaryInk = adaptive(
        light: UIColor(red: 0.286, green: 0.322, blue: 0.294, alpha: 1),
        dark: UIColor(red: 0.745, green: 0.741, blue: 0.682, alpha: 1)
    )
    static let moss = adaptive(
        light: UIColor(red: 0.255, green: 0.337, blue: 0.239, alpha: 1),
        dark: UIColor(red: 0.665, green: 0.745, blue: 0.620, alpha: 1)
    )
    static let terracotta = adaptive(
        light: UIColor(red: 0.620, green: 0.224, blue: 0.137, alpha: 1),
        dark: UIColor(red: 0.925, green: 0.490, blue: 0.350, alpha: 1)
    )
    static let error = adaptive(
        light: UIColor(red: 0.45, green: 0.08, blue: 0.07, alpha: 1),
        dark: UIColor(red: 1.0, green: 0.455, blue: 0.410, alpha: 1)
    )
    static let rule = adaptive(
        light: UIColor(red: 0.690, green: 0.650, blue: 0.570, alpha: 1),
        dark: UIColor(red: 0.330, green: 0.365, blue: 0.330, alpha: 1)
    )

    private static func adaptive(light: UIColor, dark: UIColor) -> Color {
        Color(uiColor: UIColor { traits in
            traits.userInterfaceStyle == .dark ? dark : light
        })
    }
}

extension View {
    func editorialTitle() -> some View {
        font(.system(.largeTitle, design: .serif, weight: .semibold))
            .foregroundStyle(AppPalette.ink)
            .tracking(-0.5)
            .fixedSize(horizontal: false, vertical: true)
    }

    func editorialBody() -> some View {
        font(.body)
            .foregroundStyle(AppPalette.secondaryInk)
            .lineSpacing(4)
            .fixedSize(horizontal: false, vertical: true)
    }
}

struct EditorialScaffold<Content: View, Action: View>: View {
    let chapter: String
    @ViewBuilder let content: () -> Content
    @ViewBuilder let action: () -> Action

    var body: some View {
        ScrollView {
            HStack(alignment: .top, spacing: 18) {
                VStack(spacing: 8) {
                    Circle()
                        .fill(AppPalette.terracotta)
                        .frame(width: 8, height: 8)
                    Rectangle()
                        .fill(AppPalette.rule)
                        .frame(width: 1)
                        .frame(minHeight: 430)
                }
                .accessibilityHidden(true)

                VStack(alignment: .leading, spacing: FondTheme.Spacing.section) {
                    Text(chapter)
                        .font(.caption.weight(.semibold))
                        .tracking(1.4)
                        .foregroundStyle(AppPalette.moss)
                        .accessibilityAddTraits(.isHeader)
                    content()
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, FondTheme.Spacing.page)
            .padding(.top, 26)
            .padding(.bottom, 120)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(AppPalette.paper.ignoresSafeArea())
        .safeAreaInset(edge: .bottom) {
            action()
                .frame(maxWidth: .infinity)
                .padding(.horizontal, FondTheme.Spacing.page)
                .padding(.top, 12)
                .padding(.bottom, 10)
                .background(AppPalette.paper)
                .overlay(alignment: .top) {
                    Rectangle().fill(AppPalette.rule).frame(height: 1)
                }
        }
    }
}

extension EditorialScaffold where Action == EmptyView {
    init(chapter: String, @ViewBuilder content: @escaping () -> Content) {
        self.chapter = chapter
        self.content = content
        self.action = { EmptyView() }
    }
}
