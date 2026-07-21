import SwiftUI

struct RootView: View {
    @Bindable var router: AppRouter

    var body: some View {
        if router.onboarding.step == .complete {
            MainTabView(
                database: router.dependencies.database,
                fallbackTarget: router.onboarding.selectedTarget
            )
        } else {
            OnboardingView(model: router.onboarding)
        }
    }
}
