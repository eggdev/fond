import Observation

@MainActor
@Observable
final class AppRouter {
    let dependencies: AppDependencies
    let onboarding: OnboardingViewModel

    init(dependencies: AppDependencies) throws {
        self.dependencies = dependencies
        onboarding = try OnboardingViewModel(
            settingsStore: SettingsStore(database: dependencies.database),
            healthSync: dependencies.onboardingHealthSync,
            targetStore: TargetStore(database: dependencies.database)
        )
    }
}
