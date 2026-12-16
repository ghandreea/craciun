import SwiftUI

private enum AppTab: Hashable { case mine, family, reserved, santa }

struct RootView: View {
    @EnvironmentObject private var store: FamilyStore
    @State private var selectedTab: AppTab = .mine

    var body: some View {
        TabView(selection: $selectedTab) {
            NavigationStack { WishlistView(isFamily: false) }
                .tabItem { Label("Lista mea", systemImage: "heart.fill") }
                .tag(AppTab.mine)
            NavigationStack { WishlistView(isFamily: true) }
                .tabItem { Label("Familia", systemImage: "person.2.fill") }
                .tag(AppTab.family)
            NavigationStack { ReservationsView() }
                .tabItem { Label("Rezervări", systemImage: "gift.fill") }
                .tag(AppTab.reserved)
            NavigationStack { SecretSantaView() }
                .tabItem { Label("Secret Santa", systemImage: "shuffle") }
                .tag(AppTab.santa)
        }
        .id(store.state.current)
        .tint(Color.accentColor)
        .alert("Nu am putut salva", isPresented: Binding(
            get: { store.errorMessage != nil },
            set: { if !$0 { store.errorMessage = nil } }
        )) {
            Button("OK", role: .cancel) { store.errorMessage = nil }
        } message: { Text(store.errorMessage ?? "") }
    }
}

#Preview("Andreea · iPhone") {
    RootView().environmentObject(FamilyStore(inMemory: true))
}
