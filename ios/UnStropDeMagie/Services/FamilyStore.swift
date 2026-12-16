import Foundation
import SwiftUI

/// Local prototype storage. No sign-in or shared server is implied by a selected persona.
@MainActor
final class FamilyStore: ObservableObject {
    @Published private(set) var state: FamilyState
    @Published var errorMessage: String?
    @Published private(set) var needsRecovery = false
    private let fileURL: URL?

    init(inMemory: Bool = false) {
        if inMemory {
            fileURL = nil
            state = .seed()
            return
        }
        let directory = URL.applicationSupportDirectory.appendingPathComponent("UnStropDeMagie", isDirectory: true)
        let url = directory.appendingPathComponent("family.json")
        fileURL = url
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            if FileManager.default.fileExists(atPath: url.path) {
                state = try FamilyState.decode(Data(contentsOf: url))
            } else {
                state = .seed()
                try state.encoded().write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            }
        } catch {
            state = .seed()
            needsRecovery = true
            errorMessage = "Datele salvate nu au putut fi deschise. Fișierul original a fost păstrat. Importă o copie validă din Profil pentru a continua."
        }
    }

    @discardableResult
    func update(_ change: (inout FamilyState) throws -> Void) -> Bool {
        do {
            guard !needsRecovery else {
                throw CocoaError(.fileReadCorruptFile)
            }
            var next = state
            try change(&next)
            try persist(next)
            state = next
            return true
        } catch {
            errorMessage = needsRecovery
                ? "Importă o copie validă din Profil. Datele originale sunt păstrate."
                : error.localizedDescription
            return false
        }
    }

    func importData(_ data: Data) -> Bool {
        do {
            let next = try FamilyState.decode(data)
            if let fileURL, FileManager.default.fileExists(atPath: fileURL.path) {
                // Preserve the previous bytes even when recovering a damaged store.
                let old = try Data(contentsOf: fileURL)
                try old.write(to: fileURL.deletingPathExtension().appendingPathExtension("previous.json"),
                              options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            }
            try persist(next)
            needsRecovery = false
            state = next
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    private func persist(_ next: FamilyState) throws {
        try next.validate()
        let data = try next.encoded()
        guard data.count <= 20_000_000 else { throw MagieError.invalidData }
        if let fileURL {
            try data.write(to: fileURL, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        }
    }
}
