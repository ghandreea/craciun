import SwiftUI

private enum GiftSort: String, CaseIterable {
    case newest = "Recente", priceUp = "Preț crescător", priceDown = "Preț descrescător"
}

struct WishlistView: View {
    @EnvironmentObject private var store: FamilyStore
    let isFamily: Bool
    @State private var selectedMember: String?
    @State private var showMembers = false
    @State private var query = ""
    @State private var showArchived = false
    @State private var onlyAvailable = false
    @State private var sort: GiftSort = .newest
    @State private var editor: GiftEditorRoute?
    @State private var reservation: GiftReservationRoute?

    private var visibleGifts: [Gift] {
        store.state.gifts.filter { gift in
            let memberMatches = isFamily ? (selectedMember == nil || gift.owner == selectedMember) : gift.owner == store.state.current
            let archiveMatches = gift.archived == (isFamily ? false : showArchived)
            let availableMatches = !isFamily || !onlyAvailable || store.state.isAvailable(gift)
            let words = "\(gift.title) \(store.state.member(gift.owner)?.fullName ?? "")"
            return memberMatches && archiveMatches && availableMatches && (query.isEmpty || words.localizedStandardContains(query))
        }.sorted { lhs, rhs in
            switch sort {
            case .newest: return lhs.created == rhs.created ? lhs.id < rhs.id : lhs.created > rhs.created
            case .priceUp: return (lhs.price ?? .infinity) == (rhs.price ?? .infinity)
                ? lhs.created > rhs.created : (lhs.price ?? .infinity) < (rhs.price ?? .infinity)
            case .priceDown: return (lhs.price ?? -.infinity) == (rhs.price ?? -.infinity)
                ? lhs.created > rhs.created : (lhs.price ?? -.infinity) > (rhs.price ?? -.infinity)
            }
        }
    }

    private let columns = [GridItem(.flexible(), alignment: .top)]
    private var canAdd: Bool { !isFamily || selectedMember == nil || selectedMember == store.state.current }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                if isFamily {
                    HStack {
                        Button { showMembers = true } label: {
                            HStack(spacing: 8) {
                                if let id = selectedMember, let person = store.state.member(id) {
                                    MemberAvatar(person: person, size: 28)
                                    Text(person.displayName).fontWeight(.semibold)
                                } else { Text("Toate cadourile").fontWeight(.semibold) }
                                Image(systemName: "chevron.down").font(.caption.weight(.bold))
                            }
                            .frame(minHeight: 44)
                        }
                        .accessibilityLabel("Alege lista: \(selectedMember.flatMap { store.state.member($0)?.fullName } ?? "toate cadourile")")
                        Spacer(minLength: 4)
                        Text("\(visibleGifts.count)").monospacedDigit().foregroundStyle(.secondary)
                            .accessibilityLabel("\(visibleGifts.count) cadouri")
                    }
                } else {
                    Picker("Cadourile mele", selection: $showArchived) {
                        Text("Active").tag(false)
                        Text("Arhivate").tag(true)
                    }.pickerStyle(.segmented)
                }

                if visibleGifts.isEmpty {
                    ContentUnavailableView {
                        Label(query.isEmpty ? "Lista este goală" : "Niciun rezultat", systemImage: query.isEmpty ? "gift" : "magnifyingglass")
                    } description: {
                        Text(query.isEmpty ? (canAdd ? "Adaugă prima idee de cadou." : "Cadourile adăugate vor apărea aici.") : "Încearcă alt nume sau titlu.")
                    } actions: {
                        if !query.isEmpty { Button("Șterge căutarea") { query = "" } }
                        else if onlyAvailable { Button("Arată toate cadourile") { onlyAvailable = false } }
                    }
                    .padding(.top, 48)
                } else {
                    LazyVGrid(columns: columns, alignment: .leading, spacing: 0) {
                        ForEach(visibleGifts) { gift in
                            GiftRow(gift: gift,
                                     edit: { editor = GiftEditorRoute(gift: gift) },
                                     reserve: { reservation = GiftReservationRoute(id: gift.id) })
                        }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)
            .padding(.bottom, 24)
        }
        .background(Color(.systemBackground))
        .navigationTitle(isFamily ? "Familia" : "Lista mea")
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Caută cadouri")
        .toolbar {
            ToolbarItem(placement: .topBarLeading) { ProfileToolbarButton() }
            ToolbarItemGroup(placement: .topBarTrailing) {
                Menu {
                    Picker("Sortare", selection: $sort) {
                        ForEach(GiftSort.allCases, id: \.self) { Text($0.rawValue).tag($0) }
                    }
                    if isFamily { Toggle("Doar disponibile", isOn: $onlyAvailable) }
                } label: {
                    Image(systemName: onlyAvailable ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle")
                        .frame(minWidth: 44, minHeight: 44)
                }
                .accessibilityLabel("Filtre și sortare")
                if canAdd {
                    Button { editor = GiftEditorRoute() } label: {
                        Label("Adaugă", systemImage: "plus")
                            .labelStyle(.titleAndIcon)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Color("OnAccent"))
                            .padding(.horizontal, 14)
                            .frame(minHeight: 44)
                            .background(Color.accentColor, in: Capsule())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Adaugă cadou")
                    .accessibilityIdentifier("addGift")
                }
            }
        }
        .navigationDestination(for: String.self) { GiftDetailView(giftID: $0) }
        .sheet(item: $editor) { GiftEditorView(gift: $0.gift) }
        .sheet(item: $reservation) { ReserveGiftView(giftID: $0.id) }
        .sheet(isPresented: $showMembers) {
            MemberPickerView(selectedMember: $selectedMember)
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
        }
    }
}

