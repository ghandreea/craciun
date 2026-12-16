import SwiftUI

struct MemberPickerView: View {
    @EnvironmentObject private var store: FamilyStore
    @Environment(\.dismiss) private var dismiss
    @Binding var selectedMember: String?
    @State private var query = ""
    @State private var showAdd = false

    private var people: [FamilyMember] {
        store.state.members.filter { query.isEmpty || $0.fullName.localizedStandardContains(query) || ($0.nickname?.localizedStandardContains(query) ?? false) }
    }

    var body: some View {
        NavigationStack {
            List {
                if query.isEmpty {
                    Button {
                        selectedMember = nil; dismiss()
                    } label: {
                        HStack {
                            Label("Toate cadourile", systemImage: "square.grid.2x2")
                            Spacer()
                            if selectedMember == nil { Image(systemName: "checkmark").fontWeight(.semibold) }
                        }.frame(minHeight: 44)
                    }
                }
                ForEach(MagieStyle.groups, id: \.id) { group in
                    let members = people.filter { $0.group == group.id }
                    if !members.isEmpty {
                        Section(group.title) {
                            ForEach(members) { person in memberRow(person) }
                        }
                    }
                }
                // Custom groups from imported profiles remain reachable.
                let extra = people.filter { person in !MagieStyle.groups.contains { $0.id == person.group } }
                if !extra.isEmpty {
                    Section("Alți membri") { ForEach(extra) { memberRow($0) } }
                }
            }
            .searchable(text: $query, prompt: "Caută un membru")
            .navigationTitle("Liste")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Închide") { dismiss() } }
                ToolbarItem(placement: .primaryAction) {
                    Button { showAdd = true } label: { Image(systemName: "person.badge.plus") }
                        .accessibilityLabel("Adaugă membru")
                }
            }
            .sheet(isPresented: $showAdd) { AddMemberView() }
        }
    }

    private func memberRow(_ person: FamilyMember) -> some View {
        Button {
            selectedMember = person.id; dismiss()
        } label: {
            HStack(spacing: 12) {
                MemberAvatar(person: person)
                VStack(alignment: .leading, spacing: 3) {
                    Text(person.fullName).foregroundStyle(.primary)
                    if !person.role.isEmpty { Text(person.role).font(.caption).foregroundStyle(.secondary) }
                }
                Spacer()
                if selectedMember == person.id { Image(systemName: "checkmark").fontWeight(.semibold) }
            }.frame(minHeight: 48)
        }
        .accessibilityLabel("Lista de cadouri: \(person.fullName)")
    }
}

struct AddMemberView: View {
    @EnvironmentObject private var store: FamilyStore
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var surname = ""
    @State private var role = ""
    @State private var group = "other"
    @State private var error: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Prenume", text: $name).textContentType(.givenName)
                    TextField("Nume de familie", text: $surname).textContentType(.familyName)
                    TextField("Relație (opțional)", text: $role)
                    Picker("Grup", selection: $group) {
                        ForEach(MagieStyle.groups, id: \.id) { Text($0.title).tag($0.id) }
                    }
                }
                if let error { Section { Text(error).font(.footnote).foregroundStyle(.red) } }
            }
            .navigationTitle("Adaugă membru").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Renunță") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Adaugă") {
                        if store.update({ _ = try $0.addMember(name: name, familyName: surname, role: role, group: group) }) { dismiss() }
                        else { error = store.errorMessage; store.errorMessage = nil }
                    }
                    .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }
    }
}
