"""Three design proposals for the home screen's design-mode card art.

The problem being solved: the three pictures on the cards today are a
photograph of a wheel, a 3D render of speech bubbles and a neon line drawing -
three different mediums, none of them the app's own. The art band is a 3:2 crop
across the top of the card (`aspect-ratio: 3/2`, `object-fit: cover`, 16px top
corners) on `--fn-surface-control`, over a `#101014` canvas.

That 3:2 is exact, and so is the 900x600 drawn here, so `cover` never crops:
measured across 420-1600px viewports and all three column counts, the crop is
0.0%. The band is 387x258 at the widest and 290x193 in the three-column row,
which is the size that actually decides whether a drawing survives.

Every proposal is built on the card's own surface colour and carries no text -
the card supplies its heading, description, badge and action.

Three directions, three images each:

  A  technical drawing   hairlines, calibration ticks, one accent line
  B  bold two-colour     flat geometry, full-bleed shapes, no fine detail
  C  cinematic depth     soft light, volumetric primitives, richer palette

Usage:
    python support/make_design_mode_proposals.py [--out DIR] [--only ID]
"""
from __future__ import annotations

import argparse
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

# --------------------------------------------------------------------------
# tokens, read out of public/css/tokens.css
# --------------------------------------------------------------------------
CANVAS = (0x10, 0x10, 0x14)          # --ue-canvas
SURFACE_PANEL = (0x1C, 0x1C, 0x20)   # --ue-surface-panel
ELEVATED_MED = (0x20, 0x20, 0x24)    # --ue-elevated-medium
BORDER_SUBTLE = (0x34, 0x34, 0x37)   # --ue-border-subtle
ACCENT = (0x26, 0xBB, 0xFF)          # --ue-accent
ACCENT_HOVER = (0x69, 0xD0, 0xFF)    # --ue-accent-hover
TEXT = (0xFF, 0xFF, 0xFF)
TEXT_2 = (0xAC, 0xAC, 0xAD)

# palette additions, all from support/library.html
BLUE = (0x33, 0xBF, 0xFF)
BLUE_700 = (0xD6, 0xF2, 0xFF)
CYAN = (0x44, 0xD5, 0xBF)
GREEN = (0x5F, 0xE3, 0x67)
LIME = (0xAA, 0xE7, 0x55)
YELLOW = (0xF7, 0xD8, 0x2B)
AMBER = (0xF9, 0xA9, 0x1F)
ORANGE = (0xFE, 0x85, 0x39)
RED = (0xFD, 0x5E, 0x5E)
PINK = (0xE1, 0x66, 0xB6)
PURPLE = (0xBB, 0x6B, 0xF0)
INDIGO = (0x86, 0x8A, 0xFD)

W, H = 900, 600
S = 2
SW, SH = W * S, H * S

REPO = Path(__file__).resolve().parent.parent
DEFAULT_OUT = REPO / "public" / "concepts" / "_proposals" / "design-mode-art"
DEFAULT_CHECK = REPO / "support"

SEED = 20261207
FONT_SEMI = Path(r"C:\Windows\Fonts") / "seguisb.ttf"

# Each direction owns a background recipe, so its three images are a set: same
# surface, same grain, same resting light in the same place.
DIRECTIONS = {
    "A": {"label": "technical drawing", "glow": ACCENT, "glow_a": 0.07,
          "grid": 0.02, "grain": 1.8},
    "B": {"label": "bold two-colour", "glow": BLUE, "glow_a": 0.10,
          "grid": 0.0, "grain": 1.4},
    "C": {"label": "cinematic depth", "glow": PURPLE, "glow_a": 0.14,
          "grid": 0.0, "grain": 2.2},
}


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


# --------------------------------------------------------------------------
# canvas
# --------------------------------------------------------------------------
def radial_mask(cx, cy, rmax, pow_=1.0, src=None):
    r = max(2, int(rmax * 2))
    if src is None:
        src = int(min(512, max(96, r / 8)))
    g = Image.new("L", (src, src), 0)
    px = g.load()
    half = (src - 1) / 2.0
    for y in range(src):
        dy = (y - half) / half
        for x in range(src):
            dx = (x - half) / half
            d = math.hypot(dx, dy)
            px[x, y] = 0 if d >= 1.0 else int(255 * ((1.0 - d) ** pow_))
    return g.resize((r, r), Image.BICUBIC), (int(cx - rmax), int(cy - rmax),
                                             int(cx + rmax), int(cy + rmax))


def paste_radial(base, cx, cy, rmax, colour, opacity, pow_=1.0):
    m, box = radial_mask(cx, cy, rmax, pow_)
    m = m.point(lambda v: int(v * opacity))
    w, h = base.size
    x0, y0, x1, y1 = box
    cx0, cy0 = max(0, x0), max(0, y0)
    cx1, cy1 = min(w, x1), min(h, y1)
    if cx1 <= cx0 or cy1 <= cy0:
        return
    m = m.crop((cx0 - x0, cy0 - y0, cx1 - x0, cy1 - y0))
    layer = Image.new("RGBA", (cx1 - cx0, cy1 - cy0), colour + (0,))
    layer.putalpha(m)
    base.alpha_composite(layer, dest=(cx0, cy0))


