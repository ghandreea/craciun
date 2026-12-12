import Foundation

public struct FamilyState: Codable, Equatable, Sendable {
    public var version: Int
    public var current: String
    public var members: [FamilyMember]
    public var gifts: [Gift]
    public var reservations: [Reservation]
    public var santaExchanges: [SecretSantaExchange]?

    public var currentMember: FamilyMember { members.first { $0.id == current }! }
    public func member(_ id: String) -> FamilyMember? { members.first { $0.id == id } }
    public func gift(_ id: String) -> Gift? { gifts.first { $0.id == id } }

    public static func seed() -> FamilyState {
        #if SWIFT_PACKAGE
        let resources = Bundle.module
        #else
        let resources = Bundle.main
        #endif
        guard let url = resources.url(forResource: "FamilySeed", withExtension: "json"),
              let data = try? Data(contentsOf: url), let state = try? decode(data) else {
            preconditionFailure("FamilySeed.json must be bundled and valid.")
        }
        return state
    }

    public static func decode(_ data: Data) throws -> FamilyState {
        guard data.count <= 20_000_000 else { throw MagieError.invalidData }
        let state = try JSONDecoder().decode(Self.self, from: data)
        try state.validate()
        return state
    }

    public func encoded() throws -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        return try encoder.encode(self)
    }

    public func validate() throws {
        try validateSecretSanta()
        guard version == 3, !members.isEmpty,
              Set(members.map(\.id)).count == members.count,
              Set(gifts.map(\.id)).count == gifts.count,
              Set(reservations.map(\.id)).count == reservations.count,
              Set(reservations.map(\.gift)).count == reservations.count,
              member(current) != nil else { throw MagieError.invalidData }
        for person in members {
            guard !person.id.isEmpty, !person.name.trimmingCharacters(in: .whitespaces).isEmpty,
                  person.name.count <= 80, person.familyName.count <= 80,
                  Self.validBirthday(day: person.day, month: person.month) else { throw MagieError.invalidData }
        }
        for gift in gifts {
            guard member(gift.owner) != nil, !gift.id.isEmpty,
                  !gift.title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                  gift.title.count <= 90, gift.note.count <= 500,
                  gift.price.map({ $0.isFinite && (0...1_000_000).contains($0) }) ?? true,
                  gift.created.isFinite, (gift.imageData?.count ?? 0) <= 5_000_000,
                  (try? GiftURL.normalize(gift.url)) != nil else { throw MagieError.invalidData }
        }
        for reservation in reservations {
            guard let gift = gift(reservation.gift), member(reservation.buyer) != nil,
                  gift.owner != reservation.buyer, !reservation.id.isEmpty,
                  !reservation.occasion.trimmingCharacters(in: .whitespaces).isEmpty,
                  reservation.occasion.count <= 80 else { throw MagieError.invalidData }
        }
    }

    public static func validBirthday(day: String, month: String) -> Bool {
        if day.isEmpty && month.isEmpty { return true }
        guard let day = Int(day), let month = Int(month), (1...12).contains(month), day >= 1 else { return false }
        return day <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
    }

    /// Presentation privacy in this local prototype; production must enforce this on the server.
    public func visibleReservation(for giftID: String, viewer: String? = nil) -> Reservation? {
        let viewer = viewer ?? current
        guard let gift = gift(giftID), gift.owner != viewer else { return nil }
        return reservations.first { $0.gift == giftID }
    }

    public func isAvailable(_ gift: Gift, viewer: String? = nil) -> Bool {
        !gift.archived && visibleReservation(for: gift.id, viewer: viewer) == nil
    }

    @discardableResult
    public mutating func saveGift(id: String? = nil, title: String, url: String, price: Double?,
                                 note: String, imageData: Data?, imageURL: String?, art: String = "surprise") throws -> String {
        let cleanTitle = title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanTitle.isEmpty, cleanTitle.count <= 90, note.count <= 500 else { throw MagieError.invalidTitle }
        guard price.map({ $0.isFinite && (0...1_000_000).contains($0) }) ?? true else { throw MagieError.invalidPrice }
        let link = try GiftURL.normalize(url).absoluteString
        var index: Int?
        if let id {
            guard let existing = gifts.firstIndex(where: { $0.id == id }), gifts[existing].owner == current else { throw MagieError.notOwner }
            index = existing
            if gifts.contains(where: { $0.id != id && $0.owner == current && GiftURL.canonical($0.url) == GiftURL.canonical(link) }) {
                throw MagieError.duplicateLink
            }
        } else {
            index = gifts.firstIndex { $0.owner == current && GiftURL.canonical($0.url) == GiftURL.canonical(link) }
        }
        if let index {
            gifts[index].title = cleanTitle
            gifts[index].url = link
            gifts[index].price = id == nil ? price ?? gifts[index].price : price
            if id != nil || !note.isEmpty { gifts[index].note = note }
            if let imageData { gifts[index].imageData = imageData; gifts[index].imageUrl = nil }
            else if let imageURL { gifts[index].imageUrl = imageURL; gifts[index].imageData = nil }
            if id == nil { gifts[index].archived = false }
            return gifts[index].id
        }
        let gift = Gift(owner: current, title: cleanTitle, note: note, price: price, url: link,
                        imageData: imageData, imageUrl: imageURL, art: art)
        gifts.insert(gift, at: 0)
        return gift.id
    }

    public mutating func toggleArchive(_ id: String) throws {
        guard let index = gifts.firstIndex(where: { $0.id == id }), gifts[index].owner == current else { throw MagieError.notOwner }
        gifts[index].archived.toggle()
    }

    public mutating func reserve(_ giftID: String, occasion: String) throws {
        guard let gift = gift(giftID) else { throw MagieError.invalidData }
        guard gift.owner != current else { throw MagieError.ownGift }
        guard !gift.archived else { throw MagieError.archivedGift }
        guard !reservations.contains(where: { $0.gift == giftID }) else { throw MagieError.alreadyReserved }
        let occasion = occasion.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !occasion.isEmpty, occasion.count <= 80 else { throw MagieError.invalidOccasion }
        reservations.append(Reservation(gift: giftID, buyer: current, occasion: occasion))
    }

    public mutating func toggleBought(_ id: String) throws {
        guard let index = reservations.firstIndex(where: { $0.id == id }), reservations[index].buyer == current else { throw MagieError.notBuyer }
        reservations[index].status = reservations[index].status == .bought ? .reserved : .bought
    }

    public mutating func cancelReservation(_ id: String) throws {
        guard let reservation = reservations.first(where: { $0.id == id }), reservation.buyer == current else { throw MagieError.notBuyer }
        reservations.removeAll { $0.id == id }
    }

    @discardableResult
    public mutating func addMember(name: String, familyName: String, role: String, group: String) throws -> String {
        let name = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let familyName = familyName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty, name.count <= 80, familyName.count <= 80 else { throw MagieError.missingMember }
        let person = FamilyMember(name: name, familyName: familyName, role: role, group: group, color: members.count % 4)
        members.append(person)
        return person.id
    }
}
