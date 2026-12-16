import SwiftUI

struct ReserveGiftView: View {
    @EnvironmentObject private var store: FamilyStore
    @Environment(\.dismiss) private var dismiss
    let giftID: String
    @State private var occasion = "christmas"
    @State private var custom = ""
    @State private var error: String?
    private var christmas: String { "Crăciun \(Calendar.current.component(.year, from: Date()))" }

    var body: some View {
        NavigationStack {
            Form {
                if let gift = store.state.gift(giftID) {
                    Section {
                        HStack(spacing: 16) {
                            GiftImage(gift: gift).frame(width: 64, height: 72)
                            VStack(alignment: .leading, spacing: 6) {
                                Text(gift.title).fontWeight(.semibold)
                                Text(store.state.member(gift.owner)?.displayName ?? "").foregroundStyle(.secondary)
                            }
                        }
                    }
                    Section {
                        Picker("Ocazie", selection: $occasion) {
                            Text(christmas).tag("christmas")
                            Text("Zi de naștere").tag("birthday")
                            Text("Altă ocazie").tag("custom")
                        }
                        if occasion == "custom" {
                            TextField("Numele ocaziei", text: $custom)
                        }
                    } footer: {
                        Text("\(store.state.member(gift.owner)?.displayName ?? "Destinatarul") nu vede rezervarea.")
                    }
                    if let error { Section { Text(error).font(.footnote).foregroundStyle(.red) } }
                } else {
                    ContentUnavailableView("Cadoul nu mai este disponibil", systemImage: "gift")
                }
            }
            .navigationTitle("Rezervă cadoul").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Renunță") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Rezervă") {
                        let label = occasion == "christmas" ? christmas : occasion == "birthday" ? "Zi de naștere" : custom
                        if store.update({ try $0.reserve(giftID, occasion: label) }) { dismiss() }
                        else { error = store.errorMessage; store.errorMessage = nil }
                    }
                    .fontWeight(.semibold)
                    .disabled(store.state.gift(giftID) == nil || (occasion == "custom" && custom.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty))
                }
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }
}