def background(direction, tint=None):
    """The card's own surface, plus that direction's light and grain."""
    cfg = DIRECTIONS[direction]
    base = Image.new("RGBA", (SW, SH), SURFACE_PANEL + (255,))

    # a soft light in the same place for all nine, so the three directions differ
    # in treatment rather than in where the light comes from
    paste_radial(base, SW * 0.5, SH * 0.42, SW * 0.62,
                 tint or cfg["glow"], cfg["glow_a"], pow_=1.6)

    if cfg["grid"]:
        g = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
        gd = ImageDraw.Draw(g)
        step = 30 * S
        val = int(255 * cfg["grid"])
        for x in range(0, SW + step, step):
            gd.line([(x, 0), (x, SH)], fill=TEXT + (val,), width=S)
        for y in range(0, SH + step, step):
            gd.line([(0, y), (SW, y)], fill=TEXT + (val,), width=S)
        base.alpha_composite(g)

    # vignette
    m, box = radial_mask(SW * 0.5, SH * 0.45, SW * 0.78, 1.25)
    x0, y0 = max(0, box[0]), max(0, box[1])
    m = m.crop((x0 - box[0], y0 - box[1], x0 - box[0] + SW, y0 - box[1] + SH))
    dark = Image.new("RGBA", base.size, (0, 0, 0, 0))
    dark.putalpha(ImageChops.invert(m).point(lambda v: int(v * 0.30)))
    base.alpha_composite(dark, dest=(x0, y0))

    rnd = random.Random(SEED)
    sigma = DIRECTIONS[direction]["grain"]
    noise = Image.new("L", (SW, SH))
    noise.putdata([128 + int(rnd.gauss(0, sigma)) for _ in range(SW * SH)])
    grain = Image.new("RGBA", base.size, TEXT + (0,))
    grain.putalpha(ImageChops.difference(
        noise, Image.new("L", noise.size, 128)).point(lambda v: int(v * 0.5)))
    base.alpha_composite(grain)

    return base.convert("RGB").resize((W, H), Image.LANCZOS)


# --------------------------------------------------------------------------
# primitives
# --------------------------------------------------------------------------
def stroke(size, pts, width, colour, alpha=255, glow=0.0, glow_colour=None,
           glow_blur=None):
    """Rounded-cap polyline, drawn at 2x for clean joins."""
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    w = max(1, int(round(width)))
    d.line(list(pts), fill=colour + (alpha,), width=w, joint="curve")
    r = w / 2.0
    for (x, y) in (pts[0], pts[-1]):
        d.ellipse([x - r, y - r, x + r, y + r], fill=colour + (alpha,))
    if glow > 0:
        gc = glow_colour or colour
        blur = glow_blur if glow_blur is not None else width * 3.0
        m = layer.getchannel("A").filter(ImageFilter.MaxFilter(7)).filter(
            ImageFilter.GaussianBlur(blur))
        g = Image.new("RGBA", size, gc + (0,))
        g.putalpha(m.point(lambda v: min(int(v * glow), int(255 * 0.5))))
        g.alpha_composite(layer)
        return g
    return layer


