import ExpoModulesCore
import StoreKit
import UIKit

private let annual = "com.williamgalebach.foldandkeep.annual"
private let products = [annual, annual + ".promo"]

private func membership() async -> String {
  for await result in Transaction.currentEntitlements {
    if case .verified(let transaction) = result,
       products.contains(transaction.productID),
       transaction.revocationDate == nil, !transaction.isUpgraded {
      return transaction.productID
    }
  }
  return ""
}

public class FoldStoreModule: Module {
  private var listener: Task<Void, Never>?

  public func definition() -> ModuleDefinition {
    Name("FoldStore")
    Constant("version") { Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "" }
    Constant("country") { Locale.current.regionCode ?? "US" }
    AsyncFunction("requestReview") { () async -> Bool in
      await MainActor.run {
        guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene })
          .first(where: { $0.activationState == .foregroundActive && $0.windows.contains(where: { $0.isKeyWindow }) })
        else { return false }
        if #available(iOS 18.0, *) {
          AppStore.requestReview(in: scene)
        } else {
          SKStoreReviewController.requestReview(in: scene)
        }
        return true
      }
    }
    OnCreate {
      #if DEBUG
      Task {
        do {
          let plans = try await Product.products(for: products)
          print("FoldStore plans: " + plans.map { $0.id + " " + $0.displayPrice }.joined(separator: ", "))
        } catch { print("FoldStore could not load plans") }
      }
      #endif
      self.listener = Task {
        for await update in Transaction.updates {
          if case .verified(let transaction) = update, products.contains(transaction.productID) {
            await transaction.finish()
          }
        }
      }
    }
    OnDestroy { self.listener?.cancel() }

    AsyncFunction("membership") { () async -> String in
      return await membership()
    }
    AsyncFunction("restore") { () async throws -> String in
      try await AppStore.sync()
      let restored = await membership()
      #if DEBUG
      print("FoldStore restored: " + (restored.isEmpty ? "none" : restored))
      #endif
      return restored
    }
    AsyncFunction("price") { (promo: Bool) async throws -> String in
      let id = products[promo ? 1 : 0]
      let items = try await Product.products(for: [id])
      return items.first?.displayPrice ?? ""
    }
    AsyncFunction("buy") { (promo: Bool, displayed: String) async throws -> String in
      let id = products[promo ? 1 : 0]
      let current = await membership()
      #if DEBUG
      if current == id { return "active" }
      #else
      if !current.isEmpty { return "active" }
      #endif
      guard let item = try await Product.products(for: [id]).first,
            item.displayPrice == displayed else { return "unavailable" }
      switch try await item.purchase() {
      case .success(.verified(let transaction)) where transaction.productID == id:
        let active = await membership() == id
        #if DEBUG
        if #available(iOS 16.0, *) {
          print("FoldStore verified: \(transaction.productID) environment=\(transaction.environment) active=\(active)")
        }
        #endif
        if active { await transaction.finish() }
        return active ? "active" : "pending"
      case .pending: return "pending"
      case .userCancelled: return "cancelled"
      default: return "unavailable"
      }
    }
  }
}
