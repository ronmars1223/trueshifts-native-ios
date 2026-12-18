import SwiftUI

private let ink = Color(red: 0.05, green: 0.13, blue: 0.29)
private let accent = Color(red: 0.08, green: 0.32, blue: 0.77)

struct Profile: View {
    @ObservedObject var demo: DemoRatings
    @StateObject private var store = PerformanceStore()
    @Environment(\.dismiss) private var dismiss
    @State private var identity: String? = "w1"

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Menu {
                        ForEach(demo.workers, id: \.id) { worker in
                            Button(worker.name) { store.clear(); identity = worker.id }
                                .disabled(identity == worker.id)
                        }
                        if identity != nil { Button("Sign out of demo") { store.clear(); identity = nil } }
                    } label: {
                        Label("Demo · " + (store.snapshot?.workers.first?.name ?? "Select worker"),
                              systemImage: "person.crop.circle").font(.subheadline.bold())
                        Image(systemName: "chevron.down").font(.caption)
                    }.accessibilityLabel("Demo worker")
                    if let value = store.snapshot, value.workers.first?.id == identity {
                        Text("Shift performance").font(.title.bold()).accessibilityAddTraits(.isHeader)
                        summary(value)
                        Text("Only assessed shifts count. A rating stays in your average until the agency excludes it.")
                            .font(.footnote).foregroundStyle(.secondary)
                        if !store.notice.isEmpty { Text(store.notice).font(.callout.bold()) }
                        if value.history.isEmpty {
                            ContentUnavailableView("No ratings yet", systemImage: "star",
                                description: Text("Feedback will appear here after a shift is rated."))
                        } else {
                            Text("Rating history and feedback").font(.title3.bold()).accessibilityAddTraits(.isHeader)
                            ForEach(value.history) { row in
                                VStack(alignment: .leading, spacing: 12) {
                                    RatingDescription(row: row)
                                    if let outcome = row.outcome {
                                        Divider()
                                        Text(outcome).font(.headline)
                                        if let concern = row.concern { Text(concern) }
                                        if let reply = row.response, !reply.isEmpty {
                                            Text("Agency response").font(.subheadline.bold())
                                            Text(reply)
                                        }
                                    } else {
                                        Button("Raise a concern") {
                                            store.draft = ""
                                            store.selection = row
                                        }.buttonStyle(.bordered).disabled(store.busy)
                                    }
                                }.padding(18).frame(maxWidth: .infinity, alignment: .leading)
                                    .background(Color(uiColor: .secondarySystemGroupedBackground),
                                                in: RoundedRectangle(cornerRadius: 18))
                            }
                        }
                    } else if identity == nil {
                        Text("Signed out").font(.title.bold())
                    } else if store.busy {
                        ProgressView("Loading ratings…")
                    } else if !store.notice.isEmpty {
                        Text(store.notice)
                        Button("Try again") { if let identity { connect(identity) } }
                    }
                }.padding().frame(maxWidth: .infinity, alignment: .leading)
            }
            .background(Color(uiColor: .systemGroupedBackground))
            .navigationTitle("My profile").navigationBarTitleDisplayMode(.inline)
            .toolbar { Button("Done") { dismiss() } }
            .refreshable { await store.refresh() }
            .sheet(item: $store.selection, onDismiss: { store.closeReview() }) { row in
                ReviewForm(row: row, store: store).interactiveDismissDisabled(store.busy)
            }
        }
        .task(id: identity) {
            if let identity { await store.connect(identity, using: demo.session(identity)) }
        }
        .onDisappear { store.clear() }
    }

    private func connect(_ id: String) {
        Task { await store.connect(id, using: demo.session(id)) }
    }

    func summary(_ value: PerformanceSnapshot) -> some View {
        let all = value.counted
        let recent = value.recent
        return ViewThatFits(in: .horizontal) {
            HStack(spacing: 16) {
                metric("Overall", all)
                Divider().overlay(Color.white.opacity(0.35)).frame(height: 74)
                metric("Last 30 days", recent)
            }
            VStack(alignment: .leading, spacing: 14) {
                metric("Overall", all)
                metric("Last 30 days", recent)
            }
        }.padding(20).frame(maxWidth: .infinity, alignment: .leading).foregroundStyle(.white)
            .background(LinearGradient(colors: [ink, accent], startPoint: .topLeading, endPoint: .bottomTrailing),
                        in: RoundedRectangle(cornerRadius: 22))
    }

    func metric(_ label: String, _ rows: [Rating]) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.subheadline.bold())
            if rows.isEmpty { Text("No ratings").font(.headline) }
            else {
                Text(PerformanceSnapshot.mean(rows)).font(.largeTitle.bold().monospacedDigit()) +
                Text(" / 5").font(.headline)
            }
            Text("\(rows.count) rated " + (rows.count == 1 ? "shift" : "shifts")).font(.footnote)
        }.fixedSize(horizontal: true, vertical: false).frame(maxWidth: .infinity, alignment: .leading)
         .accessibilityElement(children: .combine)
    }
}

struct RatingDescription: View {
    let row: Rating
    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            Text(row.dateLabel).font(.subheadline).foregroundStyle(.secondary)
            Text(row.client).font(.title3.bold())
            Text("\(row.site) · \(row.role)").font(.subheadline)
            HStack(spacing: 4) {
                ForEach(1...5, id: \.self) { n in
                    Image(systemName: n <= row.score ? "star.fill" : "star")
                }
            }.font(.subheadline).foregroundStyle(Color.orange).accessibilityHidden(true).padding(.top, 5)
            Text(row.label).font(.headline).accessibilityLabel(row.label)
            if let comment = row.comment, !comment.isEmpty { Text(comment).font(.callout) }
        }
    }
}

struct ReviewForm: View {
    let row: Rating
    @ObservedObject var store: PerformanceStore
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    RatingDescription(row: row)
                    Divider()
                    Text("What should your agency review?").font(.headline)
                    TextField("Describe your concern", text: $store.draft, axis: .vertical)
                        .lineLimit(3...8).textFieldStyle(.roundedBorder).accessibilityIdentifier("review-input")
                    Text("\(store.draft.utf16.count) / 600 · One concern per rating").font(.footnote)
                    Text("Demo only. Nothing will be sent to the agency.").font(.footnote)
                    Button("Submit demo concern") { Task { await store.submit() } }
                        .buttonStyle(.borderedProminent)
                        .disabled(store.busy || Concern(row.id, store.draft) == nil)
                }.padding()
            }.navigationTitle("Raise a concern").navigationBarTitleDisplayMode(.inline)
                .toolbar { Button("Cancel") { store.closeReview() }.disabled(store.busy) }
        }
    }
}