def ring(size, cx, cy, r, width, colour, alpha=255, glow=0.0, glow_colour=None,
         start=0.0, end=360.0, dash=None):
    pts = []
    n = max(16, int(abs(end - start) / 1.5))
    for i in range(n + 1):
        a = math.radians(start + (end - start) * i / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    if dash:
        layer = Image.new("RGBA", size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        on, off = dash
        acc, drawing, seg = 0.0, True, [pts[0]]
        for i in range(1, len(pts)):
            acc += math.dist(pts[i - 1], pts[i])
            if acc >= (on if drawing else off):
                acc = 0.0
                seg.append(pts[i])
                if drawing and len(seg) > 1:
                    d.line(list(seg), fill=colour + (alpha,),
                           width=max(1, int(round(width))), joint="curve")
                seg = [pts[i]]
                drawing = not drawing
            else:
                seg.append(pts[i])
        if drawing and len(seg) > 1:
            d.line(list(seg), fill=colour + (alpha,),
                   width=max(1, int(round(width))), joint="curve")
        if glow > 0:
            gc = glow_colour or colour
            blur = width * 3.0
            m = layer.getchannel("A").filter(ImageFilter.GaussianBlur(blur))
            g = Image.new("RGBA", size, gc + (0,))
            g.putalpha(m.point(lambda v: min(int(v * glow), int(255 * 0.5))))
            g.alpha_composite(layer)
            return g
        return layer
    return stroke(size, pts, width, colour, alpha, glow, glow_colour)


def disc(size, cx, cy, r, colour, alpha=255, glow=0.0, glow_colour=None):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse([cx - r, cy - r, cx + r, cy + r],
                                  fill=colour + (alpha,))
    if glow > 0:
        gc = glow_colour or colour
        m = layer.getchannel("A").filter(ImageFilter.GaussianBlur(r * 1.5))
        g = Image.new("RGBA", size, gc + (0,))
        g.putalpha(m.point(lambda v: min(int(v * glow), int(255 * 0.45))))
        g.alpha_composite(layer)
        return g
    return layer


def poly(size, pts, colour, alpha=255, outline=None, width=1):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    if outline is None:
        d.polygon(pts, fill=colour + (alpha,))
    else:
        if colour is not None:
            d.polygon(pts, fill=colour + (alpha,))
        d.line(list(pts) + [pts[0]], fill=outline[0] + (outline[1],),
               width=max(1, int(round(width))), joint="curve")
    return layer


def ering(size, cx, cy, rx, ry, width, colour, alpha=255, start=-90,
          end=270, glow=0.0, glow_colour=None):
    """An elliptical ring, optionally an arc - a circle seen at an angle."""
    pts = []
    n = max(24, int(abs(end - start)))
    for i in range(n + 1):
        a = math.radians(start + (end - start) * i / n)
        pts.append((cx + rx * math.cos(a), cy + ry * math.sin(a)))
    return stroke(size, pts, width, colour, alpha, glow, glow_colour)


def smooth(pts, samples=40):
    pts = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(len(pts) - 3):
        p0, p1, p2, p3 = pts[i], pts[i + 1], pts[i + 2], pts[i + 3]
        for j in range(samples):
            t = j / samples
            t2, t3 = t * t, t * t * t
            out.append((
                0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t
                       + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
                       + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t
                       + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
                       + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)))
    out.append(pts[-1])
    return out


# --- glyphs ---------------------------------------------------------------
def g_check(size, cx, cy, s, colour, width, alpha=255):
    return stroke(size, [(cx - s * 0.50, cy + s * 0.02),
                         (cx - s * 0.12, cy + s * 0.40),
                         (cx + s * 0.52, cy - s * 0.42)], width, colour, alpha)


def g_dots(size, cx, cy, s, colour, alpha=255, r=None):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    r = r if r else s * 0.16
    for i in range(3):
        x = cx + (i - 1) * s
        ImageDraw.Draw(layer).ellipse([x - r, cy - r, x + r, cy + r],
                                      fill=colour + (alpha,))
    return layer


def g_bars(size, cx, cy, s, colour, width, alpha=255, n=3):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    for i in range(n):
        frac = (0.66, 1.0, 0.8)[i % 3]
        y = cy + (i - (n - 1) / 2) * s * 0.46
        layer.alpha_composite(stroke(layer.size,
                                     [(cx - s * 0.5, y), (cx - s * 0.5 + s * frac, y)],
                                     width, colour, alpha))
    return layer


def g_question(size, cx, cy, s, colour, width, alpha=255):
    """Question mark from three landmarks: bowl, stem, dot.

    The bowl is a real arc that opens to the lower-left, the stem drops from its
    right end, and the dot sits under the stem. A fitted bezier makes a crook at
    this size; a landmark layout makes a question mark."""
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    rb = s * 0.42
    bcy = cy - s * 0.30
    # bowl: from the left, over the top, down the right side to the stem's line
    layer.alpha_composite(ering(size, cx, bcy, rb, rb, width, colour, alpha,
                                start=200, end=348))
    # stem: from where the bowl ends, straight down
    sx = cx + rb * math.cos(math.radians(348))
    sy = bcy + rb * math.sin(math.radians(348))
    layer.alpha_composite(stroke(size, [(sx, sy), (sx, cy + s * 0.12)],
                                 width, colour, alpha))
    r = width * 1.25
    dy = cy + s * 0.60
    ImageDraw.Draw(layer).ellipse([sx - r, dy - r, sx + r, dy + r],
                                  fill=colour + (alpha,))
    return layer


def g_sparkle(size, cx, cy, s, colour, alpha=255):
    pts = []
    for i in range(8):
        a = math.radians(-90 + i * 45)
        r = s if i % 2 == 0 else s * 0.22
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    smooth_pts = []
    for i, p in enumerate(pts):
        nxt = pts[(i + 1) % 8]
        smooth_pts.append(p)
        smooth_pts.append(((p[0] + nxt[0]) / 2, (p[1] + nxt[1]) / 2))
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).polygon(smooth_pts, fill=colour + (alpha,))
    return layer


def bubble(size, box, radius, tail, fill=None, fill_alpha=255, outline=None,
           outline_alpha=255, width=2):
    """Rounded speech bubble with the tail merged into the body."""
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    if fill is not None:
        d.rounded_rectangle(box, radius=radius, fill=fill + (fill_alpha,))
    if outline is not None:
        o = Image.new("L", size, 0)
        ImageDraw.Draw(o).rounded_rectangle(box, radius=radius, fill=255)
        w = max(1, int(round(width)))
        inner = Image.new("L", size, 0)
        ImageDraw.Draw(inner).rounded_rectangle(
            [box[0] + w, box[1] + w, box[2] - w, box[3] - w],
            radius=max(0, radius - w), fill=255)
        ringm = ImageChops.subtract(o, inner)
        s = Image.new("RGBA", size, outline + (0,))
        s.putalpha(ringm.point(lambda v: int(v * outline_alpha / 255)))
        layer.alpha_composite(s)
    if tail == "left":
        tip = (box[0] + 26, box[3] - radius * 0.4)
        pts = [(tip[0] - 14, tip[1] - 34), (tip[0] - 46, tip[1] + 34),
               (tip[0] + 34, tip[1] - 2)]
    else:
        tip = (box[2] - 26, box[3] - radius * 0.4)
        pts = [(tip[0] + 14, tip[1] - 34), (tip[0] + 46, tip[1] + 34),
               (tip[0] - 34, tip[1] - 2)]
    if fill is not None:
        d.polygon(pts, fill=fill + (fill_alpha,))
    return layer


