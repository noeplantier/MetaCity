#!/usr/bin/env python3
"""Download the building files of Project PLATEAU (Tokyo 23 wards, 2020) that cover the districts of
Tokyo, and nothing else: the 4.5 GB zip is read by byte ranges, its directory first, then only the
building files of the one-kilometre survey cells the districts touch.

    python3 -I tools/fetch_plateau_heights.py [--plan] <raw-dir> [district ...]

--plan only reads the directory and says what would be transferred.

Each file is saved as <raw-dir>/<mesh>_bldg.gml.gz. Nothing is downloaded twice. The raw files are
untrusted: keep <raw-dir> away from the code, then distil them with tools/build_plateau_heights.py.

Source: MLIT Japan, Project PLATEAU, "3D city model of Tokyo 23 wards (2020)":
https://www.geospatial.jp/ckan/dataset/plateau-tokyo23ku  (PLATEAU Site Policy, section 3: free use,
commercial included, with credit.)
"""
import gzip
import json
import math
import os
import re
import struct
import sys
import time
import urllib.request
import zipfile
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESOURCES = os.path.join(ROOT, "MetaCity", "Resources")

HOST = "gsic-opendata.s3.ap-northeast-1.amazonaws.com"
URL = ("https://" + HOST + "/national-gov/mlit/city-bureau/3d-city-model/2020/plateau-tokyo23ku/"
       "13100_tokyo23-ku_2020_citygml_3_2_op.zip")
AGENT = "map-extract/1.0"
EXPECTED = 4_489_044_157                      # bytes, as served on 2026-12-16: a different size is a different file
LIMIT = {"member": 120_000_000, "total": 600_000_000, "unpacked": 3_000_000_000, "unpacked member": 400_000_000}
MESH = re.compile(r"^(?:[^/]+/)*udx/bldg/(\d{8})_bldg_[^/]*\.gml$")


