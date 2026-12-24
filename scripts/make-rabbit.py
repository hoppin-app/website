#!/usr/bin/env python3
"""
make-rabbit.py: the hopping rabbit, as vector outlines.

The rabbit on the site is the same rig that draws the app's loading animation
(docs/design/logo/make_splash.py). This poses it through one whole hop (sit,
crouch, take off, fly, land, sit up again), traces each pose's outline and
writes the points to app/components/world/rabbitFrames.ts. The site draws
those outlines, so the rabbit stays sharp at any size and takes any colour.

Points are in the rig's own pixels (the sitting rabbit is about 360 tall). For
every frame (0, 0) is the ground under the middle of the body.

Usage (with the docs repo checked out next to this one, as in the hoppin parent):
  python3 scripts/make-rabbit.py [--docs ../docs]

Requires numpy and Pillow (make_splash.py imports it).
"""
from __future__ import annotations

import argparse
import importlib.util
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "app" / "components" / "world" / "rabbitFrames.ts"
POINTS = 88          # points per outline
STEP = 4             # sampling grid, in rig pixels


def load_rig(docs: Path):
    path = docs / "design" / "logo" / "make_splash.py"
    spec = importlib.util.spec_from_file_location("make_splash", path)
    module = importlib.util.module_from_spec(spec)
    sys.dont_write_bytecode = True
    spec.loader.exec_module(module)
    return module


def trace(field, xs, ys):
    """The longest zero contour of a sampled signed distance (marching squares)."""
    h, w = field.shape
    points, links = {}, {}

    def cross(kind, i, j):
        key = (kind, i, j)
        if key not in points:
            if kind == "h":
                a, b = field[i, j], field[i, j + 1]
                points[key] = (xs[j] + (xs[j + 1] - xs[j]) * a / (a - b), ys[i])
            else:
                a, b = field[i, j], field[i + 1, j]
                points[key] = (xs[j], ys[i] + (ys[i + 1] - ys[i]) * a / (a - b))
        return key

    inside = field < 0
    mixed = np.zeros((h - 1, w - 1), int)
    for di, dj in ((0, 0), (0, 1), (1, 0), (1, 1)):
        mixed += inside[di:h - 1 + di, dj:w - 1 + dj]
    for i, j in np.argwhere((mixed > 0) & (mixed < 4)):
        a, b, c, d = inside[i, j], inside[i, j + 1], inside[i + 1, j + 1], inside[i + 1, j]
        edges = []
        if a != b: edges.append(cross("h", i, j))
        if b != c: edges.append(cross("v", i, j + 1))
        if c != d: edges.append(cross("h", i + 1, j))
        if d != a: edges.append(cross("v", i, j))
        for k in range(0, len(edges), 2):
            links.setdefault(edges[k], []).append(edges[k + 1])
            links.setdefault(edges[k + 1], []).append(edges[k])

    best, seen = [], set()
    for start in links:
        if start in seen:
            continue
        loop, at, before = [], start, None
        while at is not None and at not in seen:
            seen.add(at)
            loop.append(points[at])
            following = [n for n in links[at] if n != before and n not in seen]
            before, at = at, (following[0] if following else None)
        if len(loop) > len(best):
            best = loop
    return np.array(best)


def resample(loop, count):
    """Evenly spaced points round the outline, starting from the rightmost."""
    loop = np.roll(loop, -int(np.argmax(loop[:, 0])), axis=0)
    closed = np.vstack([loop, loop[:1]])
    along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(closed, axis=0).T))])
    at = np.linspace(0, along[-1], count, endpoint=False)
    return np.stack([np.interp(at, along, closed[:, k]) for k in (0, 1)], axis=1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--docs", type=Path, default=HERE.parent.parent / "docs")
    rig = load_rig(parser.parse_args().docs)

    sit, look, crouch, takeoff, fly = rig.SIT, rig.LOOK, rig.CROUCH, rig.TAKEOFF, rig.LOGO
    # Coming down: nose towards the ground, front paws reaching for it, hind
    # legs drawn up under the body, ears still trailing behind.
    land = dict(fly, rot=24)
    for key, by in dict(headX=2, headY=-8, headDeg=-10, earFDeg=-6, earBDeg=6, earBX=6,
                        fPawX=-14, fPawY=26, bFootX=52, bFootY=8).items():
        land[key] += by

    smooth, out = rig.smooth, rig.ease_out
    # name, from, to, frames, easing. Each part ends where the next begins.
    parts = [
        ("crouch", sit, crouch, 5, smooth),
        ("launch", crouch, takeoff, 3, out),
        ("rise", takeoff, fly, 6, out),
        ("fall", fly, land, 6, smooth),
        ("absorb", land, crouch, 3, out),
        ("settle", crouch, sit, 5, smooth),
        ("look", sit, look, 4, smooth),
    ]

    xs = np.arange(-320, 900, STEP, float)
    ys = np.arange(-120, 1100, STEP, float)
    X, Y = np.meshgrid(xs, ys)
    frames, ranges = [], {}
    for name, a, b, count, ease in parts:
        ranges[name] = (len(frames), count)
        for i in range(count):
            pose = rig.mix(a, b, ease((i + 1) / count))
            loop = resample(trace(rig.rabbit_sdf(pose, X, Y), xs, ys), POINTS)
            hind, chest = rig._world(pose, 0, 0), rig._world(pose, pose["chestX"], pose["chestY"])
            loop -= ((hind[0] + chest[0]) / 2, loop[:, 1].max())
            frames.append(np.rint(loop).astype(int))

    rows = ",\n".join('  "' + " ".join(f"{x},{y}" for x, y in f) + '"' for f in frames)
    parts_ts = ", ".join(f"{k}: [{s}, {n}]" for k, (s, n) in ranges.items())
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        "/* Generated by scripts/make-rabbit.py; do not edit. One outline per pose of\n"
        "   the logo's rabbit: x,y pairs, (0, 0) on the ground under its middle. */\n\n"
        "/** Where each part of a hop starts in FRAMES, and how many frames it has. */\n"
        f"export const PARTS = {{ {parts_ts} }} as const;\n\n"
        f"export const FRAMES = [\n{rows},\n];\n"
    )
    print(f"{len(frames)} frames, {OUT.stat().st_size / 1024:.1f} KB -> {OUT}")


if __name__ == "__main__":
    main()
