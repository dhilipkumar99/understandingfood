#!/usr/bin/env python3
"""Build public/data/foods.json from the USDA FoodData Central SR Legacy CSV release.

Usage:
    python3 tools/build_foods.py [path/to/FoodData_Central_sr_legacy_food_csv_2018-04]

With no argument the zip is downloaded (public domain, ~6 MB) into a temp folder.
Output is a compact columnar JSON: every value is per 100 g of edible portion.
"""
import csv
import io
import json
import os
import sys
import tempfile
import urllib.request
import zipfile
from collections import defaultdict

SR_URL = "https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "data", "foods.json")

# key -> FDC nutrient id(s); the first id that has a value wins.
# Keep this list in step with src/data/nutrients.ts (same keys, same order).
NUTRIENTS = [
    ("energy", [1008]),
    ("water", [1051]),
    ("protein", [1003]),
    ("fat", [1004]),
    ("carbs", [1005]),
    ("fiber", [1079]),
    ("sugars", [2000]),
    ("addedSugars", [1235]),
    ("alcohol", [1018]),
    ("satFat", [1258]),
    ("mufa", [1292]),
    ("pufa", [1293]),
    ("transFat", [1257]),
    ("cholesterol", [1253]),
    ("calcium", [1087]),
    ("iron", [1089]),
    ("magnesium", [1090]),
    ("phosphorus", [1091]),
    ("potassium", [1092]),
    ("sodium", [1093]),
    ("zinc", [1095]),
    ("vitA", [1106]),
    ("vitC", [1162]),
    ("vitD", [1114]),
    ("vitE", [1109]),
    ("vitK", [1185]),
    ("thiamin", [1165]),
    ("riboflavin", [1166]),
    ("niacin", [1167]),
    ("vitB6", [1175]),
    ("folate", [1190, 1177]),
    ("vitB12", [1178]),
    ("choline", [1180]),
    ("caffeine", [1057]),
    # amino acids (g / 100 g)
    ("trp", [1210]), ("thr", [1211]), ("ile", [1212]), ("leu", [1213]), ("lys", [1214]),
    ("met", [1215]), ("cys", [1216]), ("phe", [1217]), ("tyr", [1218]), ("val", [1219]),
    ("arg", [1220]), ("his", [1221]), ("ala", [1222]), ("asp", [1223]), ("glu", [1224]),
    ("gly", [1225]), ("pro", [1226]), ("ser", [1227]),
]

SKIP_CATEGORIES = {"Quality Control Materials", "Branded Food Products Database"}


def fetch(path_arg):
    if path_arg:
        return path_arg
    tmp = tempfile.mkdtemp(prefix="srlegacy-")
    print("downloading", SR_URL, file=sys.stderr)
    data = urllib.request.urlopen(SR_URL).read()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        z.extractall(tmp)
    for root, _, files in os.walk(tmp):
        if "food.csv" in files:
            return root
    raise SystemExit("food.csv not found in archive")


def rows(folder, name):
    with open(os.path.join(folder, name), newline="", encoding="utf-8") as f:
        yield from csv.DictReader(f)


def rnd(x):
    if x == 0:
        return 0
    if abs(x) >= 100:
        return round(x)
    if abs(x) >= 10:
        return round(x, 1)
    if abs(x) >= 1:
        return round(x, 2)
    return float(f"{x:.3g}")


def main():
    folder = fetch(sys.argv[1] if len(sys.argv) > 1 else None)

    cats = {r["id"]: r["description"] for r in rows(folder, "food_category.csv")}
    units = {r["id"]: r["name"] for r in rows(folder, "measure_unit.csv")}

    wanted = {}
    for i, (_, ids) in enumerate(NUTRIENTS):
        for rank, nid in enumerate(ids):
            wanted[str(nid)] = (i, rank)

    values = defaultdict(dict)  # fdc_id -> idx -> (rank, amount)
    for r in rows(folder, "food_nutrient.csv"):
        hit = wanted.get(r["nutrient_id"])
        if not hit or r["amount"] == "":
            continue
        idx, rank = hit
        cur = values[r["fdc_id"]].get(idx)
        if cur is None or rank < cur[0]:
            values[r["fdc_id"]][idx] = (rank, float(r["amount"]))

    portions = defaultdict(list)
    for r in rows(folder, "food_portion.csv"):
        try:
            grams = float(r["gram_weight"])
        except ValueError:
            continue
        amount = r["amount"].rstrip("0").rstrip(".") if r["amount"] else ""
        unit = units.get(r["measure_unit_id"], "")
        unit = "" if unit == "undetermined" else unit
        label = " ".join(x for x in (amount, unit, r["modifier"] or r["portion_description"]) if x).strip()
        if label and grams > 0:
            portions[r["fdc_id"]].append((int(r["seq_num"] or 0), label, rnd(grams)))

    cat_names = sorted({cats[c] for c in cats if cats[c] not in SKIP_CATEGORIES})
    cat_index = {n: i for i, n in enumerate(cat_names)}

    foods = []
    for r in rows(folder, "food.csv"):
        cat = cats.get(r["food_category_id"])
        if cat not in cat_index:
            continue
        vals = values.get(r["fdc_id"], {})
        if 0 not in vals and 2 not in vals:  # no energy and no protein: useless
            continue
        vec = [None] * len(NUTRIENTS)
        for idx, (_, amt) in vals.items():
            vec[idx] = rnd(amt)
        # trim trailing nulls to save bytes
        while vec and vec[-1] is None:
            vec.pop()
        por = [[p[1], p[2]] for p in sorted(portions.get(r["fdc_id"], []))[:6]]
        foods.append([int(r["fdc_id"]), r["description"], cat_index[cat], vec, por])

    foods.sort(key=lambda f: f[1].lower())
    out = {
        "source": "USDA FoodData Central, SR Legacy (April 2018 release). Public domain.",
        "sourceUrl": "https://fdc.nal.usda.gov/",
        "basis": "per 100 g edible portion",
        "nutrients": [k for k, _ in NUTRIENTS],
        "categories": cat_names,
        "foods": foods,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"), ensure_ascii=False)
    print(f"wrote {len(foods)} foods -> {OUT} ({os.path.getsize(OUT) / 1e6:.2f} MB)", file=sys.stderr)


if __name__ == "__main__":
    main()
