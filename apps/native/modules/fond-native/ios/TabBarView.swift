import ExpoModulesCore
import UIKit

struct TabItem: Record {
  @Field var key: String = ""
  @Field var title: String = ""
  @Field var systemImage: String = "circle"
  @Field var badge: String? = nil
}

struct TabBarAction: Record {
  @Field var title: String = ""
  @Field var systemImage: String = "plus"
  @Field var identifier: String = "quick-actions"
}

final class TabBarView: ExpoView, UITabBarControllerDelegate, UITabBarDelegate {
  let onSelectTab = EventDispatcher()
  let onAction = EventDispatcher()

  var items: [TabItem] = []
  var selected: String?
  var action: TabBarAction?
  var showLabels: Bool = true

  private var controller: UITabBarController?
  private var fallbackBar: UITabBar?
  private var fallbackKeys: [Int: String] = [:]
  private let fallbackActionTag = -999
  private var lastTabKeys: [String] = []
  private var lastHadAction: Bool = false

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .clear
    isOpaque = false
    overrideUserInterfaceStyle = .dark

    if #available(iOS 18.0, *) {
      let tabController = UITabBarController()
      tabController.mode = .tabBar
      tabController.delegate = self
      tabController.overrideUserInterfaceStyle = .dark
      tabController.view.backgroundColor = .clear
      tabController.view.isOpaque = false
      tabController.view.frame = bounds
      tabController.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
      addSubview(tabController.view)
      controller = tabController
    } else {
      let bar = UITabBar()
      bar.delegate = self
      bar.overrideUserInterfaceStyle = .dark
      let appearance = UITabBarAppearance()
      appearance.configureWithDefaultBackground()
      bar.standardAppearance = appearance
      bar.scrollEdgeAppearance = appearance
      bar.autoresizingMask = [.flexibleWidth, .flexibleTopMargin]
      addSubview(bar)
      fallbackBar = bar
    }
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    guard let tabController = controller else { return }

    if window == nil {
      if tabController.parent != nil {
        tabController.willMove(toParent: nil)
        tabController.removeFromParent()
      }
      return
    }

    if let parentVC = nearestViewController(), tabController.parent !== parentVC {
      if tabController.parent != nil {
        tabController.willMove(toParent: nil)
        tabController.removeFromParent()
      }
      parentVC.addChild(tabController)
      tabController.didMove(toParent: parentVC)
    }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    if let tabController = controller {
      tabController.view.frame = bounds
    }
    if let bar = fallbackBar {
      let barHeight = max(49, bar.sizeThatFits(bounds.size).height)
      bar.frame = CGRect(
        x: 0,
        y: max(0, bounds.height - barHeight),
        width: bounds.width,
        height: barHeight
      )
    }
  }

  func apply() {
    if #available(iOS 18.0, *), let tabController = controller {
      applyModern(tabController)
    } else if let bar = fallbackBar {
      applyFallback(bar)
    }
  }

  @available(iOS 18.0, *)
  private func applyModern(_ tabController: UITabBarController) {
    let keys = items.map(\.key)
    let hasAction = action != nil
    let structureChanged =
      keys != lastTabKeys || hasAction != lastHadAction || tabController.tabs.isEmpty

    if structureChanged {
      var tabs: [UITab] = items.map { item in
        let tab = UITab(
          title: showLabels ? item.title : "",
          image: UIImage(systemName: item.systemImage),
          identifier: item.key
        ) { _ in
          let vc = UIViewController()
          vc.view.backgroundColor = .clear
          return vc
        }
        tab.accessibilityLabel = item.title
        tab.accessibilityIdentifier = "tab-\(item.key)"
        tab.badgeValue = item.badge
        return tab
      }

      if let action {
        let searchTab = UISearchTab { _ in
          let vc = UIViewController()
          vc.view.backgroundColor = .clear
          return vc
        }
        searchTab.title = showLabels ? action.title : ""
        searchTab.image = UIImage(systemName: action.systemImage)
        searchTab.accessibilityLabel = action.title
        searchTab.accessibilityIdentifier = action.identifier
        if #available(iOS 26.0, *) {
          searchTab.automaticallyActivatesSearch = false
        }
        tabs.append(searchTab)
      }

      tabController.tabs = tabs
      lastTabKeys = keys
      lastHadAction = hasAction
    } else {
      let byKey = Dictionary(uniqueKeysWithValues: items.map { ($0.key, $0) })
      for tab in tabController.tabs {
        if let searchTab = tab as? UISearchTab, let action {
          searchTab.title = showLabels ? action.title : ""
          searchTab.image = UIImage(systemName: action.systemImage)
          searchTab.accessibilityLabel = action.title
          searchTab.accessibilityIdentifier = action.identifier
          if #available(iOS 26.0, *) {
            searchTab.automaticallyActivatesSearch = false
          }
        } else if let item = byKey[tab.identifier] {
          tab.title = showLabels ? item.title : ""
          tab.image = UIImage(systemName: item.systemImage)
          tab.accessibilityLabel = item.title
          tab.accessibilityIdentifier = "tab-\(item.key)"
          tab.badgeValue = item.badge
        }
      }
    }

    if #available(iOS 27.0, *) {
      tabController.prominentTabIdentifier = action != nil ? UISearchTab.identifier : nil
    }

    if let selected,
      let matching = tabController.tabs.first(where: { !($0 is UISearchTab) && $0.identifier == selected })
    {
      tabController.tabBar.tintColor = nil
      if tabController.selectedTab !== matching {
        tabController.selectedTab = matching
      }
    } else {
      // Non-tab routes such as Account keep the bar mounted without highlighting a stale tab.
      tabController.tabBar.tintColor =
        tabController.tabBar.unselectedItemTintColor ?? .secondaryLabel
    }
  }

  private func applyFallback(_ bar: UITabBar) {
    fallbackKeys.removeAll(keepingCapacity: true)
    var barItems: [UITabBarItem] = []

    for (index, item) in items.enumerated() {
      let barItem = UITabBarItem(
        title: showLabels ? item.title : nil,
        image: UIImage(systemName: item.systemImage),
        tag: index
      )
      barItem.accessibilityLabel = item.title
      barItem.accessibilityIdentifier = "tab-\(item.key)"
      barItem.badgeValue = item.badge
      fallbackKeys[index] = item.key
      barItems.append(barItem)
    }

    if let action {
      let actionItem = UITabBarItem(
        title: showLabels ? action.title : nil,
        image: UIImage(systemName: action.systemImage),
        tag: fallbackActionTag
      )
      actionItem.accessibilityLabel = action.title
      actionItem.accessibilityIdentifier = action.identifier
      barItems.append(actionItem)
    }

    bar.items = barItems
    syncFallbackSelection(bar)
  }

  private func syncFallbackSelection(_ bar: UITabBar) {
    guard let barItems = bar.items else { return }
    if let selected, let match = barItems.first(where: { fallbackKeys[$0.tag] == selected }) {
      bar.selectedItem = match
    } else {
      bar.selectedItem = nil
    }
  }

  @available(iOS 18.0, *)
  func tabBarController(_ tabBarController: UITabBarController, shouldSelectTab tab: UITab) -> Bool {
    if tab is UISearchTab {
      onAction([:])
    } else {
      onSelectTab(["key": tab.identifier])
    }
    return false
  }

  func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
    if item.tag == fallbackActionTag {
      onAction([:])
      syncFallbackSelection(tabBar)
      return
    }
    if let key = fallbackKeys[item.tag] {
      onSelectTab(["key": key])
    }
  }

  private func nearestViewController() -> UIViewController? {
    var responder: UIResponder? = next
    while let current = responder {
      if let vc = current as? UIViewController {
        return vc
      }
      responder = current.next
    }
    return nil
  }
}
