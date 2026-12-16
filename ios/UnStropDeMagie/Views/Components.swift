import SwiftUI
import UIKit

enum MagieStyle {
    static let groups: [(id: String, title: String)] = [
        ("popescu", "Familia Popescu"), ("paterni", "Bunici paterni"),
        ("materni", "Bunici materni"), ("ionescu", "Familia Ionescu"), ("other", "Alți membri")
    ]
    static func price(_ value: Double) -> String {
        value.formatted(.currency(code: "RON").locale(Locale(identifier: "ro_RO")))
    }
}

struct MemberAvatar: View {
    var person: FamilyMember
    var size: CGFloat = 40
    private let colors: [Color] = [.orange, .green, .blue, .purple]
    var body: some View {
        let color = colors[abs(person.color % colors.count)]
        Text(person.initials)
            .font(.system(size: size * 0.34, weight: .semibold, design: .rounded))
            .foregroundStyle(.primary)
            .frame(width: size, height: size)
            .background(color.opacity(0.13), in: Circle())
            .accessibilityHidden(true)
    }
}

struct GiftImage: View {
    let gift: Gift
    var body: some View {
        Group {
            if let data = gift.imageData, let image = UIImage(data: data) {
                Image(uiImage: image).resizable().scaledToFit()
            } else if let raw = gift.imageUrl, let url = try? GiftURL.normalize(raw), !raw.hasPrefix("/") {
                AsyncImage(url: url) { phase in
                    if let image = phase.image { image.resizable().scaledToFit() }
                    else { fallbackImage }
                }
            } else { fallbackImage }
        }
        .accessibilityHidden(true)
    }
    private var isKnownBook: Bool {
        guard let url = gift.link else { return false }
        return ["libris.ro", "www.libris.ro"].contains(url.host?.lowercased() ?? "")
            && url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/")) == "carte/middle-england-jonathan-coe/21597967"
    }
    @ViewBuilder private var fallbackImage: some View {
        if isKnownBook {
            Image("middle-england").resizable().scaledToFit()
        } else {
            ZStack {
                Color(.tertiarySystemFill)
                VStack(spacing: 8) {
                    Image(systemName: "photo").font(.system(size: 28, weight: .light))
                    Text("Fără imagine").font(.caption).lineLimit(1).minimumScaleFactor(0.7)
                }
                .foregroundStyle(.secondary)
                .padding(8)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
}

struct PrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .frame(maxWidth: .infinity, minHeight: 50)
            .foregroundStyle(Color("OnAccent"))
            .background(Color.accentColor.opacity(configuration.isPressed ? 0.72 : 1), in: RoundedRectangle(cornerRadius: 16))
    }
}

struct ProfileToolbarButton: View {
    @EnvironmentObject private var store: FamilyStore
    @State private var showProfile = false
    var body: some View {
        Button { showProfile = true } label: {
            MemberAvatar(person: store.state.currentMember, size: 32)
                .frame(minWidth: 44, minHeight: 44)
        }
        .accessibilityLabel("Profil")
        .accessibilityIdentifier("profile")
        .sheet(isPresented: $showProfile) { ProfileView() }
    }
}

struct GiftEditorRoute: Identifiable {
    let id = UUID()
    var gift: Gift?
}

struct GiftReservationRoute: Identifiable {
    var id: String
}

struct InlineNotice: View {
    var text: String
    var symbol: String = "info.circle"
    var body: some View {
        Label(text, systemImage: symbol)
            .font(.footnote)
            .foregroundStyle(.secondary)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityElement(children: .combine)
    }
}