# --------------------------------------------------------------------------
# proposal A - technical drawing
# --------------------------------------------------------------------------
def a_guided(size):
    s = size[0] / 900.0
    P = lambda x, y: (x * s, y * s)
    art = Image.new("RGBA", size, (0, 0, 0, 0))

    # blueprint furniture: a hairline frame with tick marks, drawn faintly.
    # It sits inside the frame rather than on it, since the band can be cropped
    # by up to 3% at the edges when the card is narrow.
    frame = [P(52, 34), P(848, 34), P(848, 566), P(52, 566), P(52, 34)]
    art.alpha_composite(stroke(size, frame, 1.8 * s, TEXT, alpha=46))
    for x in range(110, 850, 62):
        art.alpha_composite(stroke(size, [P(x, 34), P(x, 48)], 1.8 * s, TEXT,
                                   alpha=52))
        art.alpha_composite(stroke(size, [P(x, 552), P(x, 566)], 1.8 * s, TEXT,
                                   alpha=52))
    for y in range(110, 560, 62):
        art.alpha_composite(stroke(size, [P(52, y), P(66, y)], 1.8 * s, TEXT,
                                   alpha=52))
        art.alpha_composite(stroke(size, [P(834, y), P(848, y)], 1.8 * s, TEXT,
                                   alpha=52))

    # the run: three steps along a measured line, left to right
    y0 = 294 * s
    x_start, x_end = 150, 750
    step_x = (272, 470, 668)
    art.alpha_composite(stroke(size, [(x_start * s, y0), (x_end * s, y0)],
                               2.6 * s, TEXT, alpha=170))

    for i, (x, col) in enumerate(zip(step_x, (GREEN, ACCENT, GREEN))):
        # the segment feeding this step is the accent; the rest of the run is white
        seg_x0 = x_start if i == 0 else step_x[i - 1]
        art.alpha_composite(stroke(
            size, [(seg_x0 * s, y0), (x * s, y0)],
            2.6 * s, col, alpha=225, glow=0.5, glow_colour=col))
        art.alpha_composite(disc(size, x * s, y0, 56 * s, CANVAS, alpha=150))
        art.alpha_composite(ring(size, x * s, y0, 56 * s, 2.8 * s, col,
                                 alpha=225, glow=0.45, glow_colour=col))
        # dimension ticks under each step
        art.alpha_composite(stroke(size, [(x * s, y0 + 72 * s),
                                         (x * s, y0 + 90 * s)],
                                   2.0 * s, TEXT, alpha=105))
        art.alpha_composite(stroke(size, [(x * s - 48 * s, y0 + 90 * s),
                                         (x * s + 48 * s, y0 + 90 * s)],
                                   2.0 * s, TEXT, alpha=105))
    # the run terminates in a stop mark, the way a measured line does
    art.alpha_composite(stroke(size, [(x_end * s, y0 - 16 * s),
                                     (x_end * s, y0 + 16 * s)], 2.6 * s, TEXT,
                                alpha=170))

    art.alpha_composite(g_question(size, step_x[0] * s, y0, 27 * s, TEXT,
                                   4.0 * s, alpha=245))
    art.alpha_composite(g_bars(size, step_x[1] * s, y0, 29 * s, TEXT, 4.0 * s,
                               alpha=245))
    art.alpha_composite(g_check(size, step_x[2] * s, y0, 31 * s, TEXT, 4.6 * s,
                                alpha=250))

    # offset crosses above the line, the way a drawing is set out
    for x in (211, 371, 569, 731):
        art.alpha_composite(stroke(size, [(x * s - 9 * s, y0 - 70 * s),
                                         (x * s + 9 * s, y0 - 52 * s)],
                                   2.0 * s, TEXT, alpha=80))
        art.alpha_composite(stroke(size, [(x * s - 9 * s, y0 - 52 * s),
                                         (x * s + 9 * s, y0 - 70 * s)],
                                   2.0 * s, TEXT, alpha=80))
    return art


