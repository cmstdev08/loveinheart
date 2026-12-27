// ============================================================================
// LOVE IN HEART — iOS Home Screen WidgetKit Extension (SwiftUI)
// Add this file to your Widget Extension target in Xcode after running:
//   npx cap add ios && npx cap open ios
// Configure App Groups (group.com.loveinheart.app) to share couple data
// from the main Capacitor app into UserDefaults(suiteName:).
// ============================================================================

import WidgetKit
import SwiftUI

struct LoveEntry: TimelineEntry {
    let date: Date
    let coupleName: String
    let daysTogether: Int
    let partnerMoodEmoji: String
    let partnerMoodNote: String
    let nextEventTitle: String
    let nextEventDays: Int
}

struct LoveProvider: TimelineProvider {
    private let suiteName = "group.com.loveinheart.app"

    func placeholder(in context: Context) -> LoveEntry {
        LoveEntry(
            date: Date(),
            coupleName: "Love In Heart",
            daysTogether: 100,
            partnerMoodEmoji: "🥰",
            partnerMoodNote: "Đang nhớ bạn",
            nextEventTitle: "Kỷ niệm",
            nextEventDays: 14
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (LoveEntry) -> Void) {
        completion(loadEntry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<LoveEntry>) -> Void) {
        let entry = loadEntry()
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date()
        completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
    }

    private func loadEntry() -> LoveEntry {
        let defaults = UserDefaults(suiteName: suiteName)
        return LoveEntry(
            date: Date(),
            coupleName: defaults?.string(forKey: "couple_name") ?? "Love In Heart",
            daysTogether: defaults?.integer(forKey: "days_together") ?? 1,
            partnerMoodEmoji: defaults?.string(forKey: "partner_mood_emoji") ?? "❤️",
            partnerMoodNote: defaults?.string(forKey: "partner_mood_note") ?? "Bên nhau mỗi ngày",
            nextEventTitle: defaults?.string(forKey: "next_event_title") ?? "Kỷ niệm tiếp theo",
            nextEventDays: defaults?.integer(forKey: "next_event_days") ?? 0
        )
    }
}

struct LoveInHeartWidgetEntryView: View {
    var entry: LoveProvider.Entry

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Image(systemName: "heart.fill")
                    .foregroundColor(Color(red: 0.88, green: 0.29, blue: 0.40))
                Text(entry.coupleName)
                    .font(.caption.bold())
                    .lineLimit(1)
                Spacer()
                Text(entry.partnerMoodEmoji)
            }
            Text("\(entry.daysTogether) ngày")
                .font(.title2.bold())
                .foregroundColor(Color(red: 0.11, green: 0.37, blue: 0.25))
            Text(entry.partnerMoodNote)
                .font(.caption2)
                .foregroundColor(.secondary)
                .lineLimit(1)
            Spacer()
            Text("\(entry.nextEventTitle): còn \(entry.nextEventDays) ngày")
                .font(.caption2.weight(.medium))
                .foregroundColor(Color(red: 0.88, green: 0.29, blue: 0.40))
        }
        .padding()
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

@main
struct LoveInHeartWidget: Widget {
    let kind: String = "LoveInHeartWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: LoveProvider()) { entry in
            LoveInHeartWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Love In Heart")
        .description("Theo dõi số ngày yêu, tâm trạng người ấy và đếm ngược kỷ niệm.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
