import XCTest
import StoreKitTest
import StoreKit
final class Plans: XCTestCase {
  func testPlans() async throws {
    let url=Bundle(for:Plans.self).url(forResource:"FoldKeep",withExtension:"storekit")!
    let session=try SKTestSession(contentsOf:url)
    session.disableDialogs=true
    session.locale=Locale(identifier:"en_US")
    session.storefront="USA"
    for suffix in ["",".promo"] {
      session.clearTransactions()
      let id="com.williamgalebach.foldandkeep.annual"+suffix
      let products=try await Product.products(for:[id])
      let product=try XCTUnwrap(products.first)
      XCTAssertEqual(product.displayPrice,suffix.isEmpty ? "$19.99":"$4.99")
      _ = try await session.buyProduct(identifier:id)
      guard case .verified(let entitlement)=await Transaction.currentEntitlement(for:id) else {return XCTFail("Missing entitlement")}
      XCTAssertEqual(entitlement.productID,id)
      XCTAssertEqual(entitlement.environment,.xcode)
      await entitlement.finish()
      print("Verified local StoreKit purchase and entitlement",id,product.displayPrice)
    }
  }
}
