#!/usr/bin/env python3
"""Resolve tools/metabolites.source.json against PubChem and write src/data/metabolites.json.

For every molecule/ion it looks up the PubChem CID by name, its molecular formula, and the
HMDB accession(s) PubChem cross-references, so the app never shows an id typed from memory.
Results are cached in tools/.pubchem-cache.json so re-runs are offline.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "tools", "metabolites.source.json")
CACHE = os.path.join(ROOT, "tools", ".pubchem-cache.json")
OUT = os.path.join(ROOT, "src", "data", "metabolites.json")
PUG = "https://pubchem.ncbi.nlm.nih.gov/rest/pug"


def get(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(1.5 * (attempt + 1))
        except urllib.error.URLError:
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"failed: {url}")


def lookup(query):
    q = urllib.parse.quote(query)
    props = get(f"{PUG}/compound/name/{q}/property/MolecularFormula,MolecularWeight,IUPACName/JSON")
    time.sleep(0.25)
    if not props:
        return None
    p = props["PropertyTable"]["Properties"][0]
    cid = p["CID"]
    xr = get(f"{PUG}/compound/cid/{cid}/xrefs/RegistryID/JSON")
    time.sleep(0.25)
    ids = []
    if xr:
        for info in xr["InformationList"]["Information"]:
            ids += [x for x in info.get("RegistryID", []) if re.fullmatch(r"HMDB\d{7}", x)]
    hmdb = sorted(set(ids))
    return {
        "cid": cid,
        "formula": p.get("MolecularFormula"),
        "mw": float(p["MolecularWeight"]) if p.get("MolecularWeight") else None,
        "hmdb": hmdb[0] if hmdb else None,
    }


def main():
    src = json.load(open(SRC, encoding="utf-8"))
    src.pop("_comment", None)
    cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    out = {}
    missing = []
    for key, spec in sorted(src.items()):
        name, query, kind = spec[:3]
        override = spec[3] if len(spec) > 3 else {}
        entry = {"name": name, "kind": kind}
        if query:
            if query not in cache:
                cache[query] = lookup(query)
                json.dump(cache, open(CACHE, "w"), indent=1)
            hit = cache[query]
            if hit:
                entry.update({k: v for k, v in hit.items() if v is not None})
            else:
                missing.append(f"{key} ({query})")
        # curated canonical accessions win over PubChem's lowest-numbered cross-reference
        entry.update(override)
        out[key] = entry
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    with_hmdb = sum(1 for v in out.values() if "hmdb" in v)
    print(f"wrote {len(out)} metabolites ({with_hmdb} with HMDB ids) -> {OUT}")
    if missing:
        print("not found on PubChem:", ", ".join(missing), file=sys.stderr)


if __name__ == "__main__":
    main()
