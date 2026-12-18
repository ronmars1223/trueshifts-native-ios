import XCTest
@testable import TrueShifts

final class RosterTests: XCTestCase {
    func testRoster() throws {
        let data = try Roster.fixture()
        XCTAssertEqual(data.jobs(data.today).map(\.clientId), ["c1","c2"])
        XCTAssertEqual(data.week.count, 7)
        XCTAssertTrue(data.jobs(data.week[2].id).isEmpty)
        XCTAssertEqual(data.jobs(data.week[1].id).first?.time, "22:00 – 06:00 (+1 day)")
    }
    func testStaleOffer() throws {
        var data = try Roster.fixture()
        let offer = try XCTUnwrap(data.shifts.first { $0.status == "offered" })
        data.respond(to: offer, accept: true)
        data.respond(to: offer, accept: false)
        XCTAssertEqual(data.jobs(offer.date).first?.status, "confirmed")
    }
    func testWrongWorker() throws {
        let data = try Roster.fixture()
        let other = Roster(today: data.today, workers: [.init(id:"w2",name:"Other")], clients: data.clients, shifts:data.shifts)
        XCTAssertTrue(other.jobs(data.today).isEmpty)
    }
}
