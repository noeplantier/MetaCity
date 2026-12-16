#!/usr/bin/env python3
"""How far is each place of interest from the OpenStreetMap footprint that carries its name?

Run after adding or moving places: it prints those more than 30 m from their footprint and exits
with an error if there are any. A place with no footprint of its name cannot be checked (--missing
lists them).
"""
import json, math, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# A footprint of that name that is only a small part of the place.
NOT_THE_PLACE = {("Harajuku", "Yoyogi Park")}
GENERIC = {"the", "of", "de", "des", "du", "la", "le", "les", "and", "museum", "musee", "station", "park",
           "street", "tower", "building", "hotel", "market", "square", "place", "church", "temple", "shrine"}


def tokens(name):
    flat = unicodedata.normalize("NFKD", name.lower()).encode("ascii", "ignore").decode()
    return [t for t in re.findall(r"[a-z0-9]+", flat) if len(t) > 1]


import build_web_data as web   # names and rings exactly as the viewer draws them

FILLER = {"the", "of", "de", "des", "du", "la", "le", "les", "musee", "national", "paris", "centre", "square",
          "georges", "bali", "canggu", "seminyak", "kuta", "sanur", "uluwatu", "ubud", "tokyo"}


# The local or official name each place goes by in OpenStreetMap. Only a key: positions come from the data.
ALIASES = {
    "Hachiko Statue": ["忠犬ハチ公像", "ハチ公像", "忠犬ハチ公"], "Shibuya Scramble Square": ["渋谷スクランブルスクエア"],
    "Tokyo Metropolitan Government Building": ["東京都庁第一本庁舎", "東京都庁"], "Shinjuku Gyoen": ["新宿御苑"],
    "JR Shinjuku Station": ["新宿駅"], "Wako Building": ["和光", "銀座和光", "和光本館", "セイコーハウス", "SEIKO HOUSE GINZA"],
    "Kabuki-za Theatre": ["歌舞伎座"], "Mitsukoshi Ginza": ["銀座三越", "三越銀座店"], "Senso-ji Temple": ["浅草寺本堂", "浅草寺", "本堂"],
    "Kaminarimon Gate": ["雷門"], "Asakusa Shrine": ["浅草神社"], "Sumida Park": ["隅田公園"], "Akihabara Station": ["秋葉原駅"],
    "Animate Akihabara": ["アニメイト秋葉原", "アニメイト秋葉原本館"], "Yodobashi Camera Akiba": ["ヨドバシカメラ マルチメディアAkiba"],
    "Super Potato Retro Games": ["スーパーポテト", "スーパーポテト秋葉原店"], "Kanda Myojin Shrine": ["神田明神", "神田神社"],
    "Roppongi Hills": ["六本木ヒルズ森タワー"], "Mori Art Museum": ["森美術館"], "Roppongi Station": ["六本木駅"],
    "Unicorn Gundam": ["ユニコーンガンダム立像", "実物大ユニコーンガンダム立像"], "teamLab Planets TOKYO": ["チームラボプラネッツ"],
    "Tokyo Big Sight": ["東京ビッグサイト", "東京ビッグサイト会議棟", "会議棟"], "Palette Town": ["パレットタウン"],
    "Odaiba Seaside Park": ["お台場海浜公園"], "Meiji Jingu Shrine": ["明治神宮"], "Harajuku Station": ["原宿駅"],
    "Sunshine 60": ["サンシャイン60"], "Ikebukuro Station": ["池袋駅"], "Sunshine City": ["サンシャインシティ"],
    "Animate Ikebukuro": ["アニメイト池袋本店"], "Ueno Park": ["上野恩賜公園", "上野公園"],
    "Tokyo National Museum": ["東京国立博物館本館", "東京国立博物館"], "Ueno Zoological Gardens": ["恩賜上野動物園", "上野動物園"],
    "Ueno Station": ["上野駅"],
    # Seoul and Busan: the names OpenStreetMap carries there are Korean
    "Myeongdong Cathedral": ["명동대성당 본당", "명동대성당"], "Lotte Department Store Main Store": ["롯데백화점"],
    "Shinsegae Department Store Main Store": ["신세계백화점 본점 디 에스테이트", "신세계백화점 본점"],
    "Bank of Korea Money Museum": ["한국은행 화폐박물관"], "Gangnam Finance Center": ["강남파이낸스센터"],
    "Meritz Tower": ["메리츠타워"], "Gangnam Station Underground Shopping Center": ["강남역지하쇼핑센터"],
    "Kukkiwon": ["국기원"], "GS Tower": ["GS타워"], "Hongik Culture Park": ["홍익문화공원"],
    "Gyeongui Line Forest Park": ["경의선숲길공원"], "KT&G SangSang Madang": ["KT&G 상상마당 빌딩 (SangSang Madang)"],
    "AK& Hongdae": ["AK&홍대"], "Gyeongbokgung Palace": ["근정전"], "Gwanghwamun Gate": ["광화문"],
    "Gyeonghoeru Pavilion": ["경회루"], "Haeundae Beach": ["해운대 해수욕장"], "Grand Josun Busan": ["그랜드조선 부산"],
    "Gwangalli Beach": ["광안리해수욕장"], "Millak Waterside Park": ["수변공원"], "Millak Raw Fish Town": ["민락회타운"],
    "Jagalchi Market": ["Jalgachi Market", "자갈치시장"], "Busan Tower": ["부산타워"], "Gukje Market": ["국제시장"],
    "Yongdusan Park": ["용두산공원"],
    "Place des Vosges": ["Square Louis XIII"], "Musée Carnavalet": ["Musée Carnavalet - Histoire de Paris", "Musée Carnavalet"],
    "Marché des Enfants Rouges": ["Marché couvert des Enfants Rouges"], "Musée Delacroix": ["Musée national Eugène Delacroix"],
    "Elizabeth Tower": ["Big Ben"], "The Monument": ["Monument to the Great Fire of London"],
    "Palace of Westminster": ["Houses of Parliament"],
}


