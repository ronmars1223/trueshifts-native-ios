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

@MainActor final class PerformanceTests: XCTestCase {
    func testLateReplyAndPrivateFields() async throws {
        let demo = DemoRatings()
        let store = PerformanceStore()
        await store.connect("w1") { method, path, json in
            let stale = try await demo.session("w1")(method,path,json)
            await store.connect("w2", using: demo.session("w2"))
            return stale
        }
        XCTAssertEqual(store.snapshot?.history.map(\.id), ["b1"])
        let response = try await demo.session("w1")("GET","/api/workspace",nil)
        let dirty = String(decoding: response.1, as: UTF8.self)
            .replacingOccurrences(of: "\"a1\"", with: "\"a1\",\"managementNote\":\"staff-only\",\"author\":\"supervisor-only\"")
        XCTAssertTrue(dirty.contains("staff-only"))
        let clean = try JSONDecoder().decode(PerformanceSnapshot.self, from: Data(dirty.utf8))
        let encoded = String(decoding: try JSONEncoder().encode(clean), as: UTF8.self)
        XCTAssertFalse(encoded.contains("staff-only"))
        XCTAssertFalse(encoded.contains("supervisor-only"))
        await store.connect("w2") { _,_,_ in (401,Data()) }
        XCTAssertNil(store.snapshot)
    }

    func testBoundaryAndExclusion() async throws {
        let service = DemoRatings()
        let store = PerformanceStore()
        await store.connect("w1", using: service.session("w1"))
        let view = try XCTUnwrap(store.snapshot)
        XCTAssertEqual(view.history.map(\.id), ["a1","a2","a3","a4","a5"])
        XCTAssertEqual(view.recent.map(\.id), ["a1","a2","a4"])
        XCTAssertEqual(view.counted.count, 4)
        XCTAssertEqual(PerformanceSnapshot.mean(view.counted), "3.5")
        XCTAssertEqual(PerformanceSnapshot.mean(view.recent), "4.0")
        XCTAssertEqual(view.history.map(\.outcome), [nil,nil,"Excluded from averages","Rating retained","Under review"])
        XCTAssertEqual(view.history.map(\.label), ["5 stars · Excellent", "4 stars · Good", "1 star · Unsatisfactory", "3 stars · Meets expectations", "2 stars · Needs improvement"])
        XCTAssertNil(Concern("a", "   "))
        XCTAssertNil(Concern("a", String(repeating:"🙂",count:301)))
        XCTAssertNotNil(Concern("a", String(repeating:"🙂",count:300)))
    }

    func testIsolationAndDuplicates() async throws {
        let service = DemoRatings()
        let session = service.session("w1")
        let body = try JSONEncoder().encode(Concern("a1","Check shift"))
        let invalid = try await service.session("w2")("POST","/api/ratings/concern",body)
        XCTAssertEqual(invalid.0, 404)
        let store = PerformanceStore()
        await store.connect("w1", using: session)
        store.selection = store.snapshot?.history.first
        store.draft = "Check shift"
        await store.submit()
        XCTAssertEqual(store.snapshot?.history.first?.outcome, "Under review")
        let repeatPost = try await session("POST","/api/ratings/concern",body)
        XCTAssertEqual(repeatPost.0,409)
        store.draft = "Private"
        await store.connect("w2", using: service.session("w2"))
        XCTAssertEqual(store.snapshot?.history.map(\.id),["b1"])
        XCTAssertEqual(store.draft,"")
        store.clear()
        XCTAssertNil(store.snapshot)
        await store.connect("w2", using: session)
        XCTAssertNil(store.snapshot)
        await store.connect("w3", using: service.session("w3"))
        XCTAssertEqual(store.snapshot?.history.count,0)
    }

    func testLostReplyAndConflict() async throws {
        for conflict in [true,false] {
            let send = DemoRatings().session("w1")
            let store = PerformanceStore()
            var paths:[String] = []
            await store.connect("w1") { method, path, data in
                paths.append(path)
                let reply = try await send(method,path,data)
                if method == "POST" {
                    let object = try XCTUnwrap(JSONSerialization.jsonObject(with: data!) as? [String:String])
                    XCTAssertEqual(object,["id":"a1","concern":"Check"])
                    if conflict { return (409,Data()) }
                    throw URLError(.timedOut)
                }
                return reply
            }
            store.selection = store.snapshot?.history.first
            store.draft = "Check"
            await store.submit()
            XCTAssertEqual(paths,["/api/workspace","/api/ratings/concern","/api/workspace"])
            XCTAssertEqual(store.snapshot?.history.first?.outcome,"Under review")
        }
    }
}
