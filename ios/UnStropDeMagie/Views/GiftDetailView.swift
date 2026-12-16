import SwiftUI

struct GiftDetailView: View {
    @EnvironmentObject private var store: FamilyStore
    let giftID: String
    @State private var editor: GiftEditorRoute?
    @State private var showReserve = false
    @State private var showCancel = false

    var body: some View {
        Group {
            if let gift = store.state.gift(giftID) {
                detail(gift)
            } else {
                ContentUnavailableView("Cadoul nu mai este disponibil", systemImage: "gift")
            }
        }
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $editor) { GiftEditorView(gift: $0.gift) }
        .sheet(isPresented: $showReserve) { ReserveGiftView(giftID: giftID) }
        .confirmationDialog("Renunți la rezervare?", isPresented: $showCancel, titleVisibility: .visible) {
            if let reservation = store.state.visibleReservation(for: giftID), reservation.buyer == store.state.current {
                Button("Renunță la rezervare", role: .destructive) {
                    store.update { try $0.cancelReservation(reservation.id) }
                }
            }
        }
    }

    private func detail(_ gift: Gift) -> some View {
        let own = gift.owner == store.state.current
        let reservation = store.state.visibleReservation(for: gift.id)
        return ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                GiftImage(gift: gift)
                    .frame(maxWidth: .infinity).frame(height: 290).padding(20)
                    .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 24))
                if let person = store.state.member(gift.owner) {
                    HStack(spacing: 10) {
                        MemberAvatar(person: person, size: 32)
                        Text(person.fullName).font(.subheadline).foregroundStyle(.secondary)
                    }
                }
                Text(gift.title).font(.title2.weight(.bold)).textSelection(.enabled)
                if let price = gift.price { Text(MagieStyle.price(price)).font(.title3.weight(.semibold)) }
                if !gift.note.isEmpty { Text(gift.note).font(.body).textSelection(.enabled) }
                if let link = gift.link {
                    Link(destination: link) {
                        Label("Deschide magazinul", systemImage: "safari").frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.bordered).controlSize(.large)
                }
                if gift.archived {
                    InlineNotice(text: "Cadou arhivat", symbol: "archivebox")
                } else if let reservation, reservation.buyer != store.state.current {
                    InlineNotice(text: "Cadou rezervat", symbol: "lock.fill")
                }
            }
            .padding(20)
        }
        .background(Color(.systemGroupedBackground))
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                if let link = gift.link { ShareLink(item: link) { Image(systemName: "square.and.arrow.up") } }
                if own {
                    Menu {
                        Button("Editează", systemImage: "pencil") { editor = GiftEditorRoute(gift: gift) }
                        Button(gift.archived ? "Restaurează" : "Arhivează", systemImage: gift.archived ? "arrow.uturn.backward" : "archivebox") {
                            store.update { try $0.toggleArchive(gift.id) }
                        }
                    } label: { Image(systemName: "ellipsis.circle") }
                    .accessibilityLabel("Opțiuni cadou")
                }
            }
        }
        .safeAreaInset(edge: .bottom) {
            if own {
                Button("Editează cadoul") { editor = GiftEditorRoute(gift: gift) }
                    .buttonStyle(PrimaryButtonStyle()).padding(16).background(.regularMaterial)
            } else if let reservation, reservation.buyer == store.state.current {
                VStack(spacing: 12) {
                    HStack {
                        Label(reservation.status == .bought ? "Cumpărat" : "Rezervat de tine", systemImage: "checkmark.circle.fill")
                            .font(.subheadline.weight(.semibold))
                        Spacer()
                        Text(reservation.occasion).font(.caption).foregroundStyle(.secondary)
                    }
                    Button(reservation.status == .bought ? "Marchează necumpărat" : "Am cumpărat") {
                        store.update { try $0.toggleBought(reservation.id) }
                    }.buttonStyle(PrimaryButtonStyle())
                    Button("Renunță la rezervare", role: .destructive) { showCancel = true }
                        .font(.subheadline).frame(minHeight: 44)
                }.padding(16).background(.regularMaterial)
            } else if reservation == nil && !gift.archived {
                Button("Rezervă cadoul") { showReserve = true }
                    .buttonStyle(PrimaryButtonStyle()).padding(16).background(.regularMaterial)
            }
        }
    }
}
