#!/usr/bin/env python3
"""Rebuild MetaCity/Resources/building_names.json: the building names global search needs, so the app
does not decode district files while the user types.

Run after changing anything in MetaCity/Resources/Districts/:

    python3 tools/build_building_name_index.py

`ContentIntegrityTests.test_buildingNameIndexMatchesTheDistrictFiles` fails if this is forgotten.
Authored overrides are not read: they change heights, styles and roofs, never names or ids.
"""

import json
from pathlib import Path

RESOURCES = Path(__file__).resolve().parent.parent / "MetaCity" / "Resources"


def main():
    # Exactly the districts the app offers in 3D; the folder also holds files that are not shipped.
    manifest = json.loads((RESOURCES / "CityManifest.json").read_text(encoding="utf-8"))
    shipped = sorted(district["id"] for island in manifest["islands"] for city in island["cities"]
                     for district in city["districts"] if district["dataBundled"])

    index = {}
    for district_id in shipped:
        data = json.loads((RESOURCES / "Districts" / f"{district_id}.json").read_text(encoding="utf-8"))
        index[district_id] = [[b["osmID"], b["name"]] for b in data["buildings"] if b.get("name")]

    out = RESOURCES / "building_names.json"
    out.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    named = sum(len(buildings) for buildings in index.values())
    print(f"{len(index)} districts, {named} named buildings -> {out} ({out.stat().st_size / 1e3:.0f} KB)")


if __name__ == "__main__":
    main()
