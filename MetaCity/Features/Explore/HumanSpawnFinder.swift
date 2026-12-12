import Foundation

/// Where HUMAN mode drops the character, and which way it faces.
struct HumanSpawn {
    /// Ground position in district-local metres — the same frame as the building polygons.
    let x: Float
    let z: Float
    /// Character azimuth in radians. Forward is `(-sin a, 0, -cos a)`; the follow camera trails at
    /// `(+sin a, +cos a) * HumanSpawnFinder.cameraDistance` behind it.
    let azimuth: Float
}

/// Picks a HUMAN-mode starting pose that is not inside a building.
///
/// The district centre (mean of the building centroids) lands inside a footprint in roughly 40% of
/// the bundled districts — Le Marais, Shibuya, Montmartre, Malasaña and others. Spawning there put
/// the third-person camera inside a wall and the whole screen rendered as one flat colour. Instead
/// this finds the walkable street point nearest the centre that is outside every footprint and has
/// an unobstructed line of sight to the follow camera, facing *along* the street so the camera
/// trails behind the character down the street.
enum HumanSpawnFinder {

    /// Metres the follow camera trails behind the character. Keep in sync with the follow rig in
    /// `DistrictRealityView.startHumanFollowCamera`.
    static let cameraDistance: Float = 5.5

    /// Only streets within this many metres of the centre are considered. Districts are up to
    /// ~2 km across; indexing and sorting all of it for a pose we want within a few dozen metres of
    /// the centre cost hundreds of milliseconds on the main thread in Debug builds.
    private static let searchRadius: Float = 250
    /// Street candidates tried (nearest first) before falling back to open ground.
    private static let maxStreetTries = 150
    /// Cap on open-ground probes in the fallback spiral, so a pathological district can't stall the
    /// main thread.
    private static let maxGroundProbes = 1_200

    static func find(in district: District, near center: (x: Float, z: Float)) -> HumanSpawn? {
        // Buildings just outside the search radius can still block a candidate's camera rig.
        let index = FootprintIndex(district.buildings, around: center,
                                   halfExtent: searchRadius + 2 * cameraDistance)
        if let onStreet = spawnOnStreet(roads: district.roads, index: index, near: center) {
            return onStreet
        }
        return spawnOnOpenGround(index: index, near: center)
    }

    // MARK: - Streets

    private struct Candidate {
        let x: Float, z: Float
        /// Unit direction of the road segment.
        let dx: Float, dz: Float
        /// Distance from the centre plus the kind penalty — lower is better.
        let score: Float
    }

    /// Extra "distance" charged to narrower or less street-like ways, so a residential street 20 m
    /// from the centre beats an alley 5 m away. `nil` = never spawn here (stairs, tunnels, highways,
    /// elevators, construction...).
    private static func penalty(forKind kind: String?) -> Float? {
        switch kind {
        case "residential", "pedestrian", "living_street", "unclassified",
             "tertiary", "secondary", "primary", "road":
            return 0
        case "service", "tertiary_link", "secondary_link", "primary_link":
            return 12
        case "footway", "cycleway", "path", "track":
            return 30
        default:
            return nil
        }
    }

    private static func spawnOnStreet(roads: [RoadSegment],
                                      index: FootprintIndex,
                                      near c: (x: Float, z: Float)) -> HumanSpawn? {
        var candidates: [Candidate] = []
        for road in roads {
            guard let penalty = penalty(forKind: road.kind), road.points.count >= 2 else { continue }
            for i in 0 ..< road.points.count - 1 {
                let a = road.points[i], b = road.points[i + 1]
                let sx = b.x - a.x, sz = b.z - a.z
                let length = (sx * sx + sz * sz).squareRoot()
                guard length >= 2.5 else { continue }          // tiny segments give a noisy heading
                let mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5
                guard abs(mx - c.x) <= searchRadius, abs(mz - c.z) <= searchRadius else { continue }
                let dist = ((mx - c.x) * (mx - c.x) + (mz - c.z) * (mz - c.z)).squareRoot()
                candidates.append(Candidate(x: mx, z: mz, dx: sx / length, dz: sz / length,
                                            score: dist + penalty))
            }
        }
        candidates.sort { $0.score < $1.score }

        for cand in candidates.prefix(maxStreetTries) {
            guard index.isClear(x: cand.x, z: cand.z, margin: 1.0) else { continue }
            // Face along the street one way, then the other — whichever leaves the camera a clear run.
            for flip: Float in [1, -1] {
                let azimuth = atan2(-(cand.dx * flip), -(cand.dz * flip))
                if index.isRigClear(x: cand.x, z: cand.z, azimuth: azimuth, distance: cameraDistance) {
                    return HumanSpawn(x: cand.x, z: cand.z, azimuth: azimuth)
                }
            }
        }
        return nil
    }

    // MARK: - Open ground fallback

