import Foundation

public struct SecretSantaExchange: Identifiable, Codable, Equatable, Sendable {
    public var id: String
    public var name: String
    public var date: String
    public var budget: Double?
    public var participants: [String]
    public var createdBy: String
    public var assignments: [String: String]?

    public init(id: String = UUID().uuidString, name: String, date: String, budget: Double?,
                participants: [String], createdBy: String, assignments: [String: String]? = nil) {
        self.id = id; self.name = name; self.date = date; self.budget = budget
        self.participants = participants; self.createdBy = createdBy; self.assignments = assignments
    }
}

public enum SecretSantaError: LocalizedError {
    case invalidName, invalidDate, invalidBudget, invalidParticipants, cannotDraw, drawFailed

    public var errorDescription: String? {
        switch self {
        case .invalidName: return "Completează un nume de maximum 60 de caractere."
        case .invalidDate: return "Alege o dată validă."
        case .invalidBudget: return "Bugetul trebuie să fie între 1 și 1.000.000 lei."
        case .invalidParticipants: return "Alege cel puțin 3 membri diferiți ai familiei."
        case .cannotDraw: return "Doar organizatorul poate extrage numele, o singură dată."
        case .drawFailed: return "Extragerea nu a reușit. Încearcă din nou."
        }
    }
}

extension FamilyState {
    public var visibleSantaExchanges: [SecretSantaExchange] {
        (santaExchanges ?? []).filter { $0.createdBy == current || $0.participants.contains(current) }
    }

    /// Presentation privacy only. Production requires authenticated accounts and a shared server.
    public func secretSantaRecipient(exchangeID: String) -> FamilyMember? {
        guard let exchange = santaExchanges?.first(where: { $0.id == exchangeID }),
              exchange.participants.contains(current), let recipient = exchange.assignments?[current] else { return nil }
        return member(recipient)
    }

    @discardableResult
    public mutating func createSecretSanta(name: String, date: String, budget: Double?, participants: [String]) throws -> String {
        let name = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty, name.count <= 60 else { throw SecretSantaError.invalidName }
        guard Self.validSantaDate(date) else { throw SecretSantaError.invalidDate }
        guard budget.map({ $0.isFinite && (1...1_000_000).contains($0) }) ?? true else { throw SecretSantaError.invalidBudget }
        guard participants.count >= 3, Set(participants).count == participants.count,
              participants.allSatisfy({ member($0) != nil }) else { throw SecretSantaError.invalidParticipants }
        let exchange = SecretSantaExchange(name: name, date: date, budget: budget,
                                          participants: participants, createdBy: current)
        santaExchanges = [exchange] + (santaExchanges ?? [])
        return exchange.id
    }

    public mutating func drawSecretSanta(_ id: String) throws {
        guard var exchanges = santaExchanges, let index = exchanges.firstIndex(where: { $0.id == id }),
              exchanges[index].createdBy == current, exchanges[index].assignments == nil else { throw SecretSantaError.cannotDraw }
        let ids = exchanges[index].participants
        guard ids.count >= 3, Set(ids).count == ids.count,
              ids.allSatisfy({ member($0) != nil }) else { throw SecretSantaError.invalidParticipants }
        // Rejection sampling retains equally likely valid draws and prevents self-assignment.
        for _ in 0..<128 {
            let recipients = ids.shuffled()
            if zip(ids, recipients).allSatisfy({ $0.0 != $0.1 }) {
                exchanges[index].assignments = Dictionary(uniqueKeysWithValues: zip(ids, recipients))
                santaExchanges = exchanges
                return
            }
        }
        throw SecretSantaError.drawFailed
    }

    static func validSantaDate(_ value: String) -> Bool {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyy-MM-dd"
        formatter.isLenient = false
        guard value.count == 10, let date = formatter.date(from: value) else { return false }
        return formatter.string(from: date) == value
    }

    func validateSecretSanta() throws {
        let exchanges = santaExchanges ?? []
        guard Set(exchanges.map(\.id)).count == exchanges.count else { throw MagieError.invalidData }
        for exchange in exchanges {
            let ids = Set(exchange.participants)
            guard !exchange.id.isEmpty, !exchange.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                  exchange.name.count <= 60, Self.validSantaDate(exchange.date),
                  exchange.budget.map({ $0.isFinite && (1...1_000_000).contains($0) }) ?? true,
                  member(exchange.createdBy) != nil, ids.count >= 3, ids.count == exchange.participants.count,
                  exchange.participants.allSatisfy({ member($0) != nil }) else { throw MagieError.invalidData }
            if let assignments = exchange.assignments {
                guard Set(assignments.keys) == ids, Set(assignments.values) == ids,
                      assignments.allSatisfy({ $0.key != $0.value }) else { throw MagieError.invalidData }
            }
        }
    }
}
