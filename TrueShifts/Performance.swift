import Foundation
import Combine

// Decode only the public worker projection. Agency-only fields never enter the UI model.
struct Rating: Codable, Identifiable {
    let id, date, client, site, role: String
    let score: Int
    let comment, decision, response: String?
    var concern: String?

    var label: String {
        let meanings = ["Unsatisfactory", "Needs improvement", "Meets expectations", "Good", "Excellent"]
        guard (1...5).contains(score) else { return "" }
        return "\(score) \(score == 1 ? "star" : "stars") · \(meanings[score - 1])"
    }
    var outcome: String? {
        switch decision {
        case "exclude": return "Excluded from averages"
        case "retain": return "Rating retained"
        default: return (concern ?? "").isEmpty ? nil : "Under review"
        }
    }
    var dateLabel: String {
        let f = PerformanceSnapshot.calendarFormatter()
        guard let d = f.date(from: date) else { return date }
        f.dateFormat = "d MMM yyyy"
        return f.string(from: d)
    }
}

struct PerformanceSnapshot: Codable {
    struct Worker: Codable { let id, name: String }
    let today: String
    let workers: [Worker]
    var performance: [Rating]
    var history: [Rating] {
        performance.filter { (1...5).contains($0.score) }.sorted { $0.date > $1.date }
    }
    var counted: [Rating] { history.filter { $0.decision != "exclude" } }
    static func calendarFormatter() -> DateFormatter {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = Calendar(identifier: .gregorian)
        f.timeZone = TimeZone(secondsFromGMT: 0)
        f.dateFormat = "yyyy-MM-dd"
        return f
    }
    var recent: [Rating] {
        let f = Self.calendarFormatter()
        guard let d = f.date(from: today),
              let first = f.calendar.date(byAdding: .day, value: -29, to: d) else { return [] }
        let since = f.string(from: first)
        return counted.filter { $0.date >= since && $0.date <= today }
    }
    static func mean(_ rows: [Rating]) -> String {
        guard !rows.isEmpty else { return "No ratings" }
        let avg = Double(rows.reduce(0) { $0 + $1.score }) / Double(rows.count)
        // JS toFixed rounds exact .25 and .75 ties upward.
        let tenths = avg * 10
        let v = (avg * 4).rounded() == avg * 4 ? tenths.rounded() / 10 : avg
        return String(format: "%.1f", v)
    }
}

struct Concern: Codable {
    let id, concern: String
    init?(_ id: String, _ text: String) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, text.utf16.count <= 600 else { return nil }
        self.id = id
        concern = trimmed
    }
}

// Bind the transport to one verified worker session. No global cookies or device-chosen worker IDs.
typealias WorkerRequest = @MainActor (_ method: String, _ path: String, _ json: Data?) async throws -> (Int, Data)

@MainActor final class PerformanceStore: ObservableObject {
    @Published private(set) var snapshot: PerformanceSnapshot?
    @Published private(set) var busy = false
    @Published private(set) var notice = ""
    @Published private(set) var workerID: String?
    @Published var selection: Rating?
    @Published var draft = ""
    private var request: WorkerRequest?
    private var generation = UUID()

    func clear() {
        generation = UUID()
        workerID = nil
        request = nil
        snapshot = nil
        busy = false
        notice = ""
        closeReview()
    }

    func closeReview() { selection = nil; draft = "" }

    func connect(_ worker: String, using send: @escaping WorkerRequest) async {
        clear()
        workerID = worker
        request = send
        await refresh()
    }

    func refresh() async {
        guard !busy, let request else { return }
        let key = generation
        busy = true
        notice = ""
        defer { if generation == key { busy = false } }
        await read(key, request)
    }

    private func read(_ key: UUID, _ send: WorkerRequest) async {
        let reply = try? await send("GET", "/api/workspace", nil)
        guard key == generation else { return }
        guard let reply, reply.0 == 200 else {
            if [401, 403].contains(reply?.0 ?? 0) { clear() }
            snapshot = nil
            notice = "Can’t verify this profile. Reconnect to refresh."
            return
        }
        apply(reply.1)
    }

    private func apply(_ data: Data) {
        guard let value = try? JSONDecoder().decode(PerformanceSnapshot.self, from: data),
              value.workers.count == 1, value.workers.first?.id == workerID else {
            clear()
            notice = "Profile unavailable. Sign in again."
            return
        }
        snapshot = value
    }

    func submit() async {
        guard !busy, let request, let selection,
              snapshot?.history.contains(where: { $0.id == selection.id && $0.outcome == nil }) == true,
              let body = Concern(selection.id, draft) else { return }
        let key = generation
        busy = true
        defer { if generation == key { busy = false } }
        let reply = try? await request("POST", "/api/ratings/concern", JSONEncoder().encode(body))
        guard generation == key else { return }
        closeReview()
        if let reply, reply.0 == 200 {
            apply(reply.1)
        } else if [401, 403].contains(reply?.0 ?? 0) {
            clear()
            notice = "Session ended. Sign in again."
            return
        } else {
            // Reconcile a conflict or lost response without replaying the mutation.
            await read(key, request)
        }
        guard key == generation, let snapshot else { return }
        let row = snapshot.history.first { $0.id == body.id }
        notice = row?.outcome == nil ? "Delivery unconfirmed. Check the rating before trying again."
            : (reply?.0 == 200 ? "Concern submitted for review." : "Updated from the latest rating history.")
    }
}

// Simulates the server only in this preview. Never use this selector to authorize real requests.
@MainActor final class DemoRatings: ObservableObject {
    private var records: [PerformanceSnapshot]
    init() {
        let url = Bundle.main.url(forResource: "performance", withExtension: "json")
        records = url.flatMap { try? Data(contentsOf: $0) }
            .flatMap { try? JSONDecoder().decode([PerformanceSnapshot].self, from: $0) } ?? []
    }
    var workers: [PerformanceSnapshot.Worker] { records.flatMap(\.workers) }
    func session(_ worker: String) -> WorkerRequest {
        { [self] method, path, data in
            guard let i = records.firstIndex(where: { $0.workers.first?.id == worker }) else { return (403, Data()) }
            switch (method, path) {
            case ("GET", "/api/workspace"): break
            case ("POST", "/api/ratings/concern"):
                let body = try JSONDecoder().decode(Concern.self, from: data ?? Data())
                guard let j = records[i].performance.firstIndex(where: { $0.id == body.id }) else { return (404, Data()) }
                guard records[i].performance[j].outcome == nil else { return (409, Data()) }
                guard let valid = Concern(body.id, body.concern) else { return (400, Data()) }
                records[i].performance[j].concern = valid.concern
            default: return (404, Data())
            }
            return (200, try JSONEncoder().encode(records[i]))
        }
    }
}