def same(poi, other):
    """The two names carry the same distinctive words: nothing added, nothing missing."""
    a, b = tokens(poi), tokens(other)
    key = lambda words: sorted(set(w for w in words if w not in FILLER))
    return bool(key(a)) and key(a) == key(b)


def distance(x, z, ring):
    pts = [(p["x"], p["z"]) for p in ring]
    inside, best = False, 1e9
    for (ax, az), (bx, bz) in zip(pts, pts[1:] + pts[:1]):
        if (az > z) != (bz > z) and x < ax + (bx - ax) * (z - az) / (bz - az):
            inside = not inside
        dx, dz = bx - ax, bz - az
        t = 0 if not (dx or dz) else max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
        best = min(best, math.hypot(x - ax - t * dx, z - az - t * dz))
    return 0.0 if inside else best


matched = unmatched = off = 0
missing = {}
for district in json.load(open(f"{ROOT}/web/data/index.json"))["cities"]:
    for entry in district["districts"]:
        ident = entry["id"]
        source = json.load(open(f"{ROOT}/MetaCity/Resources/Districts/{ident}.json"))
        items, _ = web.merge(source, ident, web.read_extras(ident))
        named = [(f["name"], f["polygon"]) for f in source["buildings"] + source.get("greenZones", []) if f.get("name")]
        named += [(i["name"], ring) for i in items if i.get("name") for ring in i["rings"][:1]]
        try:
            pois = json.load(open(f"{ROOT}/MetaCity/Resources/pois_{ident.lower()}.json"))["pois"]
        except FileNotFoundError:
            continue
        lat, lon = source["anchorLatitude"], source["anchorLongitude"]
        per_lon = 111_320 * math.cos(math.radians(lat))
        for poi in pois:
            x, z = (poi["longitude"] - lon) * per_lon, -(poi["latitude"] - lat) * 111_320
            hits = [(distance(x, z, ring), name, ring) for name, ring in named if same(poi["name"], name)
                    or unicodedata.normalize("NFKC", name).strip() in [unicodedata.normalize("NFKC", a) for a in ALIASES.get(poi["name"], [])]]
            if not hits:
                unmatched += 1; missing.setdefault(ident, []).append(poi["name"])
                continue
            matched += 1
            d, name, ring = min(hits, key=lambda h: h[0])
            if d > 30 and (ident, poi["name"]) not in NOT_THE_PLACE:
                off += 1
                cx = sum(p["x"] for p in ring) / len(ring)
                cz = sum(p["z"] for p in ring) / len(ring)
                print(f"{ident:14} {poi['name'][:30]:30} {d:5.0f} m  -> {name[:34]:34} "
                      f"{lat - cz / 111_320:.5f},{lon + cx / per_lon:.5f}")
print(f"matched by name: {matched}, no footprint of that name: {unmatched}", file=sys.stderr)
if "--missing" in sys.argv:
    for d, names in missing.items():
        print(f"{d}: " + " | ".join(names))
sys.exit(1 if off else 0)
