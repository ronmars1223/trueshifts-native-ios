import SwiftUI

@main
struct TrueShiftsApp: App {
    var body: some Scene { WindowGroup { TodayView() } }
}

enum Scenario: String, CaseIterable {
    case roster = "Roster", loading = "Loading", empty = "Empty", offline = "Offline", error = "Error"
}

private let blue = Color(red: 0.07, green: 0.32, blue: 0.80)
private let navy = Color(red: 0.04, green: 0.11, blue: 0.26)

struct TodayView: View {
    @StateObject private var ratings = DemoRatings()
    @State private var showProfile = false
    @State private var roster: Roster?
    @State private var selected = 0
    @State private var scenario: Scenario = .loading
    @State private var expanded: String?
    @State private var message = ""
    @Environment(\.colorScheme) var scheme
    @ScaledMetric private var dayWidth = 42.0

    private func reset(_ target: Scenario) {
        expanded = nil
        selected = 0
        message = ""
        roster = nil
        scenario = target
        if target == .roster {
            do {
                let data = try Roster.fixture()
                guard data.week.count == 7, data.workers.count == 1 else { scenario = .error; return }
                roster = data
            } catch { scenario = .error }
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    Label("True Shifts", systemImage: "calendar.badge.clock").font(.headline)
                    Spacer()
                    if roster != nil {
                        Button { showProfile = true } label: {
                            Image(systemName: "person.crop.circle").font(.title2).frame(width: 44, height: 44)
                        }.accessibilityLabel("My profile")
                    }
                    Menu {
                        ForEach(Scenario.allCases, id: \.self) { option in
                            Button(option.rawValue) { reset(option) }
                        }
                    } label: {
                        Label("Demo", systemImage: "chevron.down.circle").font(.subheadline.bold())
                            .frame(minHeight: 44)
                    }.accessibilityLabel("Demo")
                }
                if let data = roster, scenario == .roster {
                    let week = data.week
                    let day = week[selected]
                    let jobs = data.jobs(day.id)
                    VStack(alignment: .leading, spacing: 18) {
                        Text("Hi, \(data.workers[0].name.split(separator: " ").first ?? "")")
                            .font(.title.bold())
                        Text(day.label + " · Auckland").font(.subheadline).foregroundStyle(.white.opacity(0.9))
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 3) {
                                ForEach(week.indices, id: \.self) { i in
                                    let d = week[i]
                                    let active = i == selected
                                    Button {
                                        selected = i
                                        expanded = nil
                                        message = ""
                                    } label: {
                                        VStack(spacing: 6) {
                                            Text(d.weekday).font(.caption)
                                            Text(d.id.suffix(2)).font(.headline)
                                            Circle().frame(width: 5, height: 5)
                                                .opacity(data.jobs(d.id).isEmpty ? 0 : 1)
                                        }.padding(.vertical, 10).frame(width: dayWidth)
                                        .foregroundStyle(active ? navy : .white)
                                        .background(active ? Color.white : .white.opacity(0.09), in: RoundedRectangle(cornerRadius: 14))
                                    }.accessibilityLabel(d.label)
                                        .accessibilityValue("\(data.jobs(d.id).count) shifts")
                                        .accessibilityAddTraits(active ? .isSelected : [])
                                }
                            }
                        }
                    }.padding(16).frame(maxWidth: .infinity, alignment: .leading)
                        .foregroundStyle(.white)
                        .background(LinearGradient(colors: [navy, blue], startPoint: .topLeading, endPoint: .bottomTrailing),
                                    in: RoundedRectangle(cornerRadius: 24))
                    HStack {
                        Text(selected == 0 ? "Today" : day.weekday).font(.title2.bold())
                        Spacer()
                        Text("\(jobs.count) " + (jobs.count == 1 ? "shift" : "shifts")).foregroundStyle(.secondary)
                    }
                    if !message.isEmpty { Text(message).font(.callout).accessibilityElement() }
                    if jobs.isEmpty { emptyState }
                    ForEach(jobs) { shift in
                        let client = data.clients.first { $0.id == shift.clientId }?.name ?? "Worksite"
                        card(shift, client: client)
                    }
                    Text("Fictional roster · Changes stay in this demo").font(.footnote).foregroundStyle(.secondary)
                } else {
                    Text("Today").font(.largeTitle.bold())
                    VStack(spacing: 16) {
                        switch scenario {
                        case .loading: ProgressView("Loading shifts…")
                        case .empty: emptyState
                        case .offline: Label("You’re offline", systemImage: "wifi.slash").font(.headline)
                            Text("Reconnect to check your latest shifts.")
                        case .error: Label("Couldn’t load shifts", systemImage: "exclamationmark.circle").font(.headline)
                            Text("Your schedule is unavailable. Try again.")
                        case .roster: EmptyView()
                        }
                        Button(scenario == .empty ? "Show demo roster" : "Try again") { reset(.roster) }
                            .buttonStyle(.borderedProminent)
                    }.multilineTextAlignment(.center).padding(.vertical, 48).frame(maxWidth: .infinity)
                }
            }.padding(.horizontal, 16).padding(.bottom, 32)
        }
        .background(scheme == .dark ? Color.black : Color(red: 0.95, green: 0.97, blue: 1))
        .sheet(isPresented: $showProfile) { Profile(demo: ratings) }
        .onAppear { if roster == nil { reset(.roster) } }
    }

    var emptyState: some View {
        Label("No shifts on this date", systemImage: "calendar").font(.headline).padding()
    }

    func card(_ shift: Shift, client: String) -> some View {
        let offered = shift.status == "offered"
        let open = expanded == shift.id
        return VStack(alignment: .leading, spacing: 12) {
            ViewThatFits(in: .horizontal) {
                HStack { time(shift); Spacer(); status(offered) }
                VStack(alignment: .leading) { time(shift); status(offered) }
            }
            Text(client).font(.title3.bold())
            Text(shift.role).font(.body)
            Label(shift.location, systemImage: "mappin.and.ellipse").font(.subheadline).foregroundStyle(.secondary)
            Divider()
            Button {
                expanded = open ? nil : shift.id
            } label: {
                HStack {
                    Text("Site instructions").font(.headline)
                    Spacer()
                    Image(systemName: open ? "chevron.up" : "chevron.down")
                }.frame(minHeight: 44).contentShape(Rectangle())
            }.accessibilityValue(open ? "Expanded" : "Collapsed")
            if open { Text(shift.notes).font(.callout) }
            if offered {
                Button("Accept demo offer") { respond(shift, true) }.buttonStyle(.borderedProminent)
                Button("Decline demo offer") { respond(shift, false) }.buttonStyle(.bordered)
            }
        }.padding(18).background(Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 20))
    }

    func time(_ shift: Shift) -> some View {
        Text(shift.time).font(.headline.monospacedDigit()).foregroundStyle(scheme == .dark ? Color.cyan : blue)
    }
    func status(_ offered: Bool) -> some View {
        Text(offered ? "Offer" : "Confirmed").font(.caption.bold())
            .padding(.horizontal, 10).padding(.vertical, 5)
            .foregroundStyle(offered ? Color(red: 0.43, green: 0.22, blue: 0) : Color(red: 0, green: 0.34, blue: 0.24))
            .background(offered ? Color(red: 1, green: 0.92, blue: 0.7) : Color(red: 0.82, green: 0.97, blue: 0.9), in: Capsule())
    }
    func respond(_ shift: Shift, _ accept: Bool) {
        roster?.respond(to: shift, accept: accept)
        message = accept ? "Demo offer accepted" : "Demo offer declined"
        expanded = nil
    }
}
