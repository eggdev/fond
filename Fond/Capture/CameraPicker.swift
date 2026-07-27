import SwiftUI
import UIKit

enum CaptureCameraAction {
    case presentSystemCamera
    case submit(UIImage)
}

@MainActor
protocol CaptureCameraProviding {
    var isAvailable: Bool { get }
    func beginCapture() -> CaptureCameraAction
}

struct SystemCaptureCamera: CaptureCameraProviding {
    var isAvailable: Bool {
        UIImagePickerController.isSourceTypeAvailable(.camera)
    }

    func beginCapture() -> CaptureCameraAction {
        .presentSystemCamera
    }
}

#if DEBUG
struct UITestCaptureCamera: CaptureCameraProviding {
    let isAvailable = true

    func beginCapture() -> CaptureCameraAction {
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: 320, height: 240))
        let image = renderer.image { context in
            UIColor(red: 0.76, green: 0.48, blue: 0.24, alpha: 1).setFill()
            context.fill(CGRect(x: 0, y: 0, width: 320, height: 240))
        }
        return .submit(image)
    }
}

struct UITestUnavailableCaptureCamera: CaptureCameraProviding {
    let isAvailable = false

    func beginCapture() -> CaptureCameraAction {
        .presentSystemCamera
    }
}
#endif

struct CameraPicker: UIViewControllerRepresentable {
    let onImage: (UIImage) -> Void
    let onCancel: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onImage: onImage, onCancel: onCancel)
    }

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.cameraCaptureMode = .photo
        picker.allowsEditing = false
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        private let onImage: (UIImage) -> Void
        private let onCancel: () -> Void

        init(onImage: @escaping (UIImage) -> Void, onCancel: @escaping () -> Void) {
            self.onImage = onImage
            self.onCancel = onCancel
        }

        func imagePickerController(
            _ picker: UIImagePickerController,
            didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
        ) {
            guard let image = info[.originalImage] as? UIImage else {
                onCancel()
                return
            }
            onImage(image)
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            onCancel()
        }
    }
}
