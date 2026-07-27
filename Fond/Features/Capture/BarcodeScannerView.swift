import SwiftUI
import Vision
import VisionKit

struct BarcodeScannerView: UIViewControllerRepresentable {
    let onDetected: @MainActor (String) -> Void
    let onUnavailable: @MainActor () -> Void

    static var isSupportedAndAvailable: Bool {
        DataScannerViewController.isSupported && DataScannerViewController.isAvailable
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(onDetected: onDetected, onUnavailable: onUnavailable)
    }

    func makeUIViewController(context: Context) -> UIViewController {
        guard Self.isSupportedAndAvailable else {
            context.coordinator.reportUnavailable()
            return UIViewController()
        }

        let scanner = DataScannerViewController(
            recognizedDataTypes: [
                .barcode(symbologies: [
                    .ean8, .ean13, .upce, .itf14, .code128,
                    .gs1DataBar, .gs1DataBarExpanded, .gs1DataBarLimited,
                ]),
            ],
            qualityLevel: .balanced,
            recognizesMultipleItems: false,
            isHighFrameRateTrackingEnabled: false,
            isPinchToZoomEnabled: true,
            isGuidanceEnabled: true,
            isHighlightingEnabled: true
        )
        scanner.delegate = context.coordinator
        context.coordinator.scanner = scanner
        do {
            try scanner.startScanning()
        } catch {
            context.coordinator.reportUnavailable()
        }
        return scanner
    }

    func updateUIViewController(_ uiViewController: UIViewController, context: Context) {}

    static func dismantleUIViewController(
        _ uiViewController: UIViewController,
        coordinator: Coordinator
    ) {
        coordinator.scanner?.stopScanning()
        coordinator.scanner = nil
    }

    @MainActor
    final class Coordinator: NSObject, DataScannerViewControllerDelegate {
        let onDetected: @MainActor (String) -> Void
        let onUnavailable: @MainActor () -> Void
        weak var scanner: DataScannerViewController?
        private var hasDeliveredBarcode = false
        private var didReportUnavailable = false

        init(
            onDetected: @escaping @MainActor (String) -> Void,
            onUnavailable: @escaping @MainActor () -> Void
        ) {
            self.onDetected = onDetected
            self.onUnavailable = onUnavailable
        }

        func dataScanner(
            _ dataScanner: DataScannerViewController,
            didAdd addedItems: [RecognizedItem],
            allItems: [RecognizedItem]
        ) {
            guard !hasDeliveredBarcode else { return }
            for item in addedItems {
                guard case .barcode(let barcode) = item,
                      let payload = barcode.payloadStringValue,
                      let gtin = GTIN(payload) else {
                    continue
                }
                hasDeliveredBarcode = true
                dataScanner.stopScanning()
                onDetected(gtin.rawValue)
                return
            }
        }

        func reportUnavailable() {
            guard !didReportUnavailable else { return }
            didReportUnavailable = true
            onUnavailable()
        }
    }
}
