import WidgetKit
import SwiftUI

// ============================================================
// MAYORDOMO — widget del devocional (Tzotzil Bible 7.1.4)
//
// Fuente de datos REAL: `devocional-widget.json` en el contenedor del
// App Group `group.com.chyrris.tzotzilbible`, escrito por la app
// (WidgetSyncService) con hoy + los próximos días. El proveedor crea
// una entrada por día a medianoche; sin archivo (app nunca abierta),
// se muestra el versículo de respaldo en NVI incluido abajo.
//
// REGLA DEL DUEÑO: la pantalla bloqueada usa SOLO versículos en
// español de la NVI. Por eso las vistas accessory leen `lockTexto`
// (que la app llena desde la columna NVI de su base local) o el
// respaldo NVI — jamás el texto genérico de la tarjeta.
// ============================================================

private let appGroupId = "group.com.chyrris.tzotzilbible"
private let widgetFileName = "devocional-widget.json"
private let deepLinkURL = URL(string: "com.chyrris.tzotzilbible://mayordomo")!

// MARK: - Datos compartidos

struct WidgetDay: Codable {
    let fecha: String // YYYY-MM-DD
    let tema: String
    let versiculoTexto: String
    let versiculoReferencia: String
    let leccion: String
    let lockTexto: String?
    let lockReferencia: String?
}

struct WidgetPayload: Codable {
    let updatedAt: String
    let days: [WidgetDay]
}

/// Respaldo verificado contra la NVI incluida en la app
/// (Salmos 118:24, texto exacto del paquete NVI).
struct Fallback {
    static let day = WidgetDay(
        fecha: "",
        tema: "MAYORDOMO",
        versiculoTexto: "Este es el día que hizo el Señor; regocijémonos y alegrémonos en él.",
        versiculoReferencia: "Salmos 118:24",
        leccion: "Antes de correr al trabajo, detente: el día de hoy ya fue preparado. Camina en él con gratitud.",
        lockTexto: "Este es el día que hizo el Señor; regocijémonos y alegrémonos en él.",
        lockReferencia: "Salmos 118:24 · NVI"
    )
}

func loadPayload() -> WidgetPayload? {
    guard let container = FileManager.default
        .containerURL(forSecurityApplicationGroupIdentifier: appGroupId) else {
        return nil
    }
    let url = container.appendingPathComponent(widgetFileName)
    guard let data = try? Data(contentsOf: url) else { return nil }
    return try? JSONDecoder().decode(WidgetPayload.self, from: data)
}

func startOfDay(forFecha fecha: String) -> Date? {
    let fmt = DateFormatter()
    fmt.calendar = Calendar(identifier: .gregorian)
    fmt.locale = Locale(identifier: "en_US_POSIX")
    fmt.dateFormat = "yyyy-MM-dd"
    guard let d = fmt.date(from: fecha) else { return nil }
    return Calendar.current.startOfDay(for: d)
}

// MARK: - Entrada y proveedor

struct DevocionalEntry: TimelineEntry {
    let date: Date
    let day: WidgetDay
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> DevocionalEntry {
        DevocionalEntry(date: Date(), day: Fallback.day)
    }

    func getSnapshot(in context: Context, completion: @escaping (DevocionalEntry) -> Void) {
        completion(entryForToday())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<DevocionalEntry>) -> Void) {
        let payload = loadPayload()
        var entries: [DevocionalEntry] = []
        var lastDate: Date?

        if let days = payload?.days {
            for day in days {
                guard let start = startOfDay(forFecha: day.fecha) else { continue }
                entries.append(DevocionalEntry(date: start, day: day))
                lastDate = start
            }
        }

        if entries.isEmpty {
            let today = Calendar.current.startOfDay(for: Date())
            entries = [DevocionalEntry(date: today, day: Fallback.day)]
            lastDate = today
        }

        // Próxima recarga: medianoche después de la última entrada
        // conocida (o mañana si solo hay respaldo), para rodar al
        // devocional del día siguiente aunque la app no se abra.
        let refresh = Calendar.current.date(
            byAdding: .day, value: 1, to: lastDate ?? Date()
        ) ?? Date().addingTimeInterval(3600 * 6)
        completion(Timeline(entries: entries, policy: .after(refresh)))
    }

    private func entryForToday() -> DevocionalEntry {
        let payload = loadPayload()
        let todayStart = Calendar.current.startOfDay(for: Date())
        if let days = payload?.days {
            // El día vigente: la última fecha <= hoy, o la primera futura.
            var current: WidgetDay?
            for day in days {
                guard let start = startOfDay(forFecha: day.fecha) else { continue }
                if start <= todayStart { current = day }
                if start > todayStart { break }
            }
            if let current = current {
                return DevocionalEntry(date: todayStart, day: current)
            }
            if let first = days.first {
                return DevocionalEntry(date: todayStart, day: first)
            }
        }
        return DevocionalEntry(date: todayStart, day: Fallback.day)
    }
}

// MARK: - Paleta MAYORDOMO (crema/dorado del diseño aprobado)

private enum Palette {
    static let creamTop = Color(red: 0.992, green: 0.965, blue: 0.933)   // #fdf6e9
    static let creamBottom = Color(red: 0.969, green: 0.890, blue: 0.753) // #f7e3c0
    static let ink = Color(red: 0.227, green: 0.165, blue: 0.086)        // #3a2a16
    static let muted = Color(red: 0.541, green: 0.427, blue: 0.231)      // #8a6d3b
    static let gold = Color(red: 0.690, green: 0.490, blue: 0.169)       // #b07d2b
}

