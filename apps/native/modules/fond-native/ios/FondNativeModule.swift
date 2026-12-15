import ExpoModulesCore
import UIKit

public final class FondNativeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FondNative")

    Function("insets") { () -> [String: Double] in
      let read: () -> [String: Double] = {
        let insets = Self.keyWindow()?.safeAreaInsets ?? .zero
        return [
          "top": Double(insets.top),
          "bottom": Double(insets.bottom),
          "left": Double(insets.left),
          "right": Double(insets.right)
        ]
      }
      return Thread.isMainThread ? read() : DispatchQueue.main.sync(execute: read)
    }

    Function("windowSize") { () -> [String: Double] in
      let read: () -> [String: Double] = {
        let bounds = Self.keyWindow()?.bounds ?? UIScreen.main.bounds
        return [
          "width": Double(bounds.width),
          "height": Double(bounds.height)
        ]
      }
      return Thread.isMainThread ? read() : DispatchQueue.main.sync(execute: read)
    }

    Function("haptic") { (kind: String) in
      DispatchQueue.main.async {
        switch kind {
        case "light":
          let generator = UIImpactFeedbackGenerator(style: .light)
          generator.prepare()
          generator.impactOccurred()
        case "medium":
          let generator = UIImpactFeedbackGenerator(style: .medium)
          generator.prepare()
          generator.impactOccurred()
        case "heavy":
          let generator = UIImpactFeedbackGenerator(style: .heavy)
          generator.prepare()
          generator.impactOccurred()
        case "selection":
          let generator = UISelectionFeedbackGenerator()
          generator.prepare()
          generator.selectionChanged()
        case "success":
          let generator = UINotificationFeedbackGenerator()
          generator.prepare()
          generator.notificationOccurred(.success)
        case "warning":
          let generator = UINotificationFeedbackGenerator()
          generator.prepare()
          generator.notificationOccurred(.warning)
        case "error":
          let generator = UINotificationFeedbackGenerator()
          generator.prepare()
          generator.notificationOccurred(.error)
        default:
          let generator = UIImpactFeedbackGenerator(style: .light)
          generator.prepare()
          generator.impactOccurred()
        }
      }
    }

    View(TabBarView.self) {
      Events("onSelectTab", "onAction")

      Prop("items") { (view: TabBarView, items: [TabItem]) in
        view.items = items
      }

      Prop("selected") { (view: TabBarView, selected: String?) in
        view.selected = selected
      }

      Prop("action") { (view: TabBarView, action: TabBarAction?) in
        view.action = action
      }

      Prop("showLabels") { (view: TabBarView, showLabels: Bool?) in
        view.showLabels = showLabels ?? true
      }

      OnViewDidUpdateProps { (view: TabBarView) in
        view.apply()
      }
    }
  }

  private static func keyWindow() -> UIWindow? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    for scene in scenes where scene.activationState == .foregroundActive {
      if let key = scene.windows.first(where: \.isKeyWindow) {
        return key
      }
    }
    return scenes.flatMap(\.windows).first(where: \.isKeyWindow) ?? scenes.flatMap(\.windows).first
  }
}
