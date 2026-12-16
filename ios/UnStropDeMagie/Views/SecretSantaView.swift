import SwiftUI

struct SecretSantaView: View {
    @EnvironmentObject private var store: FamilyStore
    @State private var showEditor = false

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                if store.state.visibleSantaExchanges.isEmpty {
                    VStack(spacing: 16) {
                        SantaSymbol(size: 80)
                        Text("Primul Secret Santa").font(.title2.weight(.semibold))
                        Text("Alege familia, bugetul și data.")
                            .font(.subheadline).foregroundStyle(.secondary)
                        Button { showEditor = true } label: {
                            Label("Creează grup", systemImage: "plus")
                                .frame(maxWidth: .infinity, minHeight: 44)
                        }
                        .buttonStyle(.borderedProminent)
                        .padding(.top, 6)
                    }
                    .padding(.horizontal, 24)
                    .padding(.vertical, 56)
                } else {
                    ForEach(store.state.visibleSantaExchanges) { exchange in
                        NavigationLink { SecretSantaDetailView(exchangeID: exchange.id) } label: {
                            HStack(spacing: 14) {
                                SantaSymbol(size: 56)
                                VStack(alignment: .leading, spacing: 5) {
                                    Text(exchange.name).font(.headline).foregroundStyle(.primary)
                                    Text(santaDateLabel(exchange.date) + " · \(exchange.participants.count) participanți")
                                        .font(.subheadline).foregroundStyle(.secondary)
                                    if let budget = exchange.budget {
                                        Text(MagieStyle.price(budget) + " / persoană")
                                            .font(.caption).foregroundStyle(.secondary)
                                    }
                                    Text(exchange.assignments == nil ? "Pregătit pentru extragere" : "Nume extrase")
                                        .font(.caption).foregroundStyle(Color.accentColor)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                                Image(systemName: "chevron.right")
                                    .font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                            }
                            .padding(.vertical, 17)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        Divider()
                    }
                }
                Text("Extragere de test, salvată pe acest dispozitiv.")
                    .font(.caption2).foregroundStyle(.secondary)
                    .multilineTextAlignment(.center).padding(.top, 24)
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 24)
        }
        .background(Color(.systemBackground))
        .navigationTitle("Secret Santa")
        .toolbar {
            ToolbarItem(placement: .topBarLeading) { ProfileToolbarButton() }
            ToolbarItem(placement: .topBarTrailing) {
                Button { showEditor = true } label: {
                    Label("Creează", systemImage: "plus")
                        .labelStyle(.titleAndIcon)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color("OnAccent"))
                        .padding(.horizontal, 14).frame(minHeight: 44)
                        .background(Color.accentColor, in: Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Creează grup Secret Santa")
            }
        }
        .sheet(isPresented: $showEditor) { SecretSantaEditorView() }
    }
}

private struct SecretSantaDetailView: View {
    @EnvironmentObject private var store: FamilyStore
    let exchangeID: String
    @State private var showRecipient = false
    private var exchange: SecretSantaExchange? {
        store.state.visibleSantaExchanges.first { $0.id == exchangeID }
    }

