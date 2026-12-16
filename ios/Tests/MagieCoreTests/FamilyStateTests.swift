import Foundation
import XCTest
@testable import MagieCore

final class FamilyStateTests: XCTestCase {
    func testSeedUsesTheProvidedFamilyAndBook() throws {
        let state = FamilyState.seed()
        XCTAssertEqual(state.members.count, 12)
        XCTAssertEqual(Set(state.members.map(\.fullName)), Set([
            "Popescu Andreea", "Popescu Alexandru", "Popescu Albert", "Popescu Aris",
            "Popescu Iuliana", "Popescu Doru", "Marin Gavrila", "Marin Silvia",
            "Ionescu Timea", "Ionescu Alexandru", "Ionescu Eduard", "Ionescu Vladut"
        ]))
        XCTAssertTrue(state.members.allSatisfy { $0.day.isEmpty && $0.month.isEmpty })
        let book = try XCTUnwrap(state.gifts.first { $0.id == "libris-middle-england-andreea" })
        XCTAssertEqual(book.owner, "andreea")
        XCTAssertEqual(book.title, "Middle England – Jonathan Coe")
        XCTAssertEqual(book.assetName, "middle-england")
        XCTAssertNil(book.price)
        try state.validate()
    }

    func testTwoAlexandrusAreDistinguishable() {
        let state = FamilyState.seed()
        XCTAssertEqual(state.member("alexandru-popescu")?.displayName, "Alexandru Popescu")
        XCTAssertEqual(state.member("alexandru-ionescu")?.displayName, "Alexandru Ionescu")
        XCTAssertEqual(state.member("alexandru-popescu")?.initials, "AP")
        XCTAssertEqual(state.member("alexandru-ionescu")?.initials, "AI")
    }

    func testRecipientCannotDiscoverReservationThroughAvailability() throws {
        var state = FamilyState.seed()
        let gift = try XCTUnwrap(state.gift("g5"))
        XCTAssertTrue(state.reservations.contains { $0.gift == gift.id })
        XCTAssertNil(state.visibleReservation(for: gift.id))
        XCTAssertTrue(state.isAvailable(gift))
        state.current = "aris"
        XCTAssertNotNil(state.visibleReservation(for: gift.id))
        XCTAssertFalse(state.isAvailable(gift))
    }

    func testOwnGiftAndReservedGiftCannotBeReserved() {
        var state = FamilyState.seed()
        XCTAssertThrowsError(try state.reserve("g1", occasion: "Zi de naștere"))
        XCTAssertThrowsError(try state.reserve("g2", occasion: "Zi de naștere"))
        XCTAssertEqual(state.reservations.count, 4)
    }

    func testReserveBuyUnbuyAndCancel() throws {
        var state = FamilyState.seed()
        try state.reserve("g3", occasion: "Zi de naștere")
        let reservation = try XCTUnwrap(state.visibleReservation(for: "g3"))
        XCTAssertEqual(reservation.buyer, "andreea")
        try state.toggleBought(reservation.id)
        XCTAssertEqual(state.visibleReservation(for: "g3")?.status, .bought)
        try state.toggleBought(reservation.id)
        XCTAssertEqual(state.visibleReservation(for: "g3")?.status, .reserved)
        try state.cancelReservation(reservation.id)
        XCTAssertNil(state.visibleReservation(for: "g3"))
        try state.validate()
    }

    func testAnotherPersonaCannotChangeMyReservation() throws {
        var state = FamilyState.seed()
        state.current = "aris"
        XCTAssertThrowsError(try state.toggleBought("r1"))
        XCTAssertThrowsError(try state.cancelReservation("r1"))
        XCTAssertEqual(state.reservations.count, 4)
    }

    func testArchivePermissionsAndReservationBlock() throws {
        var state = FamilyState.seed()
        XCTAssertThrowsError(try state.toggleArchive("g3"))
        try state.toggleArchive("g1")
        state.current = "aris"
        XCTAssertThrowsError(try state.reserve("g1", occasion: "Crăciun"))
        XCTAssertFalse(state.isAvailable(try XCTUnwrap(state.gift("g1"))))
    }

    func testDuplicateURLUpdatesOnceAndKeepsNoteAndReservation() throws {
        var state = FamilyState.seed()
        let before = try XCTUnwrap(state.gift("g5"))
        let count = state.gifts.count
        let id = try state.saveGift(title: "Parfumul dorit", url: before.url + "#detalii", price: nil,
                                    note: "", imageData: nil, imageURL: nil)
        XCTAssertEqual(id, before.id)
        XCTAssertEqual(state.gifts.count, count)
        XCTAssertEqual(state.gift(id)?.note, before.note)
        XCTAssertEqual(state.gift(id)?.price, before.price)
        XCTAssertTrue(state.reservations.contains { $0.gift == id })
    }

    func testEditCanClearPriceAndNote() throws {
        var state = FamilyState.seed()
        _ = try state.saveGift(id: "g1", title: "Acuarele", url: "https://example.com/acuarele",
                               price: nil, note: "", imageData: nil, imageURL: nil)
        XCTAssertNil(state.gift("g1")?.price)
        XCTAssertEqual(state.gift("g1")?.note, "")
        XCTAssertEqual(state.gift("g1")?.title, "Acuarele")
    }

