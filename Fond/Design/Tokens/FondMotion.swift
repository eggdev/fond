import SwiftUI

/// Motion values from the design handoff.
///
/// The governing rule is restraint: no parallax, no bounce, nothing that loops.
/// Rings draw once on entry, numbers count up on first paint only.
enum FondMotion {

    enum Duration {
        /// State changes — mode toggles, card collapse, selection.
        static let state: TimeInterval = 0.18
        /// Sheet presentation and dismissal.
        static let sheet: TimeInterval = 0.26
        /// How long the undo toast stays on screen before auto-dismissing.
        static let undoWindow: TimeInterval = 4.2
    }

    /// Standard state transition.
    static let state = Animation.easeOut(duration: Duration.state)
    /// Sheet transition.
    static let sheet = Animation.easeOut(duration: Duration.sheet)

    /// Direct manipulation is deliberately unanimated. Scrubbing must track the
    /// finger 1:1 — any easing here reads as lag and breaks the illusion that
    /// the chart is a physical thing being dragged.
    static let directManipulation: Animation? = nil
}