    var body: some View {
        ScrollView {
            if let exchange {
                VStack(alignment: .leading, spacing: 24) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(santaDateLabel(exchange.date)).font(.subheadline)
                        if let budget = exchange.budget {
                            Text(MagieStyle.price(budget) + " / persoană").font(.subheadline)
                        }
                    }
                    .foregroundStyle(.secondary)

                    VStack(spacing: 15) {
                        SantaSymbol(size: 56, symbol: exchange.assignments == nil ? "shuffle" : "gift")
                        Text(exchange.assignments == nil ? "Totul e pregătit" :
                            (exchange.participants.contains(store.state.current) ? "Surpriza ta e pregătită" : "Numele au fost extrase"))
                            .font(.title2.weight(.semibold))
                        if exchange.assignments != nil {
                            if exchange.participants.contains(store.state.current) {
                                Button("Dezvăluie numele") { showRecipient = true }
                                    .frame(maxWidth: .infinity, minHeight: 44)
                                    .buttonStyle(.borderedProminent)
                            } else {
                                Text("Fiecare participant își poate vedea numele extras.")
                                    .font(.subheadline).foregroundStyle(.secondary)
                            }
                        } else {
                            Text(exchange.createdBy == store.state.current ? "Fiecare oferă și primește un singur cadou." :
                                    "Așteaptă ca organizatorul să extragă numele.")
                                .font(.subheadline).foregroundStyle(.secondary)
                            if exchange.createdBy == store.state.current {
                                Button {
                                    store.update { try $0.drawSecretSanta(exchangeID) }
                                } label: {
                                    Label("Extrage numele", systemImage: "shuffle")
                                        .frame(maxWidth: .infinity, minHeight: 44)
                                }
                                .buttonStyle(.borderedProminent)
                            }
                        }
                    }
                    .frame(maxWidth: .infinity)
                    .multilineTextAlignment(.center)
                    .padding(22)
                    .background(Color.accentColor.opacity(0.07), in: RoundedRectangle(cornerRadius: 20))

                    VStack(alignment: .leading, spacing: 0) {
                        Text("Participanți \(exchange.participants.count)").font(.headline).padding(.bottom, 10)
                        ForEach(exchange.participants, id: \.self) { id in
                            if let member = store.state.member(id) {
                                HStack(spacing: 11) {
                                    MemberAvatar(person: member, size: 32)
                                    Text(member.name + " " + member.familyName).font(.subheadline)
                                    Spacer()
                                    if id == store.state.current { Text("Tu").font(.caption).foregroundStyle(.secondary) }
                                }
                                .padding(.vertical, 12)
                                Divider()
                            }
                        }
                    }
                    Text("Extragere de test, salvată pe acest dispozitiv.")
                        .font(.caption2).foregroundStyle(.secondary)
                }
                .padding(16)
            }
        }
        .navigationTitle(exchange?.name ?? "Secret Santa")
        .navigationBarTitleDisplayMode(.large)
        .sheet(isPresented: $showRecipient) { SecretSantaRevealView(exchangeID: exchangeID) }
    }
}

private struct SecretSantaEditorView: View {
    @EnvironmentObject private var store: FamilyStore
    @Environment(\.dismiss) private var dismiss
    @State private var name = "Crăciun \(Calendar.current.component(.year, from: Date()))"
    @State private var date = Calendar.current.date(from: DateComponents(
        year: Calendar.current.component(.year, from: Date()), month: 12, day: 25)) ?? Date()
    @State private var budget = ""
    @State private var participants = Set<String>()
    @State private var didInitialize = false
    @State private var error: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Numele grupului", text: $name)
                        .accessibilityLabel("Numele grupului")
                    DatePicker("Data cadourilor", selection: $date, displayedComponents: .date)
                    TextField("Buget / persoană · lei, opțional", text: $budget)
                        .keyboardType(.decimalPad)
                }
                Section {
                    ForEach(store.state.members) { member in
                        Button {
                            if participants.contains(member.id) { participants.remove(member.id) }
                            else { participants.insert(member.id) }
                        } label: {
                            HStack(spacing: 10) {
                                MemberAvatar(person: member, size: 32)
                                Text(member.name + " " + member.familyName)
                                    .foregroundStyle(.primary)
                                Spacer()
                                Image(systemName: participants.contains(member.id) ? "checkmark.circle.fill" : "circle")
                                    .foregroundStyle(participants.contains(member.id) ? Color.accentColor : Color.secondary)
                            }
                            .frame(minHeight: 36)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(member.fullName)
                        .accessibilityAddTraits(participants.contains(member.id) ? .isSelected : [])
                    }
                } header: {
                    HStack {
                        Text("Participanți \(participants.count)")
                        Spacer()
                        Button(participants.count == store.state.members.count ? "Deselectează tot" : "Selectează tot") {
                            participants = participants.count == store.state.members.count ? [] : Set(store.state.members.map(\.id))
                        }
                        .font(.caption)
                    }
                } footer: {
                    Text("Minimum 3 participanți. Numele se extrag după crearea grupului.")
                }
                if let error { Section { Text(error).font(.footnote).foregroundStyle(.red) } }
            }
            .navigationTitle("Grup nou")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Renunță") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Creează", action: create)
                        .disabled(participants.count < 3 || name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
            .onAppear {
                guard !didInitialize else { return }
                participants = Set(store.state.members.map(\.id)); didInitialize = true
            }
        }
    }

    private func create() {
        let raw = budget.trimmingCharacters(in: .whitespacesAndNewlines)
        let amount = raw.isEmpty ? nil : Double(raw.replacingOccurrences(of: ",", with: "."))
        if !raw.isEmpty && amount == nil { error = SecretSantaError.invalidBudget.localizedDescription; return }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.dateFormat = "yyyy-MM-dd"
        let ids = store.state.members.filter { participants.contains($0.id) }.map(\.id)
        if store.update({ _ = try $0.createSecretSanta(name: name, date: formatter.string(from: date), budget: amount, participants: ids) }) {
            dismiss()
        }
    }
}

