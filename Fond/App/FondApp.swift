import SwiftUI

@main
struct FondApp: App {
    @State private var router: AppRouter?
    @State private var launchError: String?

    init() {
        do {
            let dependencies = try Self.makeDependencies()
            _router = State(initialValue: try AppRouter(dependencies: dependencies))
            _launchError = State(initialValue: nil)
        } catch {
            _router = State(initialValue: nil)
            _launchError = State(initialValue: "Fond couldn’t open its local data. Restart the app and try again.")
        }
    }

    var body: some Scene {
        WindowGroup {
            if let router {
                RootView(router: router, didReset: reloadAfterReset)
            } else {
                ContentUnavailableView(
                    "Fond couldn’t start",
                    systemImage: "exclamationmark.triangle",
                    description: Text(launchError ?? "Restart the app and try again.")
                )
            }
        }
    }
    @MainActor
    private func reloadAfterReset() {
        do {
            router = try AppRouter(dependencies: Self.makeDependencies(afterReset: true))
            launchError = nil
        } catch {
            router = nil
            launchError = "Local data was removed, but Fond couldn’t reopen onboarding. Restart the app to continue."
        }
    }

    private static func makeDependencies(afterReset: Bool = false) throws -> AppDependencies {
        var arguments = ProcessInfo.processInfo.arguments
        if afterReset {
            arguments.removeAll { $0 == "-ui-completed" || $0 == "-ui-keep-state" }
        }
#if DEBUG
        if arguments.contains("-ui-testing") {
            return try AppDependencies.uiTest(arguments: arguments)
        }
#endif
        return try AppDependencies.live()
    }
}
