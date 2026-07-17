"""Build the tracked brand mark and Chrome icons from the image-2 master."""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageOps


SIZES = (16, 32, 48, 128)
BRAND_RED = (255, 36, 66)
MASTER_SIZE = 1024
ARTWORK_BOUNDS = (896, 512)
POPUP_MARK_SIZE = (512, 192)
POPUP_ARTWORK_BOUNDS = (480, 160)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Normalize a master image into Chrome extension PNG icons."
    )
    parser.add_argument(
        "master",
        nargs="?",
        default="assets/brand/logo-image2-master.png",
        help="Path to the image-2 master.",
    )
    parser.add_argument(
        "--output-dir",
        default="icons",
        help="Output directory relative to the current directory (default: icons).",
    )
    parser.add_argument(
        "--brand-output",
        default="assets/brand/logo.png",
        help="Path for the normalized 1024px public brand mark.",
    )
    parser.add_argument(
        "--popup-output",
        default="assets/brand/logo-popup.png",
        help="Path for the high-density popup wordmark.",
    )
    return parser.parse_args()


def flatten_brand_palette(image: Image.Image) -> Image.Image:
    """Reduce generation shading to the project's exact red/white palette."""

    rgba = image.convert("RGBA")
    flattened: list[tuple[int, int, int, int]] = []
    for red, green, blue, alpha in rgba.getdata():
        if alpha == 0:
            flattened.append((0, 0, 0, 0))
            continue

        white_mix = max(0.0, min(1.0, (min(green, blue) - 72) / 150))
        flattened.append(
            (
                round(BRAND_RED[0] + (255 - BRAND_RED[0]) * white_mix),
                round(BRAND_RED[1] + (255 - BRAND_RED[1]) * white_mix),
                round(BRAND_RED[2] + (255 - BRAND_RED[2]) * white_mix),
                alpha,
            )
        )
    rgba.putdata(flattened)
    return rgba


def normalized_master(master_path: Path) -> Image.Image:
    with Image.open(master_path) as source:
        source.seek(0)
        artwork = flatten_brand_palette(ImageOps.exif_transpose(source))

    alpha_bounds = artwork.getchannel("A").getbbox()
    if alpha_bounds is None:
        raise ValueError("The master image is fully transparent.")
    artwork = artwork.crop(alpha_bounds)
    artwork.thumbnail(ARTWORK_BOUNDS, Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (MASTER_SIZE, MASTER_SIZE), (0, 0, 0, 0))
    origin = ((MASTER_SIZE - artwork.width) // 2, (MASTER_SIZE - artwork.height) // 2)
    canvas.alpha_composite(artwork, origin)
    return canvas


def popup_mark(master: Image.Image) -> Image.Image:
    alpha_bounds = master.getchannel("A").getbbox()
    if alpha_bounds is None:
        raise ValueError("The normalized master is fully transparent.")
    artwork = master.crop(alpha_bounds)
    artwork.thumbnail(POPUP_ARTWORK_BOUNDS, Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", POPUP_MARK_SIZE, (0, 0, 0, 0))
    origin = (
        (POPUP_MARK_SIZE[0] - artwork.width) // 2,
        (POPUP_MARK_SIZE[1] - artwork.height) // 2,
    )
    canvas.alpha_composite(artwork, origin)
    return canvas


def save_png(image: Image.Image, destination: Path) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, format="PNG", optimize=False, compress_level=9)


def main() -> None:
    args = parse_args()
    master_path = Path(args.master).resolve(strict=True)
    output_dir = Path(args.output_dir).resolve()
    brand_output = Path(args.brand_output).resolve()
    popup_output = Path(args.popup_output).resolve()

    master = normalized_master(master_path)
    save_png(master, brand_output)
    print(f"Wrote {brand_output} ({MASTER_SIZE}x{MASTER_SIZE})")
    save_png(popup_mark(master), popup_output)
    print(f"Wrote {popup_output} ({POPUP_MARK_SIZE[0]}x{POPUP_MARK_SIZE[1]})")
    for size in SIZES:
        destination = output_dir / f"icon{size}.png"
        icon = master.resize((size, size), Image.Resampling.LANCZOS)
        save_png(icon, destination)
        print(f"Wrote {destination} ({size}x{size})")


if __name__ == "__main__":
    main()
