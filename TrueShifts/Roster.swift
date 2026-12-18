import Foundation

struct Shift: Decodable, Identifiable {
    let id, workerId, clientId, date, start, end, role, location, notes: String
    var status: String
    let offerId: String?
    var time: String { "\(start) – \(end)" + (end < start ? " (+1 day)" : "") }
}

struct Roster: Decodable {
    struct Person: Decodable { let id, name: String }
    let today: String
    let workers, clients: [Person]
    var shifts: [Shift]

    func jobs(_ date: String) -> [Shift] {
        guard workers.count == 1, let worker = workers.first else { return [] }
        return shifts.filter {
            $0.workerId == worker.id && $0.date == date &&
            ["confirmed", "offered"].contains($0.status)
        }.sorted { $0.start < $1.start }
    }

    mutating func respond(to shift: Shift, accept: Bool) {
        guard let offer = shift.offerId,
              jobs(shift.date).contains(where: { $0.id == shift.id && $0.status == "offered" && $0.offerId == offer }),
              let i = shifts.firstIndex(where: { $0.id == shift.id }) else { return }
        shifts[i].status = accept ? "confirmed" : "declined"
    }

    static func fixture() throws -> Self {
        let url = Bundle.main.url(forResource: "demo", withExtension: "json")
        guard let url else { throw CocoaError(.fileNoSuchFile) }
        return try JSONDecoder().decode(Self.self, from: Data(contentsOf: url))
    }

    // Worksite dates are calendar labels. Never reinterpret them in the phone's time zone.
    var week: [Day] {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0)!
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_NZ")
        f.timeZone = calendar.timeZone
        f.dateFormat = "yyyy-MM-dd"
        guard let start = f.date(from: today) else { return [] }
        return (0..<7).compactMap { i in
            guard let date = calendar.date(byAdding: .day, value: i, to: start) else { return nil }
            f.dateFormat = "yyyy-MM-dd"
            let key = f.string(from: date)
            f.dateFormat = "EEE"
            let short = f.string(from: date)
            f.dateFormat = "EEEE, d MMMM"
            return Day(id: key, weekday: short, label: f.string(from: date))
        }
    }
}

struct Day: Identifiable {
    let id, weekday, label: String
}
