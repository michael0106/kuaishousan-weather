"""Generate 快收伞（Open彩云） brand & PWA icons from the approved 「版本① 棱镜折面伞」 geometry.

Deterministically renders the approved master motif (geometric faceted umbrella canopy
with cyan fold + 5 rounded rain bars on deep ink-blue #14182E) into:
- src/assets/brand-icon.svg, src/assets/favicon.svg
- public/icons/icon-{512,192,180,32}.png
- ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png (when ios/ exists)
- ios/App/App/public/icons/icon-*.png (when ios/App/App/public/icons exists)

Pure Pillow, supersampled vector rasterization (no network or external assets needed).
"""
from __future__ import annotations

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"

BG = "#14182E"
WHITE = "#FFFFFF"
CYAN = "#38CFF9"
RAIN_WIDTH = 30.0  # 1024-grid optical stroke width: keeps 5 rain bars crisp at 32–36px

# Traced deterministically from the confirmed master (版本①) on a 1024×1024 badge grid.
CANOPY_POLY = [
    (917, 463), (803, 324), (590, 232), (306, 283), (107, 471), (367, 425), (748, 556),
]
CYAN_POLY = [
    (373, 428), (744, 555), (916, 466), (803, 324), (602, 239), (701, 346), (701, 358),
]
# (x_top, y_top, x_bot, y_bot, color_key)
RAIN_BARS = [
    (402.4, 685.1, 390.0, 812.7, "white"),
    (480.6, 530.2, 457.2, 705.6, "cyan"),
    (516.8, 525.2, 491.0, 784.7, "white"),
    (543.5, 593.0, 541.2, 732.0, "cyan"),
    (584.4, 541.0, 583.0, 652.0, "white"),
]


def fmt_pts(points: list[tuple[float, float]]) -> str:
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in points)


def symbol_svg_markup(scale: float = 1.0) -> str:
    tx = (1.0 - scale) * 512.0
    ty = (1.0 - scale) * 512.0
    parts = [
        f'<g transform="translate({tx:.2f},{ty:.2f}) scale({scale:.4f})">',
        f'<polygon points="{fmt_pts(CANOPY_POLY)}" fill="{WHITE}" stroke="{WHITE}" stroke-width="4" stroke-linejoin="round"/>',
        f'<polygon points="{fmt_pts(CYAN_POLY)}" fill="{CYAN}"/>',
    ]
    for x1, y1, x2, y2, ckey in RAIN_BARS:
        col = WHITE if ckey == "white" else CYAN
        parts.append(
            f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" '
            f'stroke="{col}" stroke-width="{RAIN_WIDTH:.0f}" stroke-linecap="round"/>'
        )
    parts.append("</g>")
    return "\n  ".join(parts)


def build_svg(rx: int, scale: float) -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">\n'
        f'  <rect width="1024" height="1024" rx="{rx}" fill="{BG}"/>\n'
        f"  {symbol_svg_markup(scale)}\n"
        "</svg>\n"
    )


def draw_symbol(d: ImageDraw.ImageDraw, k: float, scale: float) -> None:
    """Draw motif on a supersampled canvas where k maps 1024-grid units to pixels."""
    tx = (1.0 - scale) * 512.0
    ty = (1.0 - scale) * 512.0

    def pt(x: float, y: float) -> tuple[float, float]:
        return ((x * scale + tx) * k, (y * scale + ty) * k)

    canopy = [pt(x, y) for x, y in CANOPY_POLY]
    cyan = [pt(x, y) for x, y in CYAN_POLY]
    # White base layer + cyan fold on top, stroked with matching color to avoid AA hairline seams
    d.polygon(canopy, fill=WHITE)
    d.line(canopy + [canopy[0]], fill=WHITE, width=max(1, round(4 * scale * k)), joint="curve")
    d.polygon(cyan, fill=CYAN)

    sw = max(1, round(RAIN_WIDTH * scale * k))
    r = sw / 2.0
    for x1, y1, x2, y2, ckey in RAIN_BARS:
        col = WHITE if ckey == "white" else CYAN
        px1, py1 = pt(x1, y1)
        px2, py2 = pt(x2, y2)
        d.line([(px1, py1), (px2, py2)], fill=col, width=sw)
        d.ellipse((px1 - r, py1 - r, px1 + r, py1 + r), fill=col)
        d.ellipse((px2 - r, py2 - r, px2 + r, py2 + r), fill=col)


def render_png(size: int, scale: float, rounded: bool, supersample: int = 4) -> Image.Image:
    big = size * supersample
    im = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    radius = round(128 * scale * (big / 1024)) if rounded else 0
    d.rounded_rectangle((0, 0, big - 1, big - 1), radius=radius, fill=BG)
    draw_symbol(d, big / 1024.0, scale)
    return im.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    # Vector SVG sources bundled by Vite (header logo + browser SVG favicon)
    (ROOT / "src" / "assets" / "brand-icon.svg").write_text(build_svg(rx=0, scale=1.0), encoding="utf-8")
    (ROOT / "src" / "assets" / "favicon.svg").write_text(build_svg(rx=128, scale=1.0), encoding="utf-8")

    OUT.mkdir(parents=True, exist_ok=True)
    # Full-bleed opaque square for maskable & apple-touch icons; rounded only for 32px tab fallback.
    icons = {
        "icon-512.png": render_png(512, scale=0.86, rounded=False),
        "icon-192.png": render_png(192, scale=0.92, rounded=False),
        "icon-180.png": render_png(180, scale=0.92, rounded=False).convert("RGB"),
        "icon-32.png": render_png(32, scale=1.0, rounded=True),
    }
    for name, im in icons.items():
        im.save(OUT / name, optimize=True)

    # iOS native AppIcon (1024x1024, no alpha) and bundled web icon copies
    ios_icon = ROOT / "ios" / "App" / "App" / "Assets.xcassets" / "AppIcon.appiconset"
    if ios_icon.is_dir():
        render_png(1024, scale=0.86, rounded=False).convert("RGB").save(
            ios_icon / "AppIcon-512@2x.png", optimize=True
        )
    ios_web_icons = ROOT / "ios" / "App" / "App" / "public" / "icons"
    if ios_web_icons.is_dir():
        for name, im in icons.items():
            im.save(ios_web_icons / name, optimize=True)

    print("generated brand + PWA + iOS icons from 版本① geometry")


if __name__ == "__main__":
    main()
