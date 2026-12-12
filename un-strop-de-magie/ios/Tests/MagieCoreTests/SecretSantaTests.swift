import XCTest
@testable import MagieCore

final class SecretSantaTests: XCTestCase {
    func testExistingFamilyDataStillLoadsWithoutSecretSanta() throws {
        let state = FamilyState.seed()
        XCTAssertNil(state.santaExchanges)
        XCTAssertEqual(state.members.count, 12)
        XCTAssertTrue(state.visibleSantaExchanges.isEmpty)
    }

    func testDrawIsCompleteHasNoSelfAssignmentsAndSurvivesSaving() throws {
        for size in 3...12 {
            var state = FamilyState.seed()
            let participants = Array(state.members.prefix(size)).map(\.id)
            let id = try state.createSecretSanta(name: "Crăciun", date: "2026-12-25", budget: 150, participants: participants)
            try state.drawSecretSanta(id)
            let assignments = try XCTUnwrap(state.santaExchanges?.first?.assignments)
            XCTAssertEqual(Set(assignments.keys), Set(participants))
            XCTAssertEqual(Set(assignments.values), Set(participants))
            XCTAssertTrue(assignments.allSatisfy { $0.key != $0.value })
            let restored = try FamilyState.decode(state.encoded())
            XCTAssertEqual(restored.santaExchanges?.first?.assignments, assignments)
            XCTAssertEqual(restored.gifts, state.gifts)
        }
    }

    func testRecipientBelongsToCurrentProfileAndCannotBeRedrawn() throws {
        var state = FamilyState.seed()
        let participants = Array(state.members.prefix(3)).map(\.id)
        let id = try state.createSecretSanta(name: "Familie", date: "2026-12-25", budget: nil, participants: participants)
        XCTAssertNil(state.secretSantaRecipient(exchangeID: id))
        try state.drawSecretSanta(id)
        let assignments = try XCTUnwrap(state.santaExchanges?.first?.assignments)
        XCTAssertThrowsError(try state.drawSecretSanta(id))
        XCTAssertEqual(state.santaExchanges?.first?.assignments, assignments)
        for viewer in participants {
            state.current = viewer
            XCTAssertEqual(state.secretSantaRecipient(exchangeID: id)?.id, assignments[viewer])
        }
        state.current = state.members[3].id
        XCTAssertNil(state.secretSantaRecipient(exchangeID: id))
        XCTAssertTrue(state.visibleSantaExchanges.isEmpty)
    }

    func testOnlyOrganizerCanDraw() throws {
        var state = FamilyState.seed()
        let ids = Array(state.members.prefix(3)).map(\.id)
        let id = try state.createSecretSanta(name: "Familie", date: "2026-12-25", budget: nil, participants: ids)
        state.current = ids[1]
        XCTAssertThrowsError(try state.drawSecretSanta(id))
        XCTAssertNil(state.santaExchanges?.first?.assignments)
    }

    func testInvalidParticipantsDateAndBudgetLeaveFamilyUnchanged() throws {
        var state = FamilyState.seed()
        let original = state
        let ids = Array(state.members.prefix(3)).map(\.id)
        XCTAssertThrowsError(try state.createSecretSanta(name: "Test", date: "2026-12-25", budget: nil, participants: [ids[0], ids[0], ids[1]]))
        XCTAssertThrowsError(try state.createSecretSanta(name: "Test", date: "2026-12-25", budget: nil, participants: Array(ids.prefix(2))))
        XCTAssertThrowsError(try state.createSecretSanta(name: "Test", date: "2026-02-31", budget: nil, participants: ids))
        XCTAssertThrowsError(try state.createSecretSanta(name: "Test", date: "2026-12-25", budget: -1, participants: ids))
        XCTAssertThrowsError(try state.createSecretSanta(name: "Test", date: "2026-12-25", budget: .nan, participants: ids))
        XCTAssertEqual(state, original)
    }

    func testImportRejectsSelfAssignmentsAndDuplicateRecipients() throws {
        var state = FamilyState.seed()
        let ids = Array(state.members.prefix(3)).map(\.id)
        _ = try state.createSecretSanta(name: "Test", date: "2026-12-25", budget: nil, participants: ids)
        state.santaExchanges?[0].assignments = [ids[0]: ids[0], ids[1]: ids[2], ids[2]: ids[1]]
        XCTAssertThrowsError(try FamilyState.decode(state.encoded()))
        state.santaExchanges?[0].assignments = [ids[0]: ids[1], ids[1]: ids[2], ids[2]: ids[1]]
        XCTAssertThrowsError(try FamilyState.decode(state.encoded()))
    }
}
