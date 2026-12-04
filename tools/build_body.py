#!/usr/bin/env python3
"""Convert the brainiact human figure (amelia_standingv2.obj) into a compact point cloud.

Usage:
    python3 tools/build_body.py path/to/amelia_standingv2.obj

Writes public/data/body.bin: little-endian Int16 triplets in millimetres (x, y, z),
y up from the soles, the figure facing +z, patient's left on +x. A voxel filter
evens out the density so the hair and face don't dominate.
"""
import os
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "data", "body.bin")
VOXEL_CM = 0.9
MAX_POINTS = 32000


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    pts = []
    with open(sys.argv[1], encoding="utf-8", errors="ignore") as f:
        for line in f:
            if line.startswith("v "):
                _, x, y, z = line.split()[:4]
                pts.append((float(x), float(y), float(z)))
    v = np.asarray(pts, dtype=np.float32)
    v[:, 0] -= (v[:, 0].max() + v[:, 0].min()) / 2
    q = np.floor(v / VOXEL_CM).astype(np.int64)
    _, idx = np.unique(q, axis=0, return_index=True)
    p = v[idx]
    if len(p) > MAX_POINTS:
        p = p[np.random.default_rng(7).choice(len(p), MAX_POINTS, replace=False)]
    np.round(p * 10).astype("<i2").tofile(OUT)
    print(f"wrote {len(p)} points -> {OUT} ({os.path.getsize(OUT) / 1e3:.0f} kB)")


if __name__ == "__main__":
    main()