def a_randomise(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    cx, cy = 432 * s, 296 * s
    R_TICK_OUT, R_TICK_IN, R_MID, R_INNER, R_HUB = (240 * s, 205 * s, 178 * s,
                                                    116 * s, 76 * s)

    # rings, outermost brightest, so the dial reads as a graduated instrument
    art.alpha_composite(ring(size, cx, cy, R_TICK_OUT, 2.8 * s, TEXT, alpha=230))
    art.alpha_composite(ring(size, cx, cy, R_TICK_IN, 2.4 * s, TEXT, alpha=155))
    art.alpha_composite(ring(size, cx, cy, R_MID, 2.0 * s, TEXT, alpha=90))
    art.alpha_composite(ring(size, cx, cy, R_HUB + 6 * s, 2.0 * s, TEXT, alpha=90))

    # ticks every 10 degrees on the outer band, every 30 longer
    for i in range(36):
        a = math.radians(i * 10)
        long_tick = i % 3 == 0
        r2 = R_TICK_OUT - (20 * s if long_tick else 12 * s)
        art.alpha_composite(stroke(
            size, [(cx + R_TICK_OUT * math.cos(a), cy + R_TICK_OUT * math.sin(a)),
                   (cx + r2 * math.cos(a), cy + r2 * math.sin(a))],
            2.4 * s, TEXT, alpha=165 if long_tick else 80))

    # the selected sector, between two long ticks, from the hub out to the ring
    a0, a1 = -40.0, 20.0
    wedge = [(cx, cy)]
    for i in range(21):
        t = math.radians(a0 + (a1 - a0) * i / 20)
        wedge.append((cx + R_TICK_IN * math.cos(t), cy + R_TICK_IN * math.sin(t)))
    art.alpha_composite(poly(size, wedge, ACCENT, alpha=58))
    # the sector's edges stay quiet; the hand is the one accent mark on the dial
    for a in (a0, a1):
        t = math.radians(a)
        art.alpha_composite(stroke(
            size, [(cx + R_HUB * math.cos(t), cy + R_HUB * math.sin(t)),
                   (cx + R_TICK_IN * math.cos(t), cy + R_TICK_IN * math.sin(t))],
            2.0 * s, ACCENT, alpha=95))

    # the hand, pointing into the selected sector - it ends at the ring so it does
    # not double up on the sector's own radial edges
    am = math.radians((a0 + a1) / 2)
    art.alpha_composite(stroke(
        size, [(cx, cy), (cx + (R_TICK_IN + 4 * s) * math.cos(am),
                          cy + (R_TICK_IN + 4 * s) * math.sin(am))],
        3.4 * s, ACCENT, alpha=245, glow=0.6, glow_colour=ACCENT))

    # hub
    art.alpha_composite(disc(size, cx, cy, R_HUB * 0.5, ACCENT, alpha=255))
    art.alpha_composite(ring(size, cx, cy, R_HUB * 0.5, 2.0 * s, TEXT, alpha=170))

    # pointer riding the rim at the top of the dial
    art.alpha_composite(poly(
        size, [(cx, cy - R_TICK_OUT + 26 * s), (cx - 24 * s, cy - R_TICK_OUT - 30 * s),
               (cx + 24 * s, cy - R_TICK_OUT - 30 * s)], None,
        outline=(ACCENT, 245), width=2.6 * s))
    art.alpha_composite(stroke(size, [(cx - 24 * s, cy - R_TICK_OUT - 30 * s),
                                     (cx + 24 * s, cy - R_TICK_OUT - 30 * s)],
                               2.6 * s, ACCENT, alpha=245))

    # calibration bracket to the right of the dial
    bx = cx + R_TICK_OUT + 50 * s
    art.alpha_composite(stroke(size, [(bx, cy - 108 * s), (bx, cy + 108 * s)],
                               2.0 * s, TEXT, alpha=110))
    for k in range(7):
        yy = cy - 108 * s + k * 36 * s
        art.alpha_composite(stroke(size, [(bx, yy),
                                         (bx + (50 if k % 3 else 66) * s, yy)],
                                   2.0 * s, TEXT, alpha=95))
    return art


def a_ai_chat(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))

    # a measured baseline the two bubbles sit on, as in a drafting layout
    art.alpha_composite(stroke(size, [(120 * s, 470 * s), (780 * s, 470 * s)],
                               1.8 * s, TEXT, alpha=75))
    art.alpha_composite(stroke(size, [(120 * s, 470 * s), (120 * s, 452 * s)],
                               1.8 * s, TEXT, alpha=75))
    art.alpha_composite(stroke(size, [(780 * s, 470 * s), (780 * s, 452 * s)],
                               1.8 * s, TEXT, alpha=75))

    # the reply: a wider bubble, higher and further right
    art.alpha_composite(bubble(size, [400 * s, 138 * s, 782 * s, 306 * s],
                               40 * s, "right", fill=CANVAS, fill_alpha=40,
                               outline=TEXT, outline_alpha=225, width=2.4 * s))
    art.alpha_composite(stroke(size, [(452 * s, 240 * s), (536 * s, 240 * s)],
                               2.2 * s, TEXT, alpha=120))
    art.alpha_composite(g_bars(size, 640 * s, 205 * s, 26 * s, TEXT, 3.0 * s,
                               alpha=170))
    art.alpha_composite(g_sparkle(size, 700 * s, 250 * s, 22 * s, ACCENT,
                                  alpha=250))
    art.alpha_composite(disc(size, 700 * s, 250 * s, 40 * s, ACCENT, alpha=30,
                             glow=0.6, glow_colour=ACCENT))

    # the ask: nearer the viewer, lower and left, with the ellipsis
    art.alpha_composite(bubble(size, [118 * s, 306 * s, 520 * s, 470 * s],
                               40 * s, "left", fill=SURFACE_PANEL,
                               outline=TEXT, outline_alpha=230, width=2.4 * s))
    art.alpha_composite(g_dots(size, 268 * s, 388 * s, 58 * s, TEXT, alpha=235,
                               r=9 * s))

    # dimension line linking the two, the technical tell
    art.alpha_composite(stroke(size, [(300 * s, 96 * s), (620 * s, 96 * s)],
                               1.6 * s, TEXT, alpha=70))
    art.alpha_composite(stroke(size, [(300 * s, 88 * s), (300 * s, 104 * s)],
                               1.6 * s, TEXT, alpha=70))
    art.alpha_composite(stroke(size, [(620 * s, 88 * s), (620 * s, 104 * s)],
                               1.6 * s, TEXT, alpha=70))
    return art


# --------------------------------------------------------------------------
# proposal B - bold two-colour: flat geometry, no fine detail, no depth
# --------------------------------------------------------------------------
def b_sphere(size, cx, cy, r, hue, light=(1.0, 1.0), core=0.72):
    """A flat disc with a soft radial falloff - no highlight, no shadow. It reads
    as a shape rather than a ball, which is the point of this direction."""
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    steps = 42
    for i in range(steps, 0, -1):
        t = i / steps
        rr = r * t
        f = 1.0 - core * (1.0 - t) ** 1.6
        col = mix(mix(hue, (0, 0, 0), 0.55), hue, f)
        ox = cx + (1 - light[0]) * r * 0.35
        oy = cy + (1 - light[1]) * r * 0.35
        ImageDraw.Draw(layer).ellipse([ox - rr, oy - rr, ox + rr, oy + rr],
                                      fill=col + (255,))
    return layer


def b_guided(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))

    # a large flat shape bleeding off the top-right, dark enough to stay ground
    art.alpha_composite(disc(size, 980 * s, 20 * s, 300 * s, BLUE, alpha=20))

    # one bold rule across the band, and three discs that grow and step down
    y = 262 * s
    art.alpha_composite(stroke(size, [(0, y), (900 * s, y)], 5 * s, TEXT,
                               alpha=60))
    discs = [(150, 82, TEXT, 255), (386, 106, ACCENT, 255), (632, 132, CYAN, 255)]

    # the accent bloom, behind the last disc only
    paste_radial(art, 632 * s, y, 300 * s, CYAN, 0.26, pow_=1.7)

    for i, (x, r, col, alpha) in enumerate(discs):
        art.alpha_composite(disc(size, x * s, y, r * s, col, alpha=alpha))
        if i < len(discs) - 1:
            nxt = discs[i + 1]
            art.alpha_composite(stroke(
                size, [(x * s + r * s, y), (nxt[0] * s - nxt[1] * s, y)],
                5 * s, TEXT, alpha=60))

    # centred punch-outs: a flat shape needs the negative space to read
    for x, r in ((150, 30), (386, 36), (632, 42)):
        art.alpha_composite(disc(size, x * s, y, r * s, SURFACE_PANEL, alpha=255))
    art.alpha_composite(g_question(size, 150 * s, y, 17 * s, TEXT, 3.6 * s))
    art.alpha_composite(g_bars(size, 386 * s, y, 20 * s, TEXT, 3.6 * s))
    art.alpha_composite(g_check(size, 632 * s, y, 22 * s, TEXT, 4.2 * s))
    return art


