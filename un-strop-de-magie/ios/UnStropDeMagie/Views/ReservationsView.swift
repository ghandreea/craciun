import SwiftUI

struct ReservationsView: View {
    @EnvironmentObject private var store: FamilyStore
    @State private var occasion = ""
    @State private var toCancel: Reservation?
    private var mine: [Reservation] { store.state.reservations.filter { $0.buyer == store.state.current } }
    private var occasions: [String] { Array(Set(mine.map(\.occasion))).sorted() }
    private var visible: [Reservation] { mine.filter { occasion.isEmpty || $0.occasion == occasion } }
    private var total: Double { visible.compactMap { store.state.gift($0.gift)?.price }.reduce(0, +) }

    var body: some View {
        List {
            if mine.isEmpty {
                ContentUnavailableView("Nicio rezervare", systemImage: "gift",
                                       description: Text("Rezervă un cadou de pe lista cuiva din familie."))
                    .listRowBackground(Color.clear)
            } else {
                Section {
                    Picker("Ocazie", selection: $occasion) {
                        Text("Toate").tag("")
                        ForEach(occasions, id: \.self) { Text($0).tag($0) }
                    }
                    HStack {
                        Text("\(visible.count) cadouri").foregroundStyle(.secondary)
                        Spacer()
                        Text(MagieStyle.price(total)).fontWeight(.semibold)
                    }.accessibilityElement(children: .combine)
                } footer: {
                    if visible.contains(where: { store.state.gift($0.gift)?.price == nil }) {
                        Text("Totalul include doar cadourile cu preț completat.")
                    }
                }
                ForEach([ReservationStatus.reserved, .bought], id: \.rawValue) { status in
                    let items = visible.filter { $0.status == status }
                    if !items.isEmpty {
                        Section(status == .reserved ? "Rezervate" : "Cumpărate") {
                            ForEach(items) { reservation in
                                if let gift = store.state.gift(reservation.gift) {
                                    reservationRow(reservation, gift)
                                }
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Rezervări")
        .toolbar { ToolbarItem(placement: .topBarLeading) { ProfileToolbarButton() } }
        .navigationDestination(for: String.self) { GiftDetailView(giftID: $0) }
        .confirmationDialog("Renunți la rezervare?", isPresented: Binding(
            get: { toCancel != nil }, set: { if !$0 { toCancel = nil } }
        ), titleVisibility: .visible) {
            if let reservation = toCancel {
                Button("Renunță la rezervare", role: .destructive) {
                    store.update { try $0.cancelReservation(reservation.id) }
                    toCancel = nil
                }
            }
        }
        .onChange(of: occasions) { _, value in
            if !value.contains(occasion) { occasion = "" }
        }
    }

    private func reservationRow(_ reservation: Reservation, _ gift: Gift) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            NavigationLink(value: gift.id) {
                HStack(alignment: .top, spacing: 12) {
                    GiftImage(gift: gift).frame(width: 68, height: 78)
                        .background(Color(.tertiarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12))
                    VStack(alignment: .leading, spacing: 5) {
                        Text(store.state.member(gift.owner)?.displayName ?? "").font(.subheadline).foregroundStyle(.secondary)
                        Text(gift.title).font(.body.weight(.semibold)).foregroundStyle(.primary)
                        Text(reservation.occasion + (gift.archived ? " · Arhivat" : "")).font(.caption).foregroundStyle(.secondary)
                    }
                }
            }
            HStack {
                Button(reservation.status == .bought ? "Marchează necumpărat" : "Am cumpărat",
                       systemImage: reservation.status == .bought ? "arrow.uturn.backward" : "checkmark") {
                    store.update { try $0.toggleBought(reservation.id) }
                }
                .buttonStyle(.bordered).controlSize(.regular)
                Spacer()
                Menu {
                    if let url = gift.link { Link("Deschide magazinul", destination: url) }
                    Button("Renunță la rezervare", systemImage: "trash", role: .destructive) { toCancel = reservation }
                } label: { Image(systemName: "ellipsis").frame(minWidth: 44, minHeight: 44) }
                .accessibilityLabel("Opțiuni rezervare: \(gift.title)")
            }.font(.subheadline)
        }
        .padding(.vertical, 8)
        .swipeActions(edge: .trailing) {
            Button("Renunță", systemImage: "trash", role: .destructive) { toCancel = reservation }
        }
    }
}

#Preview("Rezervări") {
    NavigationStack { ReservationsView() }
        .environmentObject(FamilyStore(inMemory: true))
}
