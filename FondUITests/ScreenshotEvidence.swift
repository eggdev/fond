import XCTest

/// Screenshots are evidence, not assertions, so a destination that cannot be
/// written must never fail the test that produced the picture.
///
/// The runner executes on whatever destination the suite targets. On a
/// simulator it shares this Mac's filesystem and can write the checked-in
/// screenshots; on a physical device it cannot see that path at all, and
/// treating that as a failure buried the real results under dozens of
/// permission errors. The attachment reaches the result bundle either way, so
/// the evidence survives on both.
extension XCTestCase {
    func captureScreenshot(named name: String, into repositoryPath: String) {
        let screenshot = XCUIScreen.main.screenshot()

        let attachment = XCTAttachment(screenshot: screenshot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)

        let directory = Self.repositoryRoot
            .appending(path: repositoryPath, directoryHint: .isDirectory)
        guard (try? FileManager.default.createDirectory(
            at: directory,
            withIntermediateDirectories: true
        )) != nil else { return }
        try? screenshot.pngRepresentation.write(
            to: directory.appending(path: "\(name).png")
        )
    }

    /// This file lives one directory below the repository root.
    private static var repositoryRoot: URL {
        URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
    }
}
