import SwiftUI
import PhotosUI
import UIKit

struct GiftEditorView: View {
    @EnvironmentObject private var store: FamilyStore
    @Environment(\.dismiss) private var dismiss
    let gift: Gift?
    @State private var url: String
    @State private var title: String
    @State private var note: String
    @State private var price: String
    @State private var imageData: Data?
    @State private var imageURL: String?
    @State private var titleEdited: Bool
    @State private var imageEdited = false
    @State private var photo: PhotosPickerItem?
    @State private var isImporting = false
    @State private var isLoadingPhoto = false
    @State private var photoRequestID = UUID()
    @State private var importMessage = ""
    @State private var importID = UUID()
    @State private var retry = 0
    @State private var showDiscard = false
    @State private var validationMessage: String?
    @FocusState private var focused: Field?
    private enum Field: Hashable { case link, title, price, note }

    init(gift: Gift? = nil) {
        self.gift = gift
        _url = State(initialValue: gift?.url ?? "")
        _title = State(initialValue: gift?.title ?? "")
        _note = State(initialValue: gift?.note ?? "")
        _price = State(initialValue: gift?.price.map { String(format: "%g", $0) } ?? "")
        _imageData = State(initialValue: gift?.imageData)
        _imageURL = State(initialValue: gift?.imageUrl)
        _titleEdited = State(initialValue: gift != nil)
    }