def get(start, end):
    """Bytes start..end-1 of the zip."""
    request = urllib.request.Request(URL, headers={"User-Agent": AGENT, "Range": f"bytes={start}-{end - 1}"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                if response.status != 206:
                    raise RuntimeError(f"expected a partial answer, got {response.status}")
                data = response.read(end - start + 1)
            if len(data) != end - start:
                raise RuntimeError(f"asked for {end - start} bytes, got {len(data)}")
            return data
        except Exception as error:
            if attempt == 3:
                raise
            print(f"  retry after: {error}", file=sys.stderr)
            time.sleep(2 + attempt * 3)


class Remote:
    """Just enough of a file for zipfile to read the directory: reads come from 1 MB blocks."""
    BLOCK = 1 << 20

    def __init__(self, size):
        self.size, self.at, self.blocks = size, 0, {}

    def seekable(self):
        return True

    def tell(self):
        return self.at

    def seek(self, offset, whence=0):
        self.at = offset if whence == 0 else self.at + offset if whence == 1 else self.size + offset
        return self.at

    def read(self, n=-1):
        end = self.size if n is None or n < 0 else min(self.size, self.at + n)
        out = bytearray()
        while self.at < end:
            number = self.at // self.BLOCK
            if number not in self.blocks:
                self.blocks[number] = get(number * self.BLOCK, min(self.size, (number + 1) * self.BLOCK))
            block = self.blocks[number]
            offset = self.at - number * self.BLOCK
            piece = block[offset:offset + end - self.at]
            out += piece
            self.at += len(piece)
        return bytes(out)


def districts():
    with open(os.path.join(RESOURCES, "CityManifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    for island in manifest["islands"]:
        for city in island["cities"]:
            if city["id"] == "tokyo":
                for district in city["districts"]:
                    if district.get("dataBundled"):
                        yield district


def mesh(lat, lon):
    """Third-order grid square code (JIS X 0410), eight digits."""
    p, a = int(lat * 1.5), int(lon) - 100
    lat1, lon1 = lat * 1.5 - p, lon - 100 - a
    q, b = int(lat1 * 8), int(lon1 * 8)
    lat2, lon2 = lat1 * 8 - q, lon1 * 8 - b
    return f"{p:02d}{a:02d}{q}{b}{int(lat2 * 10)}{int(lon2 * 10)}"


def cells(district):
    """The survey cells a district's buildings (and 60 m around them) touch."""
    with open(os.path.join(RESOURCES, district["dataPath"]), encoding="utf-8") as f:
        data = json.load(f)
    lat0, lon0 = data["anchorLatitude"], data["anchorLongitude"]
    xs = [p["x"] for b in data["buildings"] for p in b["polygon"]]
    zs = [p["z"] for b in data["buildings"] for p in b["polygon"]]
    per_lon = 111_320.0 * math.cos(math.radians(lat0))
    south, north = lat0 - (max(zs) + 60) / 111_320.0, lat0 - (min(zs) - 60) / 111_320.0
    west, east = lon0 + (min(xs) - 60) / per_lon, lon0 + (max(xs) + 60) / per_lon
    step_lat, step_lon = 30 / 3600, 45 / 3600          # one third-order cell
    found, lat = set(), south
    while lat < north + step_lat:
        lon = west
        while lon < east + step_lon:
            found.add(mesh(min(lat, north), min(lon, east)))
            lon += step_lon
        lat += step_lat
    return found


def main():
    args = [a for a in sys.argv[1:] if a != "--plan"]
    plan = len(args) != len(sys.argv) - 1
    if not args:
        sys.exit(__doc__)
    raw, wanted = args[0], set(args[1:])
    os.makedirs(raw, exist_ok=True)
    need = {}
    for district in districts():
        if not wanted or district["id"] in wanted:
            for code in cells(district):
                need.setdefault(code, []).append(district["id"])
    print(f"{len(need)} survey cells for {len({d for v in need.values() for d in v})} districts")

    # The directory of the zip: its last megabytes.
    head = urllib.request.Request(URL, method="HEAD", headers={"User-Agent": AGENT})
    with urllib.request.urlopen(head, timeout=60) as response:
        size = int(response.headers["Content-Length"])
    if size != EXPECTED:
        sys.exit(f"the zip is {size} bytes, not the {EXPECTED} this script was written for: check before going on")
    archive = zipfile.ZipFile(Remote(size))
    members = {}
    for info in archive.infolist():
        found = MESH.match(info.filename)
        if found and found.group(1) in need:
            members[found.group(1)] = info
    missing = sorted(set(need) - set(members))
    print(f"{len(members)} building files in the zip for those cells; none for {len(missing)}: {' '.join(missing)}")
    packed = sum(i.compress_size for i in members.values())
    unpacked = sum(i.file_size for i in members.values())
    print(f"to transfer: {packed / 1e6:.0f} MB, {unpacked / 1e6:.0f} MB once unpacked")
    if packed > LIMIT["total"] or unpacked > LIMIT["unpacked"] or any(i.compress_size > LIMIT["member"] or i.file_size > LIMIT["unpacked member"] for i in members.values()):
        sys.exit("more than agreed: stopping here")
    if plan:
        return

    done = 0
    for code, info in sorted(members.items()):
        out = os.path.join(raw, f"{code}_bldg.gml.gz")
        if os.path.exists(out):
            continue
        header = get(info.header_offset, info.header_offset + 30)
        if header[:4] != b"PK\x03\x04":
            sys.exit(f"{code}: no local header where the directory says")
        name_length, extra_length = struct.unpack("<HH", header[26:30])
        start = info.header_offset + 30 + name_length + extra_length
        data = get(start, start + info.compress_size)
        if info.compress_type == zipfile.ZIP_DEFLATED:
            inflater = zlib.decompressobj(-15)
            text = inflater.decompress(data, info.file_size + 1)
            if inflater.unconsumed_tail or len(text) != info.file_size:
                sys.exit(f"{code}: unpacked to {len(text)} bytes, the directory says {info.file_size}")
        elif info.compress_type == zipfile.ZIP_STORED:
            text = data
        else:
            sys.exit(f"{code}: unknown compression {info.compress_type}")
        if zlib.crc32(text) != info.CRC:
            sys.exit(f"{code}: checksum differs from the directory")
        with gzip.open(out + ".part", "wb", 6) as f:
            f.write(text)
        os.replace(out + ".part", out)
        done += 1
        print(f"  {code}: {info.compress_size / 1e6:.1f} MB -> {os.path.getsize(out) / 1e6:.1f} MB ({done}/{len(members)})", flush=True)
    print("done")


if __name__ == "__main__":
    main()
