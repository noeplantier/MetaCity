# MetaCity — Complete Architecture Audit
**Date:** 2026-12-11  
**Auditor:** Principal iOS Architect + Senior 3D Graphics Engineer + Product Designer

---

## 1. Current Architecture

### Navigation
- **Pattern:** `TabView` with 4 tabs — Discover, Activities (Act), Places, Profile
- **State:** Each tab owns a `@StateObject` ViewModel; cross-tab communication via `DiscoverViewModel.focusedCity`
- **Router:** None (direct sheet/navigation stack per tab) — simple but couples tabs via passed bindings

### View Hierarchy
```
MetaCityApp
  └── RootView
        ├── AuthView (unauthenticated)
        └── HomeTabView (authenticated)
              ├── DiscoverView → DistrictRealityView (RealityKit 3D)
              ├── ActivitiesView
              ├── PlacesView
              └── ProfileView
```

### State Management
- `@StateObject` per tab ViewModel — good isolation
- `@Published` properties, Combine pipelines for async
- `AppEnvironment` as dependency injection container — clean

### Data Layer
- **City catalog:** `CityManifest.json` — data-driven, 21 cities, 11 regions, 100+ districts
- **POIs:** 38 JSON files, 5 POIs per district
- **Places:** 14 JSON files
- **Activities:** 19 JSON files
- **3D geometry:** 44 `Districts/*.json` files (OSM building footprints)
- **Authored geometry:** 30+ `*_authored.json` files for curated landmarks

### 3D Rendering Stack
- **Engine:** RealityKit (ARView) — custom renderer
- **Scene:** `DistrictRealityScene.swift` — procedural buildings from OSM footprints
- **Kit:** `DistrictRealityKit.swift` — LRU-cached entity management
- **View:** `DistrictRealityView.swift` — 4-mode camera (OVERVIEW/POI/DRONE/HUMAN)
- **LOD:** Quadrant-based near/far tiers, material pooling (50 max), LRU eviction (12 districts)
- **Lighting:** `DistrictRealityScene.Mood` — per-district sky/sun/fill config

### Networking
- Firebase Auth (email + Google Sign-In)
- Local JSON bundle loading (no live API calls for city data)
- Weather service stub present in `WeatherService.swift`

---

## 2. Existing Features

| Feature | Status |
|---------|--------|
| 4-tab navigation | ✅ Working |
| 21 cities, 100+ districts | ✅ Data-driven |
| 3D district exploration | ✅ RealityKit, 4 camera modes |
| Drone FPV mode | ✅ Working |
| Human street-level mode | ✅ 1.7m AGL with spring camera |
| POI system (5/district) | ✅ 38 districts covered |
| Activities per city | ✅ 19 cities |
| Places per city | ✅ 14 cities |
| Auth (Firebase) | ✅ Email + Google |
| Profile + district history | ✅ Persistence via UserDefaults |
| Biometric lock | ✅ FaceID/TouchID |
| District search | ✅ Building + POI search bar |
| World map (MKMap) | ✅ City markers with thumbnails |
| OSM building data | ✅ 10 Tokyo districts: 166k–249k line JSON |
| Living ecosystem (traffic/crowds) | ✅ Per-frame SceneEvents |
| DroneCockpitOverlay (HUD) | ✅ ALT/HDG/SPD telemetry |
| Travel Planner | ❌ Missing |
| Global search (cross-city) | ❌ Missing |
| Real-time weather | ❌ Stub only |
| Offline mode | ⚠️ Partial (bundled JSON) |
| Share places/activities | ❌ Missing |

---

## 3. Critical Performance Issues

| Issue | Impact | Priority |
|-------|--------|----------|
| Large JSON parsing on main thread (249k-line Ueno.json) | Jank on district load | HIGH |
| `DistrictRealityKit` LRU max 12 districts (~720MB GPU at 60MB each) | Memory pressure | HIGH |
| No background parsing for authored JSON files | Startup stall | MEDIUM |
| `DiscoverViewModel` loads ALL cities at init | Unnecessary memory | MEDIUM |
| No image caching for activity/place thumbnails | Repeated loads | MEDIUM |
| `DistrictRealityScene` rebuilds full scene on preset change | 300ms freeze | MEDIUM |
| Main-actor-locked MeshResource.generate calls | Render stutter | LOW |

---

## 4. UX/UI Weaknesses

1. **Color system:** Current anthracite dark palette — needs navy upgrade per product vision
2. **Tab bar labels:** "Activités" is French, inconsistent with English app
3. **Discover tab:** World map shows all cities simultaneously — overwhelming at zoom-out
4. **Activities:** No filters for budget, duration, or distance
5. **Places:** No map view toggle (list only)
6. **Profile:** Stats are limited (cities/districts visited only)
7. **Empty states:** Generic placeholder text, no contextual CTAs
8. **Search:** Per-tab search only, no unified global search
9. **Travel Planner:** Completely absent
10. **Onboarding:** None — user lands directly on world map

---

## 5. Missing Product Capabilities

| Capability | Description |
|-----------|-------------|
| Travel Planner | Multi-day trip builder with day/activity organization |
| Global unified search | Cross-city, cross-category search |
| Save/favorite places | Persistent collections |
| Share functionality | Deep links for districts/places |
| Real-time events | Live events API integration |
| Itinerary visualization | 3D map view of trip |
| Nearby discovery | Location-aware POI surfacing |
| Neighborhood comparison | Side-by-side district info |
| Currency/timezone info | Practical travel data |
| Offline city packs | Downloadable district bundles |

---

## 6. Scalability Limitations

- CityManifest.json is bundled — adding cities requires app updates
- All POI/places/activities data is static JSON — no live backend
- 3D geometry is bundled OSM data — no streaming of new districts
- Auth is Firebase — backend dependency for user data
- No CDN for 3D assets or place images

---

## 7. Recommended Technical Architecture

```
┌─────────────────────────────────────┐
│          Presentation Layer          │
│  SwiftUI Views + ViewModels (MVVM)  │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│          Domain Layer                │
│  UseCases / Services / Protocols    │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│          Data Layer                  │
│  Repositories → Local JSON + API    │
│  TravelPlanStore (UserDefaults/DB)  │
│  FavoritesStore                     │
└─────────────────────────────────────┘
```

**Additions needed:**
- `TravelPlanRepository` — CRUD for trips/itineraries (UserDefaults → Supabase)
- `FavoritesRepository` — saved places/activities persistence
- `GlobalSearchService` — unified search across all city data
- `WeatherRepository` — real Open-Meteo integration

---

## 8. Prioritized Implementation Roadmap

| Priority | Batch | Work |
|----------|-------|------|
| 1 | BATCH 2 | Navy design system (Colors.swift update) |
| 2 | BATCH 3 | Travel Planner (model + UI + persistence) |
| 3 | BATCH 4 | Global unified search |
| 4 | BATCH 5 | Favorites/Collections persistence |
| 5 | BATCH 5 | Activity/Place filters (budget, duration) |
| 6 | BATCH 6 | Real weather API (Open-Meteo, free) |
| 7 | BATCH 6 | JSON parsing off main thread |
| 8 | BATCH 7 | Share functionality |
| 9 | BATCH 7 | Onboarding flow |
| 10 | BATCH 8 | Offline city packs |
