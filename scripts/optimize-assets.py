"""Rebuild optimized derivatives from the existing, local brand/background assets.
Requires Pillow; fontTools[brotli] is needed only for WOFF2 conversion.
Never downloads provider artwork. Originals and font licenses remain in public/.
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
output = root / "src/assets"
output.mkdir(exist_ok=True)
logo = Image.open(root / "public/assets/aniworth-logo-orange.png").convert("RGBA")
for width in (360, 720):
    logo.resize((width, width // 3), Image.Resampling.LANCZOS).save(
        output / f"aniworth-logo-{width}.webp", lossless=True, method=6
    )
for scene in ("adventure", "night-city", "fantasy"):
    image = Image.open(root / f"public/assets/home-{scene}.webp")
    for width in (960, 1672):
        resized = image.resize((width, round(width * image.height / image.width)), Image.Resampling.LANCZOS)
        resized.save(output / f"home-{scene}-{width}.webp", quality=83, method=6)

from fontTools.ttLib import TTFont
for name in ("sora", "changa"):
    font = TTFont(root / f"public/fonts/{name}-variable.ttf")
    font.flavor = "woff2"
    font.save(output / f"{name}-variable.woff2")
for path in sorted(output.iterdir()):
    print(path.name, path.stat().st_size)
