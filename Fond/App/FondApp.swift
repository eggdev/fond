import SwiftUI

@main
struct FondApp: App {
    @State private var router: AppRouter?
    @State private var launchError: String?
    @State private var didPurgeVerificationStorage: Bool

    init() {
        do {
            if let dependencies = try Self.makeDependencies() {
                _router = State(initialValue: try AppRouter(dependencies: dependencies))
                _didPurgeVerificationStorage = State(initialValue: false)
            } else {
                _router = State(initialValue: nil)
                _didPurgeVerificationStorage = State(initialValue: true)
            }
            _launchError = State(initialValue: nil)
        } catch {
            _router = State(initialValue: nil)
            _launchError = State(initialValue: "Fond couldn’t open its local data. Restart the app and try again.")
            _didPurgeVerificationStorage = State(initialValue: false)
        }
    }

    var body: some Scene {
        WindowGroup {
            Group {
                if let router {
                    RootView(router: router, didReset: reloadAfterReset)
                } else if didPurgeVerificationStorage {
                    ContentUnavailableView(
                        "Verification data removed",
                        systemImage: "checkmark.circle",
                        description: Text("This acceptance run no longer has local meal data.")
                    )
                } else {
                    ContentUnavailableView(
                        "Fond couldn’t start",
                        systemImage: "exclamationmark.triangle",
                        description: Text(launchError ?? "Restart the app and try again.")
                    )
                }
            }
            // Fond is dark-only. The palette has no light variant, so following
            // the system appearance would leave light-mode users reading dark
            // ink on a dark canvas.
            .preferredColorScheme(.dark)
        }
    }
    @MainActor
    private func reloadAfterReset() {
        do {
            guard let dependencies = try Self.makeDependencies(afterReset: true) else {
                throw LaunchError.unexpectedVerificationPurge
            }
            router = try AppRouter(dependencies: dependencies)
            launchError = nil
            didPurgeVerificationStorage = false
        } catch {
            router = nil
            launchError = "Local data was removed, but Fond couldn’t reopen onboarding. Restart the app to continue."
            didPurgeVerificationStorage = false
        }
    }

    private static func makeDependencies(afterReset: Bool = false) throws -> AppDependencies? {
        var arguments = ProcessInfo.processInfo.arguments
        if arguments.contains("-purge-verification-storage") {
            try AppStoragePaths.purgeVerification(
                identifier: try AppDependencies.verificationIdentifier(in: arguments)
            )
            return nil
        }
        if arguments.contains("-physical-acceptance") {
            return try AppDependencies.physicalAcceptance(
                identifier: try AppDependencies.verificationIdentifier(in: arguments),
                seedInitialState: !afterReset
            )
        }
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

    private enum LaunchError: Error {
        case unexpectedVerificationPurge
    }
}