def b_randomise(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    cx, cy, R = 470 * s, 300 * s, 238 * s

    # solid dial, cut into six flat segments - colour as the only decoration
    seg = 60.0
    tones = ((CYAN, 255), (AMBER, 240), (BLUE, 255), (YELLOW, 235),
             (PINK, 235), (PURPLE, 235))
    for i, (col, a) in enumerate(tones):
        a0 = -90 + i * seg
        pts = [(cx, cy)]
        for k in range(25):
            t = math.radians(a0 + seg * k / 24)
            pts.append((cx + R * math.cos(t), cy + R * math.sin(t)))
        art.alpha_composite(poly(size, pts, col, alpha=a))

    # radii as thick flats, on the same angles as the rim's own cuts
    for i in range(6):
        a = math.radians(-90 + i * seg)
        art.alpha_composite(stroke(
            size, [(cx, cy), (cx + R * math.cos(a), cy + R * math.sin(a))],
            6 * s, SURFACE_PANEL, alpha=255))
    am = math.radians(-60)
    art.alpha_composite(stroke(
        size, [(cx, cy), (cx + R * math.cos(am), cy + R * math.sin(am))],
        6 * s, ACCENT, alpha=255))

    # rim, notched once at the selected radius so it reads as two plates rather
    # than a plain circle
    art.alpha_composite(ring(size, cx, cy, R + 8 * s, 7 * s, TEXT, alpha=225))
    am_deg = -60.0
    art.alpha_composite(ring(size, cx, cy, R + 8 * s, 9 * s, CANVAS,
                             alpha=255, start=am_deg - 3.4, end=am_deg + 3.4))

    # hub: three flat rings, no mud
    art.alpha_composite(disc(size, cx, cy, 60 * s, SURFACE_PANEL, alpha=255))
    art.alpha_composite(disc(size, cx, cy, 46 * s, TEXT, alpha=240))
    art.alpha_composite(disc(size, cx, cy, 30 * s, ACCENT, alpha=255))
    art.alpha_composite(poly(
        size, [(cx, cy - R - 70 * s), (cx - 34 * s, cy - R - 4 * s),
               (cx + 34 * s, cy - R - 4 * s)], AMBER, alpha=255))
    return art


def b_ai_chat(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))

    # a large flat field behind, bleeding off two edges
    art.alpha_composite(disc(size, 190 * s, 120 * s, 300 * s, BLUE, alpha=34))

    # back bubble: flat white
    art.alpha_composite(bubble(size, [352 * s, 132 * s, 830 * s, 344 * s],
                               56 * s, "right", fill=TEXT, fill_alpha=240))
    art.alpha_composite(g_bars(size, 512 * s, 206 * s, 32 * s, SURFACE_PANEL,
                               4.4 * s, alpha=255))
    art.alpha_composite(g_bars(size, 646 * s, 280 * s, 32 * s, SURFACE_PANEL,
                               4.4 * s, alpha=255))
    art.alpha_composite(g_sparkle(size, 752 * s, 214 * s, 44 * s, ACCENT,
                                  alpha=255))
    art.alpha_composite(g_sparkle(size, 800 * s, 286 * s, 18 * s, ACCENT,
                                  alpha=200))

    # front bubble: flat accent, overlapping the white one
    art.alpha_composite(bubble(size, [68 * s, 268 * s, 546 * s, 480 * s],
                               56 * s, "left", fill=ACCENT, fill_alpha=255))
    art.alpha_composite(g_dots(size, 292 * s, 374 * s, 76 * s, TEXT, alpha=250,
                               r=15 * s))
    return art


# --------------------------------------------------------------------------
# proposal C - cinematic depth: soft light, volumes, one bloom per image
# --------------------------------------------------------------------------
def c_ball(size, cx, cy, r, hue, key=(0.34, 0.30), key_strength=0.62,
           lift=0.30):
    """A lit sphere: a shaded body plus a rim light and a soft ground shadow."""
    layer = Image.new("RGBA", size, (0, 0, 0, 0))

    # contact shadow, offset down and slightly right
    sh = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse([cx - r * 1.02, cy - r * 0.96 + r * 0.34,
                                cx + r * 1.02, cy + r * 0.96 + r * 0.34],
                               fill=(0, 0, 0, 150))
    layer.alpha_composite(sh.filter(ImageFilter.GaussianBlur(r * 0.22)))

    # body: dark at the lower-right, lit at the upper-left
    steps = 56
    for i in range(steps, 0, -1):
        t = i / steps
        rr = r * t
        ox = cx + key[0] * r * (1 - t) * 1.3
        oy = cy + key[1] * r * (1 - t) * 1.3
        shade = (1 - t) ** 1.7
        col = mix(hue, (0, 0, 0), shade * (1 - lift) * 1.5)
        col = mix(col, mix(hue, TEXT, 0.55), key_strength * max(0.0, 1 - t * 2.4))
        ImageDraw.Draw(layer).ellipse([ox - rr, oy - rr, ox + rr, oy + rr],
                                      fill=col + (255,))

    # rim light along the upper-left edge
    rim = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(rim).ellipse([cx - r, cy - r, cx + r, cy + r],
                                outline=mix(hue, TEXT, 0.62) + (190,),
                                width=max(2, int(r * 0.045)))
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).ellipse([cx - r * 2, cy - r * 2, cx + r * 2, cy + r * 2],
                                 fill=255)
    grad = Image.new("L", (1, 256))
    gp = grad.load()
    for i in range(256):
        gp[0, i] = int(255 * max(0.0, (i / 255 - 0.35) / 0.5) ** 1.2)
    rim.putalpha(ImageChops.multiply(rim.getchannel("A"),
                                     grad.resize(size, Image.BILINEAR)))
    layer.alpha_composite(rim)

    # specular sheen
    sheen = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(sheen).ellipse(
        [cx - r * 0.62, cy - r * 0.72, cx - r * 0.06, cy - r * 0.22],
        fill=TEXT + (70,))
    layer.alpha_composite(sheen.filter(ImageFilter.GaussianBlur(r * 0.10)))
    return layer


