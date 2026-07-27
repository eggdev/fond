import UIKit
import XCTest
@testable import Fond

final class ImageProcessorTests: XCTestCase {
    func testNormalizesRightOrientedImageBeforeEncoding() throws {
        let source = try makeImage(width: 40, height: 20, orientation: .right)

        let processed = try ImageProcessor().process(image: source)

        XCTAssertEqual(processed.pixelWidth, 20)
        XCTAssertEqual(processed.pixelHeight, 40)
        let decoded = try XCTUnwrap(UIImage(data: processed.data))
        XCTAssertEqual(decoded.imageOrientation, .up)
        XCTAssertEqual(Int(decoded.size.width * decoded.scale), 20)
        XCTAssertEqual(Int(decoded.size.height * decoded.scale), 40)
    }

    func testResizesLongestEdgeToSixteenHundredPixels() throws {
        let source = try makeImage(width: 2_400, height: 1_200)

        let processed = try ImageProcessor().process(image: source)

        XCTAssertEqual(processed.pixelWidth, 1_600)
        XCTAssertEqual(processed.pixelHeight, 800)
    }

    func testEmitsValidatedJPEGNoLargerThanFourMiB() throws {
        let source = try makeImage(width: 2_200, height: 2_200)

        let processed = try ImageProcessor().process(image: source)

        XCTAssertLessThanOrEqual(processed.data.count, 4 * 1_024 * 1_024)
        XCTAssertTrue(processed.data.starts(with: [0xff, 0xd8, 0xff]))
    }

    func testRejectsInputWithoutSupportedImageMagic() {
        XCTAssertThrowsError(try ImageProcessor().process(data: Data("not an image".utf8))) { error in
            XCTAssertEqual(error as? ImageProcessorError, .unsupportedImageFormat)
        }
    }

    func testFailsDeterministicallyWhenJPEGCannotMeetLimit() throws {
        let source = try makeImage(width: 40, height: 40)
        let processor = ImageProcessor(maxBytes: 8)

        XCTAssertThrowsError(try processor.process(image: source)) { error in
            XCTAssertEqual(error as? ImageProcessorError, .unableToMeetSizeLimit)
        }
        XCTAssertThrowsError(try processor.process(image: source)) { error in
            XCTAssertEqual(error as? ImageProcessorError, .unableToMeetSizeLimit)
        }
    }

    func testAtomicWriteLeavesCompleteJPEGAtFinalURL() throws {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: UUID().uuidString, directoryHint: .isDirectory)
        defer { try? FileManager.default.removeItem(at: directory) }
        let source = try makeImage(width: 80, height: 40)
        let processed = try ImageProcessor().process(image: source)

        let url = try ImageProcessor.writeAtomically(
            processed.data,
            mealID: UUID(),
            directory: directory
        )

        XCTAssertEqual(try Data(contentsOf: url), processed.data)
        let entries = try FileManager.default.contentsOfDirectory(atPath: directory.path)
        XCTAssertEqual(entries, [url.lastPathComponent])
    }

    private func makeImage(
        width: Int,
        height: Int,
        orientation: UIImage.Orientation = .up
    ) throws -> UIImage {
        let colorSpace = try XCTUnwrap(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try XCTUnwrap(CGContext(
            data: nil,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: width * 4,
            space: colorSpace,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.setFillColor(UIColor.systemOrange.cgColor)
        context.fill(CGRect(x: 0, y: 0, width: width, height: height))
        let cgImage = try XCTUnwrap(context.makeImage())
        return UIImage(cgImage: cgImage, scale: 1, orientation: orientation)
    }
}
