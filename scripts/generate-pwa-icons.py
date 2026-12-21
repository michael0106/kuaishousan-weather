"""Generate 快收伞（Open彩云） PWA icons (512 / 192 / 180) with a radar + cloud motif."""
from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

S = 1024
OUT = Path(__file__).resolve().parent.parent / "public" / "icons"


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def make_base() -> Image.Image:
    img = Image.new("RGBA", (S, S), "#061219")
    px = img.load()
    for y in range(S):
        ty = y / (S - 1)
        for x in range(S):
            tx = x / (S - 1)
            # Deep space teal vertical gradient
            r = lerp(5, 7, ty) + 4 * (1 - tx) * 0.25
            g = lerp(15, 36, ty) + 6 * (1 - ty) * 0.3
            b = lerp(23, 44, ty) + 8 * (1 - tx) * 0.25
            # Soft glow behind radar centre
            d = math.hypot(tx - 0.5, ty - 0.52)
            glow = max(0.0, 1 - d / 0.55) ** 2.4
            r += 10 * glow
            g += 62 * glow
            b += 56 * glow
            px[x, y] = (int(min(255, r)), int(min(255, g)), int(min(255, b)), 255)
    return img


def main() -> None:
    img = make_base()
    overlay = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    cx, cy = S / 2, S * 0.53
    teal = (62, 224, 196)
    teal_soft = (104, 235, 214)
    amber = (242, 180, 94)

    # Sweeping radar wedge (rotated gradient-like translucent fan)
    fan = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fan)
    steps = 26
    for i in range(steps):
        a0 = -62 + i * 2.0
        a1 = a0 + 2.6
        alpha = int(6 + i * 2.7)
        fd.pieslice((cx - 400, cy - 400, cx + 400, cy + 400), a0, a1, fill=(*teal, alpha))
    overlay = Image.alpha_composite(overlay, fan)
    d = ImageDraw.Draw(overlay)

    # Radar rings
    for radius, width, alpha in ((420, 5, 70), (322, 4, 48), (218, 4, 40)):
        d.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), outline=(*teal_soft, alpha), width=width)

    # Dashed outer ring
    for i in range(72):
        ang = math.radians(i * 5)
        if i % 2 == 0:
            x0 = cx + 480 * math.cos(ang)
            y0 = cy + 480 * math.sin(ang)
            x1 = cx + 493 * math.cos(ang)
            y1 = cy + 493 * math.sin(ang)
            d.line((x0, y0, x1, y1), fill=(*teal_soft, 46), width=3)

    # Sweep line
    sweep = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sweep)
    ang = math.radians(-18)
    sd.line((cx, cy, cx + 390 * math.cos(ang), cy + 390 * math.sin(ang)), fill=(*teal, 190), width=5)
    sweep = sweep.filter(ImageFilter.GaussianBlur(1.2))
    overlay = Image.alpha_composite(overlay, sweep)
    d = ImageDraw.Draw(overlay)

    # A couple of precipitation cells on the radar
    random.seed(7)
    for bx, by, rr, col in ((712, 314, 16, teal_soft), (268, 704, 11, amber), (776, 686, 9, teal_soft), (230, 318, 7, teal_soft)):
        d.ellipse((bx - rr * 2.4, by - rr * 2.4, bx + rr * 2.4, by + rr * 2.4), fill=(*col, 30))
        d.ellipse((bx - rr, by - rr, bx + rr, by + rr), fill=(*col, 220))

    # Cloud silhouette: overlapping circles + rounded base
    cloud = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    cd = ImageDraw.Draw(cloud)
    cloud_color = (239, 253, 249, 255)
    # shadow/glow
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((252, 382, 772, 730), fill=(*teal, 95))
    glow = glow.filter(ImageFilter.GaussianBlur(42))
    overlay = Image.alpha_composite(overlay, glow)
    d = ImageDraw.Draw(overlay)

    cd.ellipse((300, 462, 516, 678), fill=cloud_color)
    cd.ellipse((416, 354, 676, 614), fill=cloud_color)
    cd.ellipse((578, 452, 754, 628), fill=cloud_color)
    cd.rounded_rectangle((328, 574, 736, 676), radius=50, fill=cloud_color)
    # Soft inner shading on cloud bottom
    shade = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    shd = ImageDraw.Draw(shade)
    shd.ellipse((306, 574, 748, 726), fill=(120, 205, 195, 70))
    shade = shade.filter(ImageFilter.GaussianBlur(20))
    mask = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(mask)
    md.ellipse((300, 462, 516, 678), fill=255)
    md.ellipse((416, 354, 676, 614), fill=255)
    md.ellipse((578, 452, 754, 628), fill=255)
    md.rounded_rectangle((328, 574, 736, 676), radius=50, fill=255)
    cloud = Image.composite(shade, cloud, Image.composite(shade, Image.new("RGBA", (S, S), (0, 0, 0, 0)), mask).getchannel("A"))
    cloud = Image.alpha_composite(cloud, Image.new("RGBA", (S, S), (0, 0, 0, 0)))
    # Redraw crisp cloud on top after shade
    cd = ImageDraw.Draw(cloud)
    cd.ellipse((300, 462, 516, 678), fill=cloud_color)
    cd.ellipse((416, 354, 676, 614), fill=cloud_color)
    cd.ellipse((578, 452, 754, 628), fill=cloud_color)
    cd.rounded_rectangle((328, 574, 736, 676), radius=50, fill=cloud_color)
    # Cut the cloud interior to add a small radar pulse dot + rain marks
    cd.ellipse((466, 486, 554, 574), fill=(10, 32, 40, 255))
    cd.ellipse((488, 508, 532, 552), fill=(*teal, 255))
    cd.arc((478, 498, 542, 562), 200, 340, fill=(*teal_soft, 255), width=8)
    # Rain ticks below cloud
    for rx, ry in ((438, 700), (512, 712), (586, 700)):
        cd.rounded_rectangle((rx - 7, ry, rx + 7, ry + 42), radius=7, fill=(*teal, 235))

    overlay = Image.alpha_composite(overlay, cloud)

    # Subtle inner border
    d = ImageDraw.Draw(overlay)
    d.rounded_rectangle((28, 28, S - 28, S - 28), radius=196, outline=(*teal_soft, 46), width=4)
    img = Image.alpha_composite(img, overlay)

    # Rounded corner mask for "any" icon; apple icon uses full square (iOS applies mask)
    OUT.mkdir(parents=True, exist_ok=True)
    full = img.resize((512, 512), Image.Resampling.LANCZOS)
    full.save(OUT / "icon-512.png", optimize=True)
    img.resize((192, 192), Image.Resampling.LANCZOS).save(OUT / "icon-192.png", optimize=True)
    # Apple touch icon: no transparency, rounded corners are applied by iOS; keep square art
    apple = Image.new("RGB", (S, S), "#061219")
    apple.paste(img, mask=img.getchannel("A"))
    apple.resize((180, 180), Image.Resampling.LANCZOS).save(OUT / "icon-180.png", optimize=True)
    img.resize((32, 32), Image.Resampling.LANCZOS).save(OUT / "icon-32.png", optimize=True)
    print("generated icons in", OUT)


if __name__ == "__main__":
    main()
