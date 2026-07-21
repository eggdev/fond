import SwiftUI

struct RootView: View {
    var body: some View {
        Text("Fond")
            .font(.largeTitle.weight(.semibold))
            .accessibilityAddTraits(.isHeader)
    }
}
