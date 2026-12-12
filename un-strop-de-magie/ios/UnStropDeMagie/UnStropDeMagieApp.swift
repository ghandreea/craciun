import SwiftUI

@main
struct UnStropDeMagieApp: App {
    @StateObject private var store = FamilyStore()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(store)
        }
    }
}
