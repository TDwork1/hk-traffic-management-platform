#!/usr/bin/env python3
"""
Extract Hong Kong Traffic Snapshot Camera Locations from Traffic_Camera_Locations.gdb
(EPSG:2326 HK80 Grid -> EPSG:4326 WGS84) combining EN, TC, and SC layers.
Outputs: /home/antigravity/hk-traffic-platform/server/data/traffic_cameras.json
"""
import json
import os
import pyogrio
from pyproj import Transformer
from shapely import from_wkb

GDB_PATH = "/home/antigravity/hk-traffic-platform/data_raw/traffic_snapshots/Traffic_Camera_Locations.gdb"
OUT_PATH = "/home/antigravity/hk-traffic-platform/server/data/traffic_cameras.json"


def read_layer_map(layer_name):
    meta, _, geoms, fields = pyogrio.raw.read(GDB_PATH, layer=layer_name)
    col_names = list(meta["fields"])
    idx = {name: i for i, name in enumerate(col_names)}
    n = len(fields[0])
    out = {}
    for i in range(n):
        key = str(fields[idx["key_"]][i] or "").strip()
        if not key:
            continue
        out[key] = {
            "key": key,
            "region": str(fields[idx["region"]][i] or "").strip(),
            "district": str(fields[idx["district"]][i] or "").strip(),
            "description": str(fields[idx["description"]][i] or "").strip(),
            "url": str(fields[idx["url"]][i] or "").strip(),
            "wkb": geoms[i],
        }
    return out


def main():
    transformer = Transformer.from_crs("EPSG:2326", "EPSG:4326", always_xy=True)

    en_map = read_layer_map("Traffic_Camera_Locations_En")
    tc_map = read_layer_map("Traffic_Camera_Locations_Tc")
    sc_map = read_layer_map("Traffic_Camera_Locations_Sc")

    cameras = []
    for key, en in en_map.items():
        pt = from_wkb(en["wkb"])
        lng, lat = transformer.transform(pt.x, pt.y)
        tc = tc_map.get(key, {})
        sc = sc_map.get(key, {})
        cameras.append({
            "key": key,
            "lat": round(lat, 6),
            "lng": round(lng, 6),
            "region": en["region"],
            "regionTc": tc.get("region") or en["region"],
            "regionSc": sc.get("region") or en["region"],
            "district": en["district"],
            "districtTc": tc.get("district") or en["district"],
            "districtSc": sc.get("district") or en["district"],
            "description": en["description"],
            "descriptionTc": tc.get("description") or en["description"],
            "descriptionSc": sc.get("description") or en["description"],
            "url": en["url"] or f"https://tdcctv.data.one.gov.hk/{key}.JPG",
        })

    cameras.sort(key=lambda c: c["key"])
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(cameras, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Extracted {len(cameras)} trilingual Hong Kong traffic snapshot cameras -> {OUT_PATH}")
    print("Sample:", json.dumps(cameras[:3], ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