private struct SecretSantaRevealView: View {
    @EnvironmentObject private var store: FamilyStore
    @Environment(\.dismiss) private var dismiss
    let exchangeID: String

    var body: some View {
        NavigationStack {
            VStack(spacing: 20) {
                if let recipient = store.state.secretSantaRecipient(exchangeID: exchangeID) {
                    MemberAvatar(person: recipient, size: 72)
                    Text("Pregătești un cadou pentru").font(.subheadline).foregroundStyle(.secondary)
                    Text(recipient.name + " " + recipient.familyName)
                        .font(.title2.weight(.semibold)).multilineTextAlignment(.center)
                    NavigationLink { SantaWishlistView(memberID: recipient.id) } label: {
                        Text("Vezi lista de dorințe").frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.borderedProminent)
                }
                Spacer()
            }
            .padding(24).padding(.top, 32)
            .navigationTitle("Numele extras")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Închide") { dismiss() } } }
        }
    }
}

private struct SantaWishlistView: View {
    @EnvironmentObject private var store: FamilyStore
    let memberID: String
    @State private var reservation: GiftReservationRoute?
    private var gifts: [Gift] { store.state.gifts.filter { $0.owner == memberID && !$0.archived }.sorted { $0.created > $1.created } }

    var body: some View {
        ScrollView {
            if gifts.isEmpty {
                ContentUnavailableView("Lista este goală", systemImage: "gift", description: Text("Cadourile adăugate vor apărea aici."))
                    .padding(.top, 48)
            } else {
                LazyVStack(spacing: 0) {
                    ForEach(gifts) { gift in
                        GiftRow(gift: gift, edit: {}, reserve: { reservation = GiftReservationRoute(id: gift.id) })
                    }
                }
                .padding(.horizontal, 16)
            }
        }
        .navigationTitle(store.state.member(memberID)?.displayName ?? "Lista de dorințe")
        .navigationDestination(for: String.self) { GiftDetailView(giftID: $0) }
        .sheet(item: $reservation) { ReserveGiftView(giftID: $0.id) }
    }
}

private struct SantaSymbol: View {
    var size: CGFloat
    var symbol = "shuffle"
    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: size * 0.43, weight: .regular))
            .foregroundStyle(Color.accentColor)
            .frame(width: size, height: size)
            .background(Color.accentColor.opacity(0.08), in: RoundedRectangle(cornerRadius: size * 0.28))
            .accessibilityHidden(true)
    }
}

private func santaDateLabel(_ raw: String) -> String {
    let parser = DateFormatter()
    parser.locale = Locale(identifier: "en_US_POSIX")
    parser.calendar = Calendar(identifier: .gregorian)
    parser.dateFormat = "yyyy-MM-dd"
    guard let date = parser.date(from: raw) else { return raw }
    return date.formatted(.dateTime.day().month(.wide).year().locale(Locale(identifier: "ro_RO")))
}
