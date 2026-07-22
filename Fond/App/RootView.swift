import SwiftUI

struct RootView: View {
    @Bindable var router: AppRouter

    var body: some View {
        if router.onboarding.step == .complete {
            MainTabView(
                dependencies: router.dependencies,
                fallbackTarget: router.onboarding.selectedTarget
            )
        } else {
            OnboardingView(model: router.onboarding)
        }
    }
}