private func fechaCorta(_ date: Date) -> String {
    let fmt = DateFormatter()
    fmt.locale = Locale(identifier: "es")
    fmt.dateFormat = "EEE d MMM"
    return fmt.string(from: date).capitalized
}

// MARK: - Vistas

struct MediumView: View {
    let entry: DevocionalEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text("MAYORDOMO · VERSÍCULO DEL DÍA")
                    .font(.system(size: 10, weight: .bold))
                    .tracking(1.2)
                    .foregroundColor(Palette.gold)
                Spacer()
                Text(fechaCorta(entry.date))
                    .font(.system(size: 10))
                    .foregroundColor(Palette.muted)
            }
            Text("«\(entry.day.versiculoTexto)»")
                .font(.system(size: 16, weight: .semibold))
                .foregroundColor(Palette.ink)
                .lineLimit(4)
                .minimumScaleFactor(0.8)
            Text(entry.day.versiculoReferencia)
                .font(.system(size: 11.5, weight: .semibold))
                .foregroundColor(Palette.muted)
            Spacer(minLength: 0)
        }
        .padding(14)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .widgetBackground()
    }
}

struct SmallView: View {
    let entry: DevocionalEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text("MAYORDOMO")
                .font(.system(size: 9.5, weight: .bold))
                .tracking(1.2)
                .foregroundColor(Palette.gold)
            Text("«\(entry.day.versiculoTexto)»")
                .font(.system(size: 12.5, weight: .semibold))
                .foregroundColor(Palette.ink)
                .lineLimit(6)
                .minimumScaleFactor(0.75)
            Spacer(minLength: 0)
            Text(entry.day.versiculoReferencia)
                .font(.system(size: 10, weight: .semibold))
                .foregroundColor(Palette.muted)
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .widgetBackground()
    }
}

struct LargeView: View {
    let entry: DevocionalEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("MAYORDOMO · DEVOCIONAL")
                    .font(.system(size: 10, weight: .bold))
                    .tracking(1.4)
                    .foregroundColor(Palette.gold)
                Spacer()
                Text(fechaCorta(entry.date))
                    .font(.system(size: 10))
                    .foregroundColor(Palette.muted)
            }
            Text(entry.day.tema)
                .font(.system(size: 19, weight: .heavy))
                .foregroundColor(Palette.ink)
                .lineLimit(2)
            Text("«\(entry.day.versiculoTexto)»")
                .font(.system(size: 14.5))
                .foregroundColor(Palette.ink)
                .lineLimit(5)
            Text(entry.day.versiculoReferencia)
                .font(.system(size: 11.5, weight: .semibold))
                .foregroundColor(Palette.muted)
            Divider().background(Palette.gold.opacity(0.4))
            Text(entry.day.leccion)
                .font(.system(size: 12.5))
                .foregroundColor(Color(red: 0.353, green: 0.271, blue: 0.149))
                .lineLimit(5)
            Spacer(minLength: 0)
            Text("Leer el devocional de hoy →")
                .font(.system(size: 12.5, weight: .bold))
                .foregroundColor(.white)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 8)
                .background(Palette.gold)
                .cornerRadius(10)
        }
        .padding(16)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .widgetBackground()
    }
}

/// Pantalla bloqueada: SOLO el texto NVI que la app resolvió
/// (`lockTexto`) o el respaldo NVI — nunca el texto de la tarjeta.
struct AccessoryRectangularView: View {
    let entry: DevocionalEntry

    private var lockText: String { entry.day.lockTexto ?? Fallback.day.lockTexto! }
    private var lockRef: String { entry.day.lockReferencia ?? Fallback.day.lockReferencia! }

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(lockText)
                .font(.system(size: 12.5, weight: .medium))
                .lineLimit(2)
            Text(lockRef)
                .font(.system(size: 10.5, weight: .semibold))
                .foregroundColor(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct AccessoryInlineView: View {
    let entry: DevocionalEntry

    private var lockText: String { entry.day.lockTexto ?? Fallback.day.lockTexto! }
    private var lockRef: String { entry.day.lockReferencia ?? Fallback.day.lockReferencia! }

    var body: some View {
        Text("«\(lockText)» \(lockRef)")
            .lineLimit(1)
    }
}

extension View {
    /// Fondo crema en degradado (iOS 17+: containerBackground;
    /// iOS 16: fondo directo de la vista).
    @ViewBuilder
    func widgetBackground() -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) {
                LinearGradient(
                    colors: [Palette.creamTop, Palette.creamBottom],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
            }
        } else {
            self.background(
                LinearGradient(
                    colors: [Palette.creamTop, Palette.creamBottom],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
            )
        }
    }
}

struct MayordomoWidgetEntryView: View {
    @Environment(\.widgetFamily) var family
    let entry: DevocionalEntry

    var body: some View {
        switch family {
        case .systemSmall:
            SmallView(entry: entry)
        case .systemLarge:
            LargeView(entry: entry)
        case .accessoryRectangular:
            AccessoryRectangularView(entry: entry)
        case .accessoryInline:
            AccessoryInlineView(entry: entry)
        default:
            MediumView(entry: entry)
        }
    }
}

// MARK: - Widget

struct MayordomoWidget: Widget {
    private let kind = "MayordomoWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            MayordomoWidgetEntryView(entry: entry)
                .widgetURL(deepLinkURL)
        }
        .configurationDisplayName("MAYORDOMO")
        .description("El versículo y el devocional de hoy, cada mañana.")
        .supportedFamilies([
            .systemSmall, .systemMedium, .systemLarge,
            .accessoryRectangular, .accessoryInline,
        ])
        .contentMarginsDisabled()
    }
}

@main
struct MayordomoWidgets: WidgetBundle {
    var body: some Widget {
        MayordomoWidget()
    }
}