    private var hasChanges: Bool {
        url != (gift?.url ?? "") || title != (gift?.title ?? "") || note != (gift?.note ?? "") || imageEdited
            || price != (gift?.price.map { String(format: "%g", $0) } ?? "")
    }
    private var canSave: Bool {
        !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && (try? GiftURL.normalize(url)) != nil && !isImporting && !isLoadingPhoto
    }
    private var previewGift: Gift {
        Gift(owner: store.state.current, title: title, url: url, imageData: imageData, imageUrl: imageURL, art: gift?.art ?? "surprise")
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack(alignment: .center) {
                        TextField("https://magazin.ro/produs", text: $url)
                            .keyboardType(.URL).textContentType(.URL)
                            .textInputAutocapitalization(.never).autocorrectionDisabled()
                            .focused($focused, equals: .link).submitLabel(.go)
                            .onSubmit { retry += 1 }
                            .accessibilityLabel("Link cadou").accessibilityIdentifier("giftURL")
                        if isImporting {
                            ProgressView().accessibilityLabel("Preluăm datele cadoului")
                        } else {
                            Button("Preia") { focused = nil; retry += 1 }
                                .disabled((try? GiftURL.normalize(url)) == nil)
                                .frame(minHeight: 44)
                        }
                    }
                    if !importMessage.isEmpty {
                        Text(importMessage).font(.footnote).foregroundStyle(.secondary)
                            .accessibilityAddTraits(.updatesFrequently)
                    }
                } header: { Text("Link") } footer: {
                    if gift == nil && importMessage.isEmpty { Text("Lipește un link pentru titlu și imagine.") }
                }
                Section {
                    PhotosPicker(selection: $photo, matching: .images, photoLibrary: .shared()) {
                        HStack(spacing: 16) {
                            GiftImage(gift: previewGift).frame(width: 76, height: 86)
                                .background(Color(.tertiarySystemFill), in: RoundedRectangle(cornerRadius: 12))
                            if isLoadingPhoto { ProgressView() }
                            else { Label("Schimbă imaginea", systemImage: "photo") }
                        }.frame(minHeight: 90)
                    }
                    TextField("Titlu", text: Binding(get: { title }, set: { title = $0; titleEdited = true }))
                        .focused($focused, equals: .title)
                        .accessibilityIdentifier("giftTitle")
                    HStack {
                        TextField("Preț (opțional)", text: $price)
                            .keyboardType(.decimalPad).focused($focused, equals: .price)
                        Text("lei").foregroundStyle(.secondary)
                    }
                    TextField("Notiță (opțional)", text: $note, axis: .vertical)
                        .lineLimit(3...6).focused($focused, equals: .note)
                }
                if let validationMessage {
                    Section { Text(validationMessage).foregroundStyle(.red).font(.footnote) }
                }
            }
            .navigationTitle(gift == nil ? "Adaugă cadou" : "Editează cadoul")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Renunță") { if hasChanges { showDiscard = true } else { dismiss() } }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(gift == nil ? "Adaugă" : "Salvează", action: save)
                        .fontWeight(.semibold).disabled(!canSave)
                        .accessibilityIdentifier("saveGift")
                }
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Gata") { focused = nil }
                }
            }
            .interactiveDismissDisabled(hasChanges)
            .confirmationDialog("Renunți la modificări?", isPresented: $showDiscard, titleVisibility: .visible) {
                Button("Renunță la modificări", role: .destructive) { dismiss() }
            }
            .task(id: "\(url)\n\(retry)") {
                // Changing the URL cancels the previous request and invalidates its result.
                let id = UUID(); importID = id; isImporting = false
                let raw = url
                importMessage = ""
                if gift == nil {
                    if !titleEdited { title = "" }
                    if !imageEdited { imageData = nil; imageURL = nil }
                }
                guard let link = try? GiftURL.normalize(raw), raw != gift?.url || retry > 0 else { return }
                isImporting = true
                do { try await Task.sleep(for: .milliseconds(550)) } catch {
                    if importID == id { isImporting = false }
                    return
                }
                guard !Task.isCancelled, importID == id else { return }
                importMessage = "Preluăm titlul și imaginea…"
                do {
                    let result = try await LinkPreviewService.fetch(link)
                    guard !Task.isCancelled, importID == id, raw == url else { return }
                    if !titleEdited, let fetchedTitle = result.title, !fetchedTitle.isEmpty {
                        title = String(fetchedTitle.prefix(90))
                    }
                    if !imageEdited, let fetchedImage = result.imageData {
                        imageData = fetchedImage; imageURL = nil
                    }
                    let hasTitle = result.title?.isEmpty == false
                    importMessage = hasTitle && result.imageData != nil ? "Titlu și imagine preluate"
                        : hasTitle ? "Titlu preluat. Poți adăuga o imagine."
                        : "Completează titlul și imaginea manual."
                } catch {
                    guard !Task.isCancelled, importID == id else { return }
                    importMessage = "Nu am putut prelua datele. Completează-le manual sau încearcă din nou."
                }
                if importID == id { isImporting = false }
            }
            .task(id: photo) {
                guard let photo else { return }
                let id = UUID(); photoRequestID = id
                isLoadingPhoto = true
                defer { if photoRequestID == id { isLoadingPhoto = false } }
                do {
                    guard let data = try await photo.loadTransferable(type: Data.self), data.count <= 20_000_000,
                          let image = UIImage(data: data), let jpeg = ImageCompression.jpeg(image) else {
                        validationMessage = "Alege o imagine de maximum 20 MB."; return
                    }
                    guard !Task.isCancelled else { return }
                    imageData = jpeg; imageURL = nil; imageEdited = true
                    validationMessage = nil
                } catch {
                    if !Task.isCancelled { validationMessage = "Imaginea nu a putut fi deschisă." }
                }
            }
        }
    }

    private func save() {
        focused = nil
        let priceText = price.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: ",", with: ".")
        let parsedPrice = priceText.isEmpty ? nil : Double(priceText)
        guard priceText.isEmpty || parsedPrice != nil else {
            validationMessage = "Introdu un preț valid în lei."; return
        }
        if store.update({ state in
            _ = try state.saveGift(id: gift?.id, title: title, url: url, price: parsedPrice,
                                  note: note, imageData: imageData, imageURL: imageURL, art: gift?.art ?? "surprise")
        }) {
            dismiss()
        } else {
            validationMessage = store.errorMessage
            store.errorMessage = nil
        }
    }
}

#Preview("Adaugă cadou") {
    GiftEditorView().environmentObject(FamilyStore(inMemory: true))
}
