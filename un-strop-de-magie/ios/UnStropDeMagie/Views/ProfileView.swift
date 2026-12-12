import SwiftUI
import UniformTypeIdentifiers

struct ProfileView: View {
    @EnvironmentObject private var store: FamilyStore
    @Environment(\.dismiss) private var dismiss
    @State private var showBirthday = false
    @State private var showImport = false
    @State private var importBytes: Data?
    @State private var confirmImport = false
    @State private var exportDocument: FamilyDocument?
    @State private var showExport = false
    @State private var message: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack(spacing: 16) {
                        MemberAvatar(person: store.state.currentMember, size: 56)
                        VStack(alignment: .leading, spacing: 5) {
                            Text(store.state.currentMember.fullName).font(.headline)
                            Text(store.state.currentMember.role).font(.subheadline).foregroundStyle(.secondary)
                        }
                    }.padding(.vertical, 8)
                }
                Section("Zi de naștere") {
                    Button { showBirthday = true } label: {
                        LabeledContent("Zi și lună", value: birthdayLabel)
                            .foregroundStyle(.primary)
                    }.frame(minHeight: 44)
                }
                Section {
                    Picker("Profil de test", selection: Binding(
                        get: { store.state.current },
                        set: { value in
                            if store.update({ state in
                                guard state.member(value) != nil else { throw MagieError.missingMember }
                                state.current = value
                            }) { dismiss() }
                            else { message = store.errorMessage; store.errorMessage = nil }
                        }
                    )) {
                        ForEach(store.state.members) { Text($0.fullName).tag($0.id) }
                    }
                } header: { Text("Prototip") } footer: {
                    Text("Datele rămân pe acest iPhone. Profilul ales este pentru testare.")
                }
                Section {
                    Button("Exportă datele prototipului", systemImage: "square.and.arrow.up") {
                        do {
                            exportDocument = FamilyDocument(data: try store.state.encoded())
                            showExport = true
                        } catch { message = error.localizedDescription }
                    }.disabled(store.needsRecovery)
                    Button("Importă date", systemImage: "square.and.arrow.down") { showImport = true }
                } footer: {
                    Text("Exportul include listele și rezervările de test. Importul înlocuiește datele de pe acest iPhone.")
                }
                if store.needsRecovery {
                    Section { InlineNotice(text: "Datele originale sunt păstrate. Importă o copie validă pentru a continua.", symbol: "exclamationmark.triangle") }
                }
            }
            .navigationTitle("Profil").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Gata") { dismiss() } } }
            .sheet(isPresented: $showBirthday) { BirthdayEditorView(person: store.state.currentMember) }
            .fileExporter(isPresented: $showExport, document: exportDocument, contentType: .json, defaultFilename: "familia-magie") { result in
                if case .failure(let error) = result { message = error.localizedDescription }
            }
            .fileImporter(isPresented: $showImport, allowedContentTypes: [.json]) { result in
                do {
                    let url = try result.get()
                    let access = url.startAccessingSecurityScopedResource()
                    defer { if access { url.stopAccessingSecurityScopedResource() } }
                    let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
                    guard size <= 20_000_000 else { throw MagieError.invalidData }
                    let data = try Data(contentsOf: url)
                    _ = try FamilyState.decode(data)
                    importBytes = data; confirmImport = true
                } catch { message = error.localizedDescription }
            }
            .confirmationDialog("Înlocuiești datele acestui prototip?", isPresented: $confirmImport, titleVisibility: .visible) {
                Button("Importă și înlocuiește", role: .destructive) {
                    if let data = importBytes, store.importData(data) { dismiss() }
                    else { message = store.errorMessage; store.errorMessage = nil }
                    importBytes = nil
                }
                Button("Renunță", role: .cancel) { importBytes = nil }
            } message: { Text("O copie a datelor anterioare va fi păstrată pe dispozitiv.") }
            .alert("Datele prototipului", isPresented: Binding(get: { message != nil }, set: { if !$0 { message = nil } })) {
                Button("OK", role: .cancel) { message = nil }
            } message: { Text(message ?? "") }
        }
    }

    private var birthdayLabel: String {
        let person = store.state.currentMember
        guard let day = Int(person.day), let month = Int(person.month), (1...12).contains(month) else { return "Adaugă" }
        return "\(day) \(BirthdayEditorView.months[month - 1])"
    }
}

private struct BirthdayEditorView: View {
    @EnvironmentObject private var store: FamilyStore
    @Environment(\.dismiss) private var dismiss
    let person: FamilyMember
    @State private var day: Int
    @State private var month: Int
    @State private var enabled: Bool
    @State private var error: String?
    static let months = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"]
    private var dayCount: Int { [31,29,31,30,31,30,31,31,30,31,30,31][month - 1] }

    init(person: FamilyMember) {
        self.person = person
        _day = State(initialValue: Int(person.day) ?? 1)
        _month = State(initialValue: Int(person.month) ?? 1)
        _enabled = State(initialValue: !person.day.isEmpty)
    }
    var body: some View {
        NavigationStack {
            Form {
                Toggle("Adaugă ziua de naștere", isOn: $enabled)
                if enabled {
                    Picker("Zi", selection: $day) {
                        ForEach(1...dayCount, id: \.self) { Text("\($0)").tag($0) }
                    }
                    Picker("Lună", selection: $month) {
                        ForEach(1...12, id: \.self) { Text(Self.months[$0 - 1]).tag($0) }
                    }.onChange(of: month) { _, _ in day = min(day, dayCount) }
                }
                if let error { Section { Text(error).font(.footnote).foregroundStyle(.red) } }
            }
            .navigationTitle("Zi de naștere").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Renunță") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Salvează") {
                        if store.update({ state in
                            guard let index = state.members.firstIndex(where: { $0.id == person.id }) else { throw MagieError.missingMember }
                            state.members[index].day = enabled ? String(day) : ""
                            state.members[index].month = enabled ? String(month) : ""
                        }) { dismiss() }
                        else { error = store.errorMessage; store.errorMessage = nil }
                    }
                }
            }
        }
        .presentationDetents([.medium, .large]).presentationDragIndicator(.visible)
    }
}
