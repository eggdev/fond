import SwiftUI

struct EditorialCard<Content: View>: View {
    @ViewBuilder let content: () -> Content

    var body: some View {
        content()
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.vertical, 18)
            .overlay(alignment: .top) {
                Rectangle().fill(AppPalette.rule).frame(height: 1)
                    .allowsHitTesting(false)
            }
            .overlay(alignment: .bottom) {
                Rectangle().fill(AppPalette.rule).frame(height: 1)
                    .allowsHitTesting(false)
            }
    }
}