    func testEditingOthersGiftAndCollidingLinkAreRejected() throws {
        var state = FamilyState.seed()
        XCTAssertThrowsError(try state.saveGift(id: "g3", title: "Alt titlu", url: "https://example.com/a",
                                               price: nil, note: "", imageData: nil, imageURL: nil))
        let otherLink = try XCTUnwrap(state.gift("g5")?.url)
        XCTAssertThrowsError(try state.saveGift(id: "g1", title: "Alt titlu", url: otherLink,
                                               price: nil, note: "", imageData: nil, imageURL: nil))
    }

    func testNewCustomProfileAndItsDataSurviveRoundTrip() throws {
        var state = FamilyState.seed()
        let id = try state.addMember(name: "Ema", familyName: "", role: "", group: "custom")
        state.current = id
        let giftID = try state.saveGift(title: "O carte", url: "https://example.com/carte", price: 99,
                                        note: "Ediția în română", imageData: Data([1, 2, 3]), imageURL: nil)
        try state.reserve("g3", occasion: "Aniversare")
        let restored = try FamilyState.decode(state.encoded())
        XCTAssertEqual(restored, state)
        XCTAssertEqual(restored.member(id)?.name, "Ema")
        XCTAssertEqual(restored.gift(giftID)?.imageData, Data([1, 2, 3]))
        XCTAssertEqual(restored.current, id)
    }

    func testWebImageAndNumericBirthdayImport() throws {
        var object = try XCTUnwrap(JSONSerialization.jsonObject(with: FamilyState.seed().encoded()) as? [String: Any])
        var gifts = try XCTUnwrap(object["gifts"] as? [[String: Any]])
        gifts[0]["image"] = "data:image/png;base64,AQID"
        object["gifts"] = gifts
        var members = try XCTUnwrap(object["members"] as? [[String: Any]])
        members[0]["day"] = 29; members[0]["month"] = 2
        object["members"] = members
        let restored = try FamilyState.decode(JSONSerialization.data(withJSONObject: object))
        XCTAssertEqual(restored.gifts[0].imageData, Data([1, 2, 3]))
        XCTAssertEqual(restored.members[0].day, "29")
        XCTAssertEqual(restored.members[0].month, "2")
    }

    func testInvalidImportedReferencesAndDuplicateReservationsAreRejected() {
        var state = FamilyState.seed()
        state.reservations.append(Reservation(gift: "g2", buyer: "aris", occasion: "Test"))
        XCTAssertThrowsError(try state.validate())
        state = .seed(); state.current = "missing"
        XCTAssertThrowsError(try state.validate())
        state = .seed(); state.gifts[0].owner = "missing"
        XCTAssertThrowsError(try state.validate())
        state = .seed(); state.version = 100
        XCTAssertThrowsError(try state.validate())
    }

    func testBirthdayValidationWithoutInventingBirthYear() {
        XCTAssertTrue(FamilyState.validBirthday(day: "", month: ""))
        XCTAssertTrue(FamilyState.validBirthday(day: "29", month: "2"))
        XCTAssertFalse(FamilyState.validBirthday(day: "31", month: "4"))
        XCTAssertFalse(FamilyState.validBirthday(day: "", month: "2"))
        XCTAssertFalse(FamilyState.validBirthday(day: "0", month: "1"))
    }

    func testInvalidTitlePriceAndOccasionDoNotCreateRecords() {
        var state = FamilyState.seed()
        let count = state.gifts.count
        XCTAssertThrowsError(try state.saveGift(title: " ", url: "https://example.com", price: nil, note: "", imageData: nil, imageURL: nil))
        XCTAssertThrowsError(try state.saveGift(title: "Carte", url: "https://example.com", price: -.infinity, note: "", imageData: nil, imageURL: nil))
        XCTAssertThrowsError(try state.reserve("g3", occasion: " "))
        XCTAssertEqual(state.gifts.count, count)
        XCTAssertEqual(state.reservations.count, 4)
    }

    func testHTTPSURLNormalizationAndCanonicalDuplicates() throws {
        XCTAssertEqual(try GiftURL.normalize("  Example.com/gift#details ").absoluteString, "https://example.com/gift")
        XCTAssertEqual(GiftURL.canonical("https://example.com/gift/"), GiftURL.canonical("https://EXAMPLE.com/gift"))
        XCTAssertNotEqual(GiftURL.canonical("https://example.com/gift?id=1"), GiftURL.canonical("https://example.com/gift?id=2"))
    }

    func testUnsafeURLsAreRejected() {
        for value in ["javascript:alert(1)", "data:image/png;base64,AQID", "file:///tmp/a", "http://example.com", "https://localhost/a", "https://192.168.1.1/a", "https://127.0.0.1", "https://[::1]/", "https://printer.local/a", "https://person:secret@example.com", "https://example.com:8080/a"] {
            XCTAssertThrowsError(try GiftURL.normalize(value), value)
        }
    }
}
