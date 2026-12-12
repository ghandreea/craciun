import Foundation

public struct FamilyMember: Identifiable, Codable, Hashable, Sendable {
    public var id: String
    public var name: String
    public var familyName: String
    public var fullName: String
    public var nickname: String?
    public var role: String
    public var group: String
    public var color: Int
    public var day: String
    public var month: String

    public var displayName: String {
        if let nickname, !nickname.isEmpty { return "\(name) (\(nickname))" }
        return name == "Alexandru" ? "\(name) \(familyName)" : name
    }

    public var initials: String {
        let surname = familyName.first.map(String.init) ?? ""
        return String(name.prefix(1)) + surname
    }

    public init(id: String = UUID().uuidString, name: String, familyName: String,
                role: String = "", group: String = "other", color: Int = 0) {
        self.id = id
        self.name = name
        self.familyName = familyName
        self.fullName = "\(familyName) \(name)".trimmingCharacters(in: .whitespaces)
        self.role = role
        self.group = group
        self.color = color
        self.day = ""
        self.month = ""
    }

    enum CodingKeys: String, CodingKey {
        case id, name, familyName, fullName, nickname, role, group, color, day, month
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        name = try c.decode(String.self, forKey: .name)
        familyName = try c.decodeIfPresent(String.self, forKey: .familyName) ?? ""
        fullName = try c.decodeIfPresent(String.self, forKey: .fullName)
            ?? "\(familyName) \(name)".trimmingCharacters(in: .whitespaces)
        nickname = try c.decodeIfPresent(String.self, forKey: .nickname)
        role = try c.decodeIfPresent(String.self, forKey: .role) ?? ""
        group = try c.decodeIfPresent(String.self, forKey: .group) ?? "other"
        color = try c.decodeIfPresent(Int.self, forKey: .color) ?? 0
        day = Self.stringOrInteger(c, .day)
        month = Self.stringOrInteger(c, .month)
    }

    private static func stringOrInteger(_ c: KeyedDecodingContainer<CodingKeys>, _ key: CodingKeys) -> String {
        if let value = try? c.decode(String.self, forKey: key) { return value }
        if let value = try? c.decode(Int.self, forKey: key) { return String(value) }
        return ""
    }
}

public struct Gift: Identifiable, Codable, Equatable, Sendable {
    public var id: String
    public var owner: String
    public var title: String
    public var note: String
    public var price: Double?
    public var url: String
    public var imageData: Data?
    public var imageUrl: String?
    public var art: String
    /// Milliseconds since 1970, matching the existing web prototype.
    public var created: Double
    public var archived: Bool

    public var link: URL? { try? GiftURL.normalize(url) }
    public var merchant: String { link?.host?.replacingOccurrences(of: "www.", with: "") ?? "" }
    public var assetName: String {
        if imageUrl?.hasSuffix("/middle-england.jpg") == true { return "middle-england" }
        return ["paints", "headphones", "blocks", "book", "perfume", "racket", "mug", "speaker", "scarf"].contains(art) ? art : "surprise"
    }

    public init(id: String = UUID().uuidString, owner: String, title: String, note: String = "",
                price: Double? = nil, url: String, imageData: Data? = nil,
                imageUrl: String? = nil, art: String = "surprise",
                created: Double = Date().timeIntervalSince1970 * 1000, archived: Bool = false) {
        self.id = id; self.owner = owner; self.title = title; self.note = note
        self.price = price; self.url = url; self.imageData = imageData
        self.imageUrl = imageUrl; self.art = art; self.created = created; self.archived = archived
    }

