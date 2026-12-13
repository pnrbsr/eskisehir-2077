"""Extract TR-26 from the Geofabrik Turkey snapshot, independent of Overpass."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1] / "map-data" / "TR-26"
url = "https://download.geofabrik.de/europe/turkey-latest.osm.pbf"


def download():
    snapshot = root / "turkey.osm.pbf"
    if snapshot.exists():
        return snapshot
    partial = root / "turkey.osm.pbf.part"
    curl = ["curl.exe", "-fL", "--retry", "3", "--connect-timeout", "25"]
    digest = subprocess.check_output(curl + ["-sS", url + ".md5"]).split()[0].decode().lower()
    stamp = root / "snapshot.md5"
    if partial.exists() and (not stamp.exists() or stamp.read_text() != digest):
        partial.replace(root / "older-snapshot.part")
    stamp.write_text(digest)
    subprocess.run(curl + ["-C", "-", "-o", str(partial), url], check=True)
    with partial.open("rb") as f:
        if hashlib.file_digest(f, "md5").hexdigest() != digest:
            partial.replace(root / "invalid-snapshot.part")
            raise ValueError("Arşiv doğrulanamadı. Yeniden indirin.")
    partial.replace(snapshot)
    return snapshot


def boundary_index(boundary):
    # Crossing parity works across unordered / reversed OSM member ways.
    bins = {}
    ends = set()
    for member in boundary["members"]:
        if member["role"] not in ("outer", "inner"):
            continue
        points = [(p["lon"], p["lat"]) for p in member["geometry"]]
        for p in (points[0], points[-1]):
            ends.symmetric_difference_update([p])
        for (x, y), (u, v) in zip(points, points[1:]):
            if y == v:
                continue
            edge = x, y, v, (u-x)/(v-y)
            for row in range(int(min(y,v)*1000), int(max(y,v)*1000)+1):
                bins.setdefault(row, []).append(edge)
    if ends or not bins:
        raise ValueError("İl sınırı kapalı değil.")
    return bins


def main():
    boundary = json.loads((root / "boundary.json").read_text(encoding="utf-8"))
    if boundary["id"] != 223421 or boundary["tags"]["ISO3166-2"] != "TR-26":
        raise ValueError("TR-26 sınırı doğrulanamadı.")
    rows = boundary_index(boundary)
    b = boundary["bounds"]
    out = root / "eskisehir.osm.pbf"
    if out.exists():
        print("Hazır:", out)
        return
    libs = root / "python-packages"
    sys.path.insert(0, str(libs))
    if not (libs / "osmium").exists():
        print("Harita okuyucu proje klasörüne kuruluyor.")
        subprocess.run([sys.executable, "-m", "pip", "install", "--only-binary=:all:",
                        "--target", str(libs), "osmium==4.4.0"], check=True)
    import osmium
    source = download()
    tmp = root / "eskisehir.partial.osm.pbf"
    print("İl sınırı içindeki noktalar seçiliyor.")
    count = 0
    with osmium.ForwardReferenceWriter(str(tmp), str(source), overwrite=True,
                                       back_references=True, remove_tags=False) as writer:
        for i, node in enumerate(osmium.FileProcessor(str(source), osmium.osm.NODE)):
            if i and i % 5000000 == 0:
                print(i, "nokta tarandı,", count, "nokta seçildi.")
            lat = node.location.lat
            if not b["minlat"] <= lat <= b["maxlat"]:
                continue
            lon = node.location.lon
            if not b["minlon"] <= lon <= b["maxlon"]:
                continue
            inside = False
            for x, y, v, slope in rows.get(int(lat*1000), ()):
                if (y > lat) != (v > lat) and lon < x+(lat-y)*slope:
                    inside = not inside
            if inside:
                writer.add_node(node)
                count += 1
        if not count:
            raise ValueError("İl sınırında veri bulunamadı.")
        print(count, "nokta seçildi. Bağlantılı yollar, binalar ve ilişkiler ekleniyor.")
    counts = dict(node=0, way=0, relation=0)
    for obj in osmium.FileProcessor(str(tmp)):
        counts[{"n":"node", "w":"way", "r":"relation"}[obj.type_str()]] += 1
    if counts["node"] < count or not all(counts.values()):
        raise ValueError("Çıktı eksik.")
    tmp.replace(out)
    (root / "archive.json").write_text(json.dumps(dict(source=url, license="© OpenStreetMap contributors · ODbL",
        relation=223421, file=out.name, counts=counts), ensure_ascii=False, indent=2), encoding="utf-8")
    print("Hazır:", out, counts)


if __name__ == "__main__":
    main()