def c_guided(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))

    # the light well the objects sit in
    paste_radial(art, 470 * s, 300 * s, 470 * s, BLUE, 0.16, pow_=2.0)

    ct = Image.new("RGBA", size, (0, 0, 0, 0))
    ct.alpha_composite(stroke(
        size, smooth([(120 * s, 402 * s), (330 * s, 356 * s), (560 * s, 316 * s),
                      (800 * s, 268 * s)], 30), 3.4 * s, TEXT, alpha=90))
    art.alpha_composite(ct)

    # three volumes along the path, rising and growing
    art.alpha_composite(c_ball(size, 190 * s, 372 * s, 54 * s, INDIGO,
                               lift=0.34))
    art.alpha_composite(c_ball(size, 440 * s, 312 * s, 78 * s, BLUE, lift=0.40))
    art.alpha_composite(c_ball(size, 706 * s, 240 * s, 104 * s, CYAN, lift=0.46))

    # one accent bloom, on the last step only
    paste_radial(art, 706 * s, 240 * s, 250 * s, CYAN, 0.22, pow_=2.0)
    art.alpha_composite(g_check(size, 706 * s, 240 * s, 52 * s, CANVAS, 9 * s,
                                alpha=170))
    return art


def c_randomise(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    cx, cy = 430 * s, 318 * s
    Rx, Ry, tube = 258 * s, 172 * s, 32 * s

    paste_radial(art, cx, cy, 480 * s, AMBER, 0.15, pow_=2.0)

    # A wheel as a metal ring seen at a tilt: the far half of the band is in
    # shadow and the near half catches the light, which is what makes it a ring
    # rather than a flat disc with a hole in it.
    def band(alpha, width_scale=1.0):
        b = Image.new("RGBA", size, (0, 0, 0, 0))
        b.alpha_composite(ering(size, cx, cy, Rx, Ry, tube * 2 * width_scale,
                                mix(AMBER, (0, 0, 0), 0.34), alpha=alpha))
        return b

    # cast shadow beneath, so the ring sits in the same light as the rest
    sh = band(120, 1.0)
    art.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22 * s))
                        .transform(sh.size, Image.AFFINE,
                                   (1, 0, 0, 0, 1, -26 * s)))

    art.alpha_composite(band(255))

    # the far half, darkened; the near half stays bright
    band_alpha = band(255).getchannel("A")
    dark = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(dark).rectangle([0, 0, SW, cy - 4 * s],
                                   fill=(0, 0, 0, 132))
    art.alpha_composite(Image.composite(dark, Image.new("RGBA", size, (0, 0, 0, 0)),
                                        band_alpha))

    # the lit top edge of the band
    art.alpha_composite(ering(size, cx, cy, Rx, Ry, tube * 0.6,
                              mix(AMBER, TEXT, 0.55), alpha=165))

    # segment marks, on the band's front face, thick enough to read at 257px
    for i in range(12):
        a = math.radians(i * 30 + 15)
        ca, sa = math.cos(a), math.sin(a)
        art.alpha_composite(stroke(
            size, [(cx + (Rx - tube * 0.62) * ca, cy + (Ry - tube * 0.62) * sa),
                   (cx + (Rx + tube * 0.62) * ca, cy + (Ry + tube * 0.62) * sa)],
            7 * s, mix(AMBER, (0, 0, 0), 0.66), alpha=215))

    # the hub volume, and a pointer that rides the top of the ring
    art.alpha_composite(c_ball(size, cx, cy, 68 * s, INDIGO, lift=0.44))
    art.alpha_composite(poly(
        size, [(cx, cy - Ry - 8 * s), (cx - 30 * s, cy - Ry - 78 * s),
               (cx + 30 * s, cy - Ry - 78 * s)], ACCENT, alpha=248))
    paste_radial(art, cx, cy - Ry - 46 * s, 150 * s, ACCENT, 0.20, pow_=2.0)
    return art


