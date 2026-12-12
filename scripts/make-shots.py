"""Turns the app's website screenshots into public/shots/*.webp.

ios/scripts/capture_screenshots.sh saves them from the simulator, both on the
Aurora background: web-light/ with the phone in light mode, for the light
site, and web-dark/ in dark mode, for the dark site. The light ones become
<name>-light.webp and the dark ones <name>-dark.webp, at 644 x 1400 (a hair
is trimmed off the sides to fit the aspect).

Browsers and the image optimiser (/_next/image, Vercel's included) cache a
picture by its URL for hours, so a new screenshot under an old file name can
show the old one for a while: when a screen changes a lot, give it a new name.

    python3 website/scripts/make-shots.py <capture dir>    # needs Pillow
    python3 website/scripts/make-glows.py                  # then the glows
"""

import sys
from pathlib import Path

from PIL import Image

SHOTS = Path(__file__).resolve().parent.parent / "public" / "shots"
# The capture's file name → the website's. Give the website's names new values
# whenever what a screen shows changes, so browsers and the image optimiser
# fetch them anew, and never reuse a name the site has had before (check with
# `git log --all --name-only --format= -- public/shots | sort -u`): a browser
# that cached the old picture under that URL will keep showing it.
NAMES = {"inbox": "chat-list", "conversation": "thread", "mesh": "mesh-settings"}
SETS = {"web-light": "-light", "web-dark": "-dark"}
SIZE = (644, 1400)


def fit(shot: Image.Image) -> Image.Image:
    """Crops to SIZE's aspect (sides evenly, or the bottom), then scales."""
    w, h = shot.size
    target = SIZE[0] / SIZE[1]
    if w / h > target:
        new_w = round(h * target)
        left = (w - new_w) // 2
        shot = shot.crop((left, 0, left + new_w, h))
    else:
        shot = shot.crop((0, 0, w, round(w / target)))
    return shot.resize(SIZE, Image.LANCZOS)


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    captures = Path(sys.argv[1])
    for folder, suffix in SETS.items():
        for capture, name in NAMES.items():
            shot = fit(Image.open(captures / folder / f"{capture}.png").convert("RGB"))
            out = SHOTS / f"{name}{suffix}.webp"
            shot.save(out, "WEBP", quality=82, method=6)
            print(f"{out.name}: {out.stat().st_size} bytes")


if __name__ == "__main__":
    main()
