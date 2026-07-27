import SwiftUI

struct RootView: View {
    @Bindable var router: AppRouter
    let didReset: @MainActor () -> Void

    var body: some View {
        if router.onboarding.step == .complete {
            MainTabView(
                dependencies: router.dependencies,
                fallbackTarget: router.onboarding.selectedTarget,
                onReset: didReset
            )
        } else {
            OnboardingView(model: router.onboarding)
        }
    }
}