def c_ai_chat(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))

    paste_radial(art, 450 * s, 300 * s, 420 * s, PURPLE, 0.16, pow_=2.0)

    # ask (front, left, indigo) and reply (back, right, blue), both as volumes
    def vol_bubble(box, radius, tail, hue, alpha=255):
        layer = bubble(size, box, radius, tail, fill=hue, fill_alpha=alpha)
        # a darker under-edge so the shape has a side in shadow
        edge = bubble(size, [box[0], box[1] + radius * 0.30, box[2], box[3]],
                      radius, tail, fill=mix(hue, (0, 0, 0), 0.5), fill_alpha=70)
        layer.alpha_composite(edge.filter(ImageFilter.GaussianBlur(radius * 0.35)))
        # top sheen
        sheen = Image.new("RGBA", size, (0, 0, 0, 0))
        ImageDraw.Draw(sheen).rounded_rectangle(
            [box[0] + radius * 0.3, box[1] + radius * 0.16,
             box[2] - radius * 0.3, box[1] + radius * 0.16 + (box[3] - box[1]) * 0.28],
            radius=radius * 0.6, fill=mix(hue, TEXT, 0.75) + (95,))
        layer.alpha_composite(sheen.filter(ImageFilter.GaussianBlur(radius * 0.20)))
        return layer

    # cast shadows first, so both volumes sit in the same light
    for box, radius in (([400 * s, 148 * s, 786 * s, 330 * s], 52 * s),
                        ([140 * s, 286 * s, 540 * s, 470 * s], 52 * s)):
        sh = Image.new("RGBA", size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle(
            [box[0], box[1] + 16 * s, box[2], box[3] + 16 * s], radius=radius,
            fill=(0, 0, 0, 160))
        art.alpha_composite(sh.filter(ImageFilter.GaussianBlur(26 * s)))

    art.alpha_composite(vol_bubble([400 * s, 148 * s, 786 * s, 330 * s],
                                   52 * s, "right", BLUE))
    art.alpha_composite(vol_bubble([140 * s, 286 * s, 540 * s, 470 * s],
                                   52 * s, "left", INDIGO))

    # the reply's content: a sparkle, and the ask's: three dots
    art.alpha_composite(disc(size, 700 * s, 214 * s, 74 * s,
                             mix(PURPLE, (0, 0, 0), 0.30), alpha=150,
                             glow=0.7, glow_colour=PURPLE))
    art.alpha_composite(g_sparkle(size, 700 * s, 214 * s, 46 * s, TEXT,
                                  alpha=250))
    art.alpha_composite(g_sparkle(size, 772 * s, 268 * s, 16 * s, ACCENT,
                                  alpha=235))
    art.alpha_composite(g_dots(size, 336 * s, 378 * s, 64 * s,
                               mix(INDIGO, TEXT, 0.85), alpha=250, r=14 * s))
    return art


# --------------------------------------------------------------------------
# render
# --------------------------------------------------------------------------
def make(prop_id, fn, out_dir):
    direction = prop_id[0]
    base = background(direction)
    art = fn((SW, SH)).resize((W, H), Image.BICUBIC)
    opaque = base.convert("RGBA")
    opaque.alpha_composite(art)
    jpg = out_dir / f"{prop_id}.jpg"
    opaque.convert("RGB").save(jpg, quality=94, subsampling=0, optimize=True,
                               progressive=True)
    return jpg


def contact_sheet(items, check_dir, name):
    """The three cards at the size they appear, on a card each."""
    f = ImageFont.truetype(FONT_SEMI, 15)
    cw, ch = 285, 300
    sheet = Image.new("RGB", (cw * len(items) + 40, ch + 44), (0x10, 0x10, 0x14))
    d = ImageDraw.Draw(sheet)
    for i, (prop_id, jpg, label) in enumerate(items):
        cx = 20 + i * cw
        d.rounded_rectangle([cx, 20, cx + 265, 290], radius=16,
                            fill=SURFACE_PANEL, outline=BORDER_SUBTLE)
        im = Image.open(jpg).convert("RGB").resize((265, 177), Image.LANCZOS)
        # clip the band to the card's top corners the way the CSS does
        mask = Image.new("L", (265, 177), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, 264, 176], radius=16,
                                               fill=255)
        ImageDraw.Draw(mask).rectangle([0, 16, 264, 176], fill=255)
        card = Image.new("RGB", (265, 177), SURFACE_PANEL)
        card.paste(im, (0, 0))
        sheet.paste(card, (cx, 20), mask)
        d.text((cx + 12, 206), label, font=f, fill=(255, 255, 255))
        d.text((cx + 12, 232), "description line one", font=f, fill=(150, 150, 154))
        d.text((cx + 12, 252), "description line two", font=f, fill=(150, 150, 154))
    sheet.save(check_dir / name, quality=95)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--check", type=Path, default=DEFAULT_CHECK)
    ap.add_argument("--only", type=str, default=None)
    args = ap.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)
    args.check.mkdir(parents=True, exist_ok=True)

    panels = [
        ("A1", a_guided, "Answer Questions"),
        ("A2", a_randomise, "Randomise"),
        ("A3", a_ai_chat, "Chat with AI"),
        ("B1", b_guided, "Answer Questions"),
        ("B2", b_randomise, "Randomise"),
        ("B3", b_ai_chat, "Chat with AI"),
        ("C1", c_guided, "Answer Questions"),
        ("C2", c_randomise, "Randomise"),
        ("C3", c_ai_chat, "Chat with AI"),
    ]
    if args.only:
        wanted = set(args.only.split(","))
        panels = [p for p in panels if p[0] in wanted]

    made = []
    for prop_id, fn, label in panels:
        jpg = make(prop_id, fn, args.out)
        made.append((prop_id, jpg, label))
        print(f"{prop_id}: {jpg.name} {jpg.stat().st_size // 1024} KB")

    for letter in ("A", "B", "C"):
        group = [m for m in made if m[0][0] == letter]
        if len(group) == 3:
            contact_sheet(group, args.check, f"proposal-{letter}-cardsize.png")
    print(f"wrote {args.out}")


if __name__ == "__main__":
    main()
