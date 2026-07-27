import Foundation

enum LocalizedDecimalParser {
    static func parse(_ input: String, locale: Locale = .current) -> Double? {
        var text = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }

        text = text
            .replacingOccurrences(of: "\u{00A0}", with: "")
            .replacingOccurrences(of: "\u{202F}", with: "")
            .replacingOccurrences(of: " ", with: "")

        let decimalSeparator = locale.decimalSeparator ?? "."
        let groupingSeparator = locale.groupingSeparator ?? ","
        let alternateSeparator = decimalSeparator == "." ? "," : "."
        let decimalCount = text.components(separatedBy: decimalSeparator).count - 1
        guard decimalCount <= 1 else { return nil }

        if decimalCount == 1 {
            guard groupingIsValid(in: text, separator: groupingSeparator, before: decimalSeparator) else {
                return nil
            }
            if groupingSeparator != decimalSeparator {
                text = text.replacingOccurrences(of: groupingSeparator, with: "")
            }
            text = text.replacingOccurrences(of: decimalSeparator, with: ".")
        } else if text.contains(alternateSeparator) {
            let count = text.components(separatedBy: alternateSeparator).count - 1
            guard count == 1 else { return nil }
            if alternateSeparator == groupingSeparator,
               groupingIsValid(in: text, separator: groupingSeparator, before: nil) {
                text = text.replacingOccurrences(of: groupingSeparator, with: "")
            } else {
                text = text.replacingOccurrences(of: alternateSeparator, with: ".")
            }
        }

        guard text.range(of: #"^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$"#, options: .regularExpression) != nil,
              let decimal = Decimal(string: text, locale: Locale(identifier: "en_US_POSIX")) else {
            return nil
        }
        let value = NSDecimalNumber(decimal: decimal).doubleValue
        return value.isFinite ? value : nil
    }

    private static func groupingIsValid(
        in text: String,
        separator: String,
        before decimalSeparator: String?
    ) -> Bool {
        guard !separator.isEmpty, text.contains(separator) else { return true }
        let integerPart = decimalSeparator.flatMap { text.components(separatedBy: $0).first } ?? text
        let unsigned = integerPart.trimmingCharacters(in: CharacterSet(charactersIn: "+-"))
        let groups = unsigned.components(separatedBy: separator)
        guard groups.count > 1,
              let first = groups.first,
              (1...3).contains(first.count),
              first.allSatisfy(\.isNumber) else {
            return false
        }
        return groups.dropFirst().allSatisfy {
            $0.count == 3 && $0.allSatisfy(\.isNumber)
        }
    }
}
