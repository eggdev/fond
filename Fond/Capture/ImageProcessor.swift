import Foundation
import UIKit

enum ImageProcessorError: Error, Equatable, Sendable {
    case unsupportedImageFormat
    case cannotDecodeImage
    case cannotRenderImage
    case unableToMeetSizeLimit
    case invalidJPEGOutput
}

struct ProcessedImage: Equatable, Sendable {
    let data: Data
    let pixelWidth: Int
    let pixelHeight: Int
}

struct ImageProcessor: Sendable {
    static let maximumImageBytes = 4 * 1_024 * 1_024
    static let maximumLongestEdge = 1_600

    private static let compressionQualities: [CGFloat] = [
        0.90, 0.82, 0.74, 0.66, 0.58, 0.50, 0.42, 0.34, 0.26, 0.18, 0.10,
    ]

    let maxBytes: Int
    let maxLongestEdge: Int

    init(
        maxBytes: Int = ImageProcessor.maximumImageBytes,
        maxLongestEdge: Int = ImageProcessor.maximumLongestEdge
    ) {
        self.maxBytes = maxBytes
        self.maxLongestEdge = maxLongestEdge
    }

    func process(data: Data) throws -> ProcessedImage {
        guard Self.hasSupportedMagic(data) else {
            throw ImageProcessorError.unsupportedImageFormat
        }
        guard let image = UIImage(data: data, scale: 1) else {
            throw ImageProcessorError.cannotDecodeImage
        }
        return try process(image: image)
    }

    func process(image: UIImage) throws -> ProcessedImage {
        guard maxBytes > 0, maxLongestEdge > 0 else {
            throw ImageProcessorError.unableToMeetSizeLimit
        }
        guard let cgImage = image.cgImage else {
            throw ImageProcessorError.cannotRenderImage
        }

        let orientedWidth: Int
        let orientedHeight: Int
        switch image.imageOrientation {
        case .left, .leftMirrored, .right, .rightMirrored:
            orientedWidth = cgImage.height
            orientedHeight = cgImage.width
        default:
            orientedWidth = cgImage.width
            orientedHeight = cgImage.height
        }
        guard orientedWidth > 0, orientedHeight > 0 else {
            throw ImageProcessorError.cannotRenderImage
        }

        let longestEdge = max(orientedWidth, orientedHeight)
        let scale = min(1, CGFloat(maxLongestEdge) / CGFloat(longestEdge))
        let width = max(1, Int((CGFloat(orientedWidth) * scale).rounded()))
        let height = max(1, Int((CGFloat(orientedHeight) * scale).rounded()))
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        let renderer = UIGraphicsImageRenderer(
            size: CGSize(width: width, height: height),
            format: format
        )
        let normalized = renderer.image { context in
            UIColor.white.setFill()
            context.fill(CGRect(x: 0, y: 0, width: width, height: height))
            image.draw(in: CGRect(x: 0, y: 0, width: width, height: height))
        }

        for quality in Self.compressionQualities {
            guard let encoded = normalized.jpegData(compressionQuality: quality) else {
                throw ImageProcessorError.cannotRenderImage
            }
            if encoded.count <= maxBytes {
                guard encoded.starts(with: [0xff, 0xd8, 0xff]) else {
                    throw ImageProcessorError.invalidJPEGOutput
                }
                return ProcessedImage(data: encoded, pixelWidth: width, pixelHeight: height)
            }
        }
        throw ImageProcessorError.unableToMeetSizeLimit
    }

    static func writeAtomically(
        _ jpeg: Data,
        mealID: UUID,
        directory: URL
    ) throws -> URL {
        guard jpeg.starts(with: [0xff, 0xd8, 0xff]), jpeg.count <= maximumImageBytes else {
            throw ImageProcessorError.invalidJPEGOutput
        }
        try FileManager.default.createDirectory(
            at: directory,
            withIntermediateDirectories: true
        )
        let destination = directory.appending(
            path: "\(mealID.uuidString.lowercased()).jpg",
            directoryHint: .notDirectory
        )
        try jpeg.write(to: destination, options: .atomic)
        return destination
    }

    static func hasJPEGMagic(_ data: Data) -> Bool {
        data.count >= 3 && data.starts(with: [0xff, 0xd8, 0xff])
    }

    private static func hasSupportedMagic(_ data: Data) -> Bool {
        if hasJPEGMagic(data) {
            return true
        }
        let pngSignature: [UInt8] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
        if data.starts(with: pngSignature) {
            return true
        }
        guard data.count >= 12,
              String(decoding: data[4..<8], as: UTF8.self) == "ftyp" else {
            return false
        }
        let brand = String(decoding: data[8..<12], as: UTF8.self)
        return ["heic", "heix", "hevc", "hevx", "mif1", "msf1", "avif", "avis"]
            .contains(brand)
    }
}
