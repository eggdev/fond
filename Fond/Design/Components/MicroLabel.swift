import SwiftUI

/// An uppercase DM Mono label — the small brass and tertiary captions that head
/// most cards in the design.
///
/// The text is uppercased here rather than by the font so assistive technology
/// still reads the original string; a `.textCase` transform would have VoiceOver
/// spell out short labels letter by letter.
struct MicroLabel: View {
    let text: String
    var color: Color = FondColor.textTertiary
    var emphasised = false

    init(_ text: String, color: Color = FondColor.textTertiary, emphasised: Bool = false) {
        self.text = text
        self.color = color
        self.emphasised = emphasised
    }

    var body: some View {
        Text(text.uppercased())
            .fondType(FondTypography.microLabel(emphasised: emphasised))
            .foregroundStyle(color)
            .accessibilityLabel(text)
    }
}
