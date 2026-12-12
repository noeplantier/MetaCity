import XCTest
import UIKit
@testable import MetaCity

/// `Image(systemName:)` with a name that is not an SF Symbol renders *nothing*: no crash, no
/// placeholder, no log anyone reads. Three icons were blank in the app this way:
///   - `sun.cloud.fill` — the weather widget had no icon for WMO code 1 ("mainly clear")
///   - `mappin.fill`    — every POI row of both search lists had no icon
///   - `plus.circle.dashed` needs iOS 17.4 while the deployment target is 17.0
/// (the last one can only be caught against the symbol catalogue's availability table, not at
/// runtime on a newer OS — this test covers the names that do not exist at all).
final class SFSymbolNamesTests: XCTestCase {

    // MARK: - Weather

    func test_everyWeatherConditionHasARenderableSymbol() {
        // Open-Meteo WMO codes, plus values outside every `case` so the default branch is covered.
        for code in Array(0...99) + [-1, 100, 255] {
            let weather = WeatherData(temperatureCelsius: 0, apparentTemperatureCelsius: 0,
                                      windSpeedKmh: 0, humidity: 0, precipitationMm: 0,
                                      weatherCode: code)
            XCTAssertNotNil(UIImage(systemName: weather.sfSymbol),
                            "WMO code \(code) maps to \"\(weather.sfSymbol)\", which is not an SF Symbol")
        }
    }

    // MARK: - Names written in the sources

    /// Dotted lowercase literals that are not SF Symbols (notification names, keys, ...). Add here
    /// rather than loosening the scan.
    private let notSymbols: Set<String> = []

    func test_everySymbolNameWrittenInTheSourcesIsARealSFSymbol() throws {
        let sources = URL(fileURLWithPath: #filePath)            // …/MetaCityTests/SFSymbolNamesTests.swift
            .deletingLastPathComponent().deletingLastPathComponent()
            .appendingPathComponent("MetaCity", isDirectory: true)
        guard FileManager.default.isReadableFile(atPath: sources.path),
              let walker = FileManager.default.enumerator(at: sources, includingPropertiesForKeys: nil) else {
            throw XCTSkip("App sources are not readable from this test host (\(sources.path))")
        }

        // 1. A literal handed to a symbol parameter. Only symbol-shaped values, so emoji or asset
        //    names passed to an `icon:` parameter are not misread.
        let direct = try NSRegularExpression(pattern:
            #"(?:systemName|systemImage|systemSymbolName|icon|iconName|symbol|sfSymbol)\s*:\s*"([a-z0-9]+(?:\.[a-z0-9]+)*)""#)
        // 2. Any dotted lowercase literal — catches names returned from `switch`es (`case .poi: return "mappin.fill"`).
        let dotted = try NSRegularExpression(pattern: #""([a-z][a-z0-9]*(?:\.[a-z0-9]+)+)""#)
        let notSymbolPrefixes = ["com.", "org.", "io.", "net.", "co.", "uitest.", "metacity."]
        let fileExtensions = [".json", ".png", ".jpg", ".jpeg", ".swift", ".plist", ".usdz", ".reality",
                              ".mp3", ".m4a", ".mp4", ".txt", ".html", ".csv", ".strings", ".ttf", ".otf", ".md", ".pdf"]

        var scannedFiles = 0
        var checked = Set<String>()
        var failures: [String] = []

        for case let url as URL in walker where url.pathExtension == "swift" {
            guard let text = try? String(contentsOf: url, encoding: .utf8) else { continue }
            scannedFiles += 1
            let relative = url.path.replacingOccurrences(of: sources.path + "/", with: "")
            for (index, rawLine) in text.components(separatedBy: "\n").enumerated() {
                // Comments often quote a wrong name while explaining a fix. " //" (with the space)
                // keeps "https://…" inside strings intact.
                var line = rawLine
                if line.trimmingCharacters(in: .whitespaces).hasPrefix("//") { continue }
                if let comment = line.range(of: " //") { line = String(line[..<comment.lowerBound]) }
                let range = NSRange(line.startIndex..., in: line)
                // A set: `icon: "mappin.fill"` matches both patterns but is one mistake.
                var names = Set<String>()
                for regex in [direct, dotted] {
                    for match in regex.matches(in: line, range: range) {
                        if let r = Range(match.range(at: 1), in: line) { names.insert(String(line[r])) }
                    }
                }
                for name in names {
                    if notSymbols.contains(name)
                        || notSymbolPrefixes.contains(where: name.hasPrefix)
                        || fileExtensions.contains(where: name.hasSuffix) { continue }
                    checked.insert(name)
                    if UIImage(systemName: name) == nil {
                        failures.append("\(relative):\(index + 1)  \"\(name)\"")
                    }
                }
            }
        }

        // The scan must have actually looked at the app, or a moved folder would pass vacuously.
        XCTAssertGreaterThan(scannedFiles, 50, "Scanned only \(scannedFiles) Swift files under \(sources.path)")
        XCTAssertGreaterThan(checked.count, 40, "Only \(checked.count) symbol names found — has the scan pattern stopped matching?")
        XCTAssertTrue(failures.isEmpty,
                      "\(failures.count) name(s) are not SF Symbols (they render as nothing). " +
                      "If one is not a symbol at all, add it to `notSymbols`.\n" + failures.joined(separator: "\n"))
    }
}