struct GiftRow: View {
    @EnvironmentObject private var store: FamilyStore
    let gift: Gift
    let edit: () -> Void
    let reserve: () -> Void
    @ScaledMetric(relativeTo: .body) private var contentHeight: CGFloat = 124
    @ScaledMetric(relativeTo: .body) private var titleHeight: CGFloat = 40

    private var own: Bool { gift.owner == store.state.current }
    private var reservation: Reservation? { store.state.visibleReservation(for: gift.id) }
    private var owner: FamilyMember? { store.state.member(gift.owner) }
    private var ownerName: String {
        guard let owner else { return "" }
        let givenName = owner.id == "edy" ? "Eduard (Edy)" : owner.name
        return (givenName + " " + owner.familyName).trimmingCharacters(in: .whitespaces)
    }

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            NavigationLink(value: gift.id) {
                GiftImage(gift: gift)
                    .frame(width: 96, height: 96)
                    .background(Color(.tertiarySystemFill))
                    .clipShape(RoundedRectangle(cornerRadius: 13))
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Imagine: \(gift.title)")

            VStack(alignment: .leading, spacing: 0) {
                NavigationLink(value: gift.id) {
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(alignment: .top, spacing: 8) {
                            if let owner { MemberAvatar(person: owner, size: 24) }
                            VStack(alignment: .leading, spacing: 1) {
                                Text(ownerName)
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(.primary)
                                    .lineLimit(1)
                                Text(gift.merchant.isEmpty ? " " : gift.merchant)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(1)
                                    .accessibilityHidden(gift.merchant.isEmpty)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        Text(gift.title)
                            .font(.body)
                            .foregroundStyle(.primary)
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .frame(height: titleHeight, alignment: .topLeading)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("\(gift.title), \(ownerName), detalii")

                HStack(spacing: 8) {
                    Text(gift.price.map(MagieStyle.price) ?? " ")
                        .font(.subheadline.weight(.medium))
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                        .foregroundStyle(.primary)
                        .accessibilityHidden(gift.price == nil)
                    Spacer(minLength: 0)
                    Group {
                        if own {
                            Button("Modifică", action: edit)
                                .accessibilityLabel("Modifică \(gift.title)")
                        } else if let reservation {
                            Text("Rezervat")
                                .foregroundStyle(reservation.buyer == store.state.current ? Color.accentColor : Color.secondary)
                                .accessibilityLabel(reservation.buyer == store.state.current ? "Rezervat de tine" : "Cadou rezervat")
                        } else {
                            Button("Rezervă", action: reserve)
                                .accessibilityLabel("Rezervă \(gift.title)")
                        }
                    }
                    .buttonStyle(.plain)
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(Color.accentColor)
                    .frame(minWidth: 56, minHeight: 44, alignment: .trailing)
                    .fixedSize(horizontal: true, vertical: false)
                }
                .frame(minHeight: 44)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(height: contentHeight)
        }
        .padding(.vertical, 8)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

#Preview("Familia") {
    NavigationStack { WishlistView(isFamily: true) }
        .environmentObject(FamilyStore(inMemory: true))
}
