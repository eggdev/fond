import SwiftUI

@main
struct FondApp: App {
    @State private var router: AppRouter?
    private let launchError: String?

    init() {
        do {
            let arguments = ProcessInfo.processInfo.arguments
            let dependencies = if arguments.contains("-ui-testing") {
                try AppDependencies.uiTest(arguments: arguments)
            } else {
                try AppDependencies.live()
            }
            _router = State(initialValue: try AppRouter(dependencies: dependencies))
            launchError = nil
        } catch {
            _router = State(initialValue: nil)
            launchError = "Fond couldn’t open its local data. Restart the app and try again."
        }
    }

    var body: some Scene {
        WindowGroup {
            if let router {
                RootView(router: router)
            } else {
                ContentUnavailableView(
                    "Fond couldn’t start",
                    systemImage: "exclamationmark.triangle",
                    description: Text(launchError ?? "Restart the app and try again.")
                )
            }
        }
    }
}