    /// Spirals outward from the centre in 3 m rings looking for any free point whose camera rig is
    /// clear in one of eight headings. Only reached when no street qualifies.
    private static func spawnOnOpenGround(index: FootprintIndex,
                                          near c: (x: Float, z: Float)) -> HumanSpawn? {
        var probes = 0
        var radius: Float = 0
        while radius <= 150 {
            let steps = radius == 0 ? 1 : max(8, Int((2 * Float.pi * radius) / 3))
            for s in 0 ..< steps {
                probes += 1
                if probes > maxGroundProbes { return nil }
                let theta = 2 * Float.pi * Float(s) / Float(steps)
                let px = c.x + radius * cos(theta), pz = c.z + radius * sin(theta)
                guard index.isClear(x: px, z: pz, margin: 1.0) else { continue }
                for k in 0 ..< 8 {
                    let azimuth = Float(k) * Float.pi / 4
                    if index.isRigClear(x: px, z: pz, azimuth: azimuth, distance: cameraDistance) {
                        return HumanSpawn(x: px, z: pz, azimuth: azimuth)
                    }
                }
            }
            radius += 3
        }
        return nil
    }
}

// MARK: - Footprint index

/// Point-in-footprint queries over a district's buildings, accelerated with a uniform grid so each
/// query touches a handful of polygons instead of thousands — this runs on the main thread, in
/// Debug builds too.
private struct FootprintIndex {
    private struct Entry {
        let minX: Float, maxX: Float, minZ: Float, maxZ: Float
        let points: [LocalPoint]
    }

    private static let cellSize: Float = 32

    private let entries: [Entry]
    private let grid: [Int64: [Int32]]

    /// Indexes only the buildings whose bounding box touches the square of `halfExtent` metres
    /// around `center` — queries are never made outside it.
    init(_ buildings: [BuildingFootprint], around center: (x: Float, z: Float), halfExtent: Float) {
        var entries: [Entry] = []
        var grid: [Int64: [Int32]] = [:]

        for building in buildings {
            let pts = building.polygon
            guard pts.count >= 3 else { continue }
            var minX = pts[0].x, maxX = pts[0].x, minZ = pts[0].z, maxZ = pts[0].z
            for p in pts {
                minX = min(minX, p.x); maxX = max(maxX, p.x)
                minZ = min(minZ, p.z); maxZ = max(maxZ, p.z)
            }
            guard maxX >= center.x - halfExtent, minX <= center.x + halfExtent,
                  maxZ >= center.z - halfExtent, minZ <= center.z + halfExtent else { continue }
            let id = Int32(entries.count)
            entries.append(Entry(minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ, points: pts))

            let cx0 = Self.cell(minX), cx1 = Self.cell(maxX)
            let cz0 = Self.cell(minZ), cz1 = Self.cell(maxZ)
            for cx in cx0 ... cx1 {
                for cz in cz0 ... cz1 {
                    grid[Self.key(cx, cz), default: []].append(id)
                }
            }
        }
        self.entries = entries
        self.grid = grid
    }

    private static func cell(_ v: Float) -> Int32 { Int32((v / cellSize).rounded(.down)) }
    private static func key(_ cx: Int32, _ cz: Int32) -> Int64 {
        (Int64(cx) << 32) | Int64(UInt32(bitPattern: cz))
    }

    /// True when (x, z) lies inside any building footprint (even-odd ray casting).
    func contains(x: Float, z: Float) -> Bool {
        guard let ids = grid[Self.key(Self.cell(x), Self.cell(z))] else { return false }
        for id in ids {
            let e = entries[Int(id)]
            guard x >= e.minX, x <= e.maxX, z >= e.minZ, z <= e.maxZ else { continue }
            var inside = false
            var j = e.points.count - 1
            for i in 0 ..< e.points.count {
                let a = e.points[i], b = e.points[j]
                if (a.z > z) != (b.z > z), x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x {
                    inside.toggle()
                }
                j = i
            }
            if inside { return true }
        }
        return false
    }

    /// The point and its four neighbours `margin` metres away are all outside every footprint —
    /// keeps the character off a wall face and out of a 1 m sliver between buildings.
    func isClear(x: Float, z: Float, margin: Float) -> Bool {
        !contains(x: x, z: z)
            && !contains(x: x + margin, z: z) && !contains(x: x - margin, z: z)
            && !contains(x: x, z: z + margin) && !contains(x: x, z: z - margin)
    }

    /// The follow camera, `distance` metres behind the character at `azimuth`, can see the
    /// character: no footprint along the ground line between them, camera spot included.
    func isRigClear(x: Float, z: Float, azimuth: Float, distance: Float) -> Bool {
        let bx = sin(azimuth), bz = cos(azimuth)       // unit vector pointing *behind* the character
        var t: Float = 1
        while t < distance {
            if contains(x: x + bx * t, z: z + bz * t) { return false }
            t += 1
        }
        return !contains(x: x + bx * distance, z: z + bz * distance)
    }
}
