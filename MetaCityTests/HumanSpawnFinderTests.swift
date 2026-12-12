import XCTest
@testable import MetaCity

/// HUMAN mode used to open onto one flat colour in 18 of the 44 bundled districts: the district
/// centre (and in some, the follow camera trailing behind it) sat inside a building footprint, so
/// the third-person camera was inside a wall. `HumanSpawnFinder` picks a street pose instead.
///
/// This checks the finder against every real district with its own point-in-polygon test, so it
/// is not simply re-running the finder's logic.
final class HumanSpawnFinderTests: XCTestCase {

    /// Even-odd ray casting.
    private func polygon(_ points: [LocalPoint], contains x: Float, _ z: Float) -> Bool {
        guard points.count >= 3 else { return false }
        var inside = false
        var j = points.count - 1
        for i in 0..<points.count {
            let a = points[i], b = points[j]
            if (a.z > z) != (b.z > z), x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x {
                inside.toggle()
            }
            j = i
        }
        return inside
    }

    /// The building (if any) whose footprint contains the point.
    private func building(in district: District, at x: Float, _ z: Float) -> BuildingFootprint? {
        district.buildings.first { polygon($0.polygon, contains: x, z) }
    }

    func test_everyBundled3DDistrictSpawnsTheCharacterAndCameraOutsideBuildings() {
        let entries = CityManifest.shared.allDistricts.filter(\.dataBundled)
        XCTAssertGreaterThan(entries.count, 20, "Manifest lists suspiciously few 3D districts")

        var failures: [String] = []
        for entry in entries {
            guard let district = District.load(named: entry.id) else {
                failures.append("\(entry.id): district did not load")
                continue
            }
            // Same input the scene passes: the building centroid.
            let centre = district.buildingCentroid
            guard let spawn = HumanSpawnFinder.find(in: district, near: centre) else {
                failures.append("\(entry.id): no spawn pose found")
                continue
            }

            // Character, with a 1 m margin on every side so it is not standing against a wall.
            var probes: [(String, Float, Float)] = [("character", spawn.x, spawn.z)]
            for (dx, dz) in [(1, 0), (-1, 0), (0, 1), (0, -1)] as [(Float, Float)] {
                probes.append(("character ±1 m", spawn.x + dx, spawn.z + dz))
            }
            // Follow camera: trails behind at (+sin a, +cos a) * cameraDistance. Every metre of that
            // line must be clear or a wall sits between camera and character.
            let behindX = sin(spawn.azimuth), behindZ = cos(spawn.azimuth)
            var along: Float = 1
            while along <= HumanSpawnFinder.cameraDistance {
                probes.append(("camera line @\(along) m", spawn.x + behindX * along, spawn.z + behindZ * along))
                along += 1
            }
            probes.append(("camera", spawn.x + behindX * HumanSpawnFinder.cameraDistance,
                           spawn.z + behindZ * HumanSpawnFinder.cameraDistance))

            for (label, x, z) in probes {
                if let hit = building(in: district, at: x, z) {
                    failures.append("\(entry.id): \(label) is inside \(hit.name ?? hit.osmID)")
                    break
                }
            }

            // Should stay near where the user was looking, not teleport across the district.
            let moved = ((spawn.x - centre.x) * (spawn.x - centre.x) + (spawn.z - centre.z) * (spawn.z - centre.z)).squareRoot()
            if moved > 260 {
                failures.append("\(entry.id): spawn is \(Int(moved)) m from the district centre")
            }
        }
        XCTAssertTrue(failures.isEmpty, "\(failures.count) of \(entries.count) districts:\n" + failures.joined(separator: "\n"))
    }

    /// The reason the finder exists: prove the test is able to fail. The raw centroid of these districts
    /// is inside a footprint, which is exactly what used to be handed to the camera.
    func test_theRawCentroidIsStillInsideABuildingInSomeDistricts() {
        let affected = CityManifest.shared.allDistricts.filter(\.dataBundled).compactMap { entry -> String? in
            guard let district = District.load(named: entry.id) else { return nil }
            let c = district.buildingCentroid
            return building(in: district, at: c.x, c.z) != nil ? entry.id : nil
        }
        XCTAssertGreaterThan(affected.count, 5, "Expected many districts whose centroid is inside a building; got \(affected)")
    }
}