    enum CodingKeys: String, CodingKey {
        case id, owner, title, note, price, url, imageData, imageUrl, image, art, created, archived
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        owner = try c.decode(String.self, forKey: .owner)
        title = try c.decode(String.self, forKey: .title)
        note = try c.decodeIfPresent(String.self, forKey: .note) ?? ""
        price = try c.decodeIfPresent(Double.self, forKey: .price)
        url = try c.decode(String.self, forKey: .url)
        imageData = try c.decodeIfPresent(Data.self, forKey: .imageData)
        imageUrl = try c.decodeIfPresent(String.self, forKey: .imageUrl)
        art = try c.decodeIfPresent(String.self, forKey: .art) ?? "surprise"
        created = try c.decodeIfPresent(Double.self, forKey: .created) ?? 0
        archived = try c.decodeIfPresent(Bool.self, forKey: .archived) ?? false
        if imageData == nil, let legacy = try c.decodeIfPresent(String.self, forKey: .image),
           legacy.hasPrefix("data:image/"), let comma = legacy.firstIndex(of: ",") {
            imageData = Data(base64Encoded: String(legacy[legacy.index(after: comma)...]))
        }
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id); try c.encode(owner, forKey: .owner)
        try c.encode(title, forKey: .title); try c.encode(note, forKey: .note)
        try c.encodeIfPresent(price, forKey: .price); try c.encode(url, forKey: .url)
        try c.encodeIfPresent(imageData, forKey: .imageData)
        try c.encodeIfPresent(imageUrl, forKey: .imageUrl)
        try c.encode(art, forKey: .art); try c.encode(created, forKey: .created)
        try c.encode(archived, forKey: .archived)
    }
}

public enum ReservationStatus: String, Codable, Sendable {
    case reserved, bought
}

public struct Reservation: Identifiable, Codable, Equatable, Sendable {
    public var id: String
    public var gift: String
    public var buyer: String
    public var occasion: String
    public var status: ReservationStatus

    public init(id: String = UUID().uuidString, gift: String, buyer: String,
                occasion: String, status: ReservationStatus = .reserved) {
        self.id = id; self.gift = gift; self.buyer = buyer
        self.occasion = occasion; self.status = status
    }
}

public enum MagieError: LocalizedError {
    case invalidLink, invalidTitle, invalidPrice, invalidData, missingMember
    case notOwner, ownGift, alreadyReserved, duplicateLink, archivedGift, notBuyer, invalidOccasion

    public var errorDescription: String? {
        switch self {
        case .invalidLink: return "Introdu un link HTTPS valid către un magazin."
        case .invalidTitle: return "Completează un titlu de maximum 90 de caractere."
        case .invalidPrice: return "Prețul trebuie să fie între 0 și 1.000.000 lei."
        case .invalidData: return "Fișierul nu conține date valide pentru acest prototip."
        case .missingMember: return "Membrul nu mai este disponibil."
        case .notOwner: return "Poți modifica doar cadourile tale."
        case .ownGift: return "Nu poți rezerva un cadou de pe lista ta."
        case .alreadyReserved: return "Cadoul este deja rezervat."
        case .duplicateLink: return "Ai deja un cadou cu acest link. Editează cadoul existent."
        case .archivedGift: return "Cadoul a fost arhivat."
        case .notBuyer: return "Poți modifica doar rezervările tale."
        case .invalidOccasion: return "Completează o ocazie de maximum 80 de caractere."
        }
    }
}

public enum GiftURL {
    public static func normalize(_ raw: String) throws -> URL {
        var value = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if !value.contains("://") { value = "https://" + value }
        guard value.count <= 2000, var c = URLComponents(string: value),
              c.scheme?.lowercased() == "https", let rawHost = c.host,
              c.user == nil, c.password == nil, c.port == nil || c.port == 443 else { throw MagieError.invalidLink }
        let host = rawHost.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "."))
        guard host.contains("."), !host.contains(":"),
              !host.hasSuffix(".local"), !host.hasSuffix(".localhost"),
              !host.split(separator: ".").allSatisfy({ Int($0) != nil }) else { throw MagieError.invalidLink }
        c.scheme = "https"; c.host = host; c.port = nil; c.fragment = nil
        guard let url = c.url else { throw MagieError.invalidLink }
        return url
    }

    public static func canonical(_ raw: String) -> String? {
        guard let url = try? normalize(raw), var c = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return nil }
        while c.path.hasSuffix("/") { c.path.removeLast() }
        return c.string
    }
}
