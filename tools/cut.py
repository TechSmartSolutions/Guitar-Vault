# Stronger background removal for hard photos (guitar color close to the background).
# usage: .venv/Scripts/python cut.py <model> <slug> [<slug> ...]
# Writes ../photos/cut/<slug>.png, which spotlight.mjs uses instead of its built-in cutout.
import json, sys
from pathlib import Path
from PIL import Image
from rembg import new_session, remove

here = Path(__file__).parent
photos = here.parent / "photos"
guitars = {g["slug"]: g for g in json.loads((here / "guitars.json").read_text())}
session = new_session(sys.argv[1])
for slug in sys.argv[2:]:
    g = guitars[slug]
    img = Image.open(photos / g["src"]).crop(tuple(g["box"]))
    remove(img, session=session).save(photos / "cut" / f"{slug}.png")
    print("cut", slug)
