# MetaCity — API Requirements
**Date:** 2026-12-11

## Currently Integrated

| Provider | Purpose | Status | Cost |
|----------|---------|--------|------|
| Firebase Auth | User authentication | ✅ Active | Free tier |
| MapKit | World map display | ✅ Active | Free (Apple) |
| OSM / Overpass | Building footprints (bundled) | ✅ Bundled | Free |

## Recommended Integrations

| Provider | Purpose | License | Estimated Cost | Priority |
|----------|---------|---------|----------------|----------|
| Open-Meteo | Real-time weather | CC-BY 4.0 | Free | HIGH |
| Foursquare Places | Live POI data | Commercial | $0–$150/mo | MEDIUM |
| Wikimedia Commons | Place imagery | CC-BY-SA | Free | MEDIUM |
| Mapbox GL | Enhanced basemap | Commercial | ~$0.50/1k tiles | LOW |
| Ticketmaster Discovery | Local events | Commercial | Free tier | LOW |

## Credentials Required

| Service | Key Name | Where to Set |
|---------|----------|-------------|
| Firebase | `GoogleService-Info.plist` | Already present (placeholder) |
| Open-Meteo | No key needed | Public API |
| Foursquare | `FOURSQUARE_API_KEY` | Secrets manager |
| Mapbox | `MAPBOX_ACCESS_TOKEN` | Secrets manager |

## Data Licensing Notes

- **OSM data** used for 3D building footprints is © OpenStreetMap contributors, ODbL license.  
  Attribution must appear in app settings/about screen.
- **Foursquare** requires attribution badge in place detail views.
- **Wikimedia** images require CC-BY-SA attribution per image.
- **Open-Meteo** requires attribution in weather display.

## Implementation Priority

No paid APIs should be integrated without explicit product approval for recurring costs.  
All free-tier integrations (Open-Meteo, Wikimedia) can proceed immediately.  
Paid APIs should be abstracted behind protocols so mock/stub implementations can be swapped in.
