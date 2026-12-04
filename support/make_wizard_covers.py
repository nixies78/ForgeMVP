"""Card covers for the wizard, drawn in the house style of the randomiser art.

THE REFERENCE
-------------
`public/concepts/_media/randomiser/{brands,flavours,game-types,hooks}` are 512x512
RGBA webp icons. Sampling them gives exactly three colours and nothing else:

    #C60F2D  crimson    the subject, the energy, the accent
    #F3EBE2  cream      negative space - eyes, teeth, highlights
    #3A1E5C  indigo     the line, the shadow, the second read

Flat fills, thick indigo outlines, bold silhouette poses, decorative bursts, no
gradients and no fine detail. Each icon also ships three alpha silhouettes
(`mask-main` full detail, `mask-light` sparse, `mask-dark` a solid blob) which the
reels use as lock states - the shapes are built to survive being flattened.

These covers wear the same three colours, the same outline weight and the same
figure style, so the wizard's first screen and the randomiser inside it look like
one product.

THREE TAKES
-----------
T1  the scene sits in a crimson disc, the way the icons sit in a reel window
T2  the scene sits in a rounded tile with an indigo frame and a step notch
T3  the scene is cut by a diagonal crimson field, the figure breaking the edge

Each take is three images: answer questions, randomise, chat with AI.

Usage:
    python support/make_wizard_covers.py [--out DIR] [--only ID]
"""
from __future__ import annotations

import argparse
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

# --------------------------------------------------------------------------
# the reference palette, sampled from the assets - do not substitute
# --------------------------------------------------------------------------
CRIMSON = (0xC6, 0x0F, 0x2D)
CREAM = (0xF3, 0xEB, 0xE2)
INDIGO = (0x3A, 0x1E, 0x5C)

# the card's own surface, from public/css/tokens.css
SURFACE_PANEL = (0x1C, 0x1C, 0x20)

W, H = 900, 600
S = 2
SW, SH = W * S, H * S

REPO = Path(__file__).resolve().parent.parent
DEFAULT_OUT = REPO / "public" / "concepts" / "_proposals" / "wizard-covers"
DEFAULT_CHECK = REPO / "support"
SEED = 20261211
FONT_SEMI = Path(r"C:\Windows\Fonts") / "seguisb.ttf"


def text_width(draw, s, font):
    return draw.textbbox((0, 0), s, font=font)[2]


# --------------------------------------------------------------------------
# flat-shape primitives
# --------------------------------------------------------------------------
class Canvas:
    """An RGBA layer with the house style's flat fills and thick outlines.

    `outline` is not a per-shape stroke: the whole layer is flattened and its
    silhouette outlined at the end. That is how the reference art gets one
    consistent line weight around every intersecting shape, and it is much
    closer to the real thing than stroking each part separately.

    Matches the reference's quality: fills flat, joins cut hard, and shapes
    UNION rather than accumulate seams.
    """

    def __init__(self, size):
        self.size = size
        self.im = Image.new("RGBA", size, (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    # --- fills ------------------------------------------------------------
    def disc(self, cx, cy, r, colour, alpha=255):
        self.d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=colour + (alpha,))
        return self

    def ell(self, cx, cy, rx, ry, colour, alpha=255, start=0, end=360):
        self.d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=colour + (alpha,))
        return self

    def rect(self, box, colour, radius=0, alpha=255):
        if radius:
            self.d.rounded_rectangle(box, radius=radius, fill=colour + (alpha,))
        else:
            self.d.rectangle(box, fill=colour + (alpha,))
        return self

    def poly(self, pts, colour, alpha=255):
        self.d.polygon(pts, fill=colour + (alpha,))
        return self

    def ring(self, cx, cy, r, width, colour, alpha=255):
        self.d.ellipse([cx - r, cy - r, cx + r, cy + r],
                       outline=colour + (alpha,), width=int(round(width)))
        return self

    def arc(self, cx, cy, r, width, colour, start, end, alpha=255):
        self.d.arc([cx - r, cy - r, cx + r, cy + r], start, end,
                   fill=colour + (alpha,), width=int(round(width)))
        return self

    def stroke(self, pts, width, colour, alpha=255):
        w = max(1, int(round(width)))
        self.d.line(list(pts), fill=colour + (alpha,), width=w, joint="curve")
        r = w / 2.0
        for (x, y) in (pts[0], pts[-1]):
            self.d.ellipse([x - r, y - r, x + r, y + r], fill=colour + (alpha,))
        return self

    # --- the outline ------------------------------------------------------
    def _expanded(self, radius):
        """Union of the silhouette stamped along a circle - expands the shape
        uniformly without the square corners MaxFilter would leave.

        Stepped at roughly the radius, not finer: sub-pixel steps cost several
        times the passes for a difference invisible at outline width."""
        m = self.im.getchannel("A")
        acc = Image.new("L", self.size, 0)
        steps = max(12, int(radius * 2.4))
        for i in range(steps):
            a = 2 * math.pi * i / steps
            dx, dy = radius * math.cos(a), radius * math.sin(a)
            acc = ImageChops.lighter(acc, m.transform(
                m.size, Image.AFFINE, (1, 0, -dx, 0, 1, -dy)))
        return acc

    def outlined(self, width, colour=INDIGO, alpha=255):
        """Flatten and wrap the whole lot in `colour`'s line."""
        stroke = self._expanded(width / 2.0)
        out = Image.new("RGBA", self.size, colour + (0,))
        out.putalpha(stroke.point(lambda v: int(v * alpha / 255)))
        out.alpha_composite(self.im)
        return out


def paste(base, layer, dest=(0, 0)):
    base.alpha_composite(layer, dest=dest)
    return base


# --------------------------------------------------------------------------
# the figure - one style, reused by every take so the set reads as one family
# --------------------------------------------------------------------------
def head(cv, cx, cy, r, core=CRIMSON, pad=CREAM, ink=INDIGO, ears=True,
         hat_top=None):
    """The reference's head shape: a wide dome, rounded ears, cream muzzle.

    Every asset in the four libraries has this head - a solid dome whose ears sit
    wide of the skull and whose face is a single cream pad. Reusing it is what
    makes the covers look like they came out of the same set."""
    # ears, behind the skull
    if ears:
        for sgn in (-1, 1):
            ex = cx + sgn * r * 0.86
            ey = cy - r * 0.30
            cv.disc(ex, ey, r * 0.36, core)
            cv.disc(ex, ey, r * 0.36, ink, alpha=0)   # keep the union honest
    # skull
    cv.ell(cx, cy, r * 1.06, r * 0.98, core)
    if hat_top:
        hat = Canvas(cv.size)
        hat.poly([(cx - r * 0.9, cy - r * 0.62), (cx + r * 0.9, cy - r * 0.62),
                  (cx + r * 0.62, cy - r * 1.5), (cx - r * 0.62, cy - r * 1.5)],
                  hat_top)
        hat.disc(cx, cy - r * 1.5, r * 0.62, hat_top)
        paste(cv.im, hat.outlined(r * 0.13))
    # face pad: cream, wide, slightly low
    cv.ell(cx, cy + r * 0.10, r * 0.66, r * 0.52, pad)
    return cv


def face_dots(cv, cx, cy, r, ink=INDIGO, wide=False):
    """Two pin eyes, and an optional open mouth - the reference's default face."""
    ex = r * 0.34 if wide else r * 0.26
    for sgn in (-1, 1):
        cv.disc(cx + sgn * ex, cy - r * 0.10, r * 0.11, ink)
    if wide:
        cv.ell(cx, cy + r * 0.34, r * 0.20, r * 0.15, ink)
    return cv


def face_grin(cv, cx, cy, r, ink=INDIGO, pad=CREAM):
    """Eyes shut and a grin with a cream tooth row - the cheerful plane."""
    for sgn in (-1, 1):
        cv.stroke([(cx + sgn * r * 0.34 - r * 0.12, cy - r * 0.12),
                   (cx + sgn * r * 0.34 + r * 0.12, cy - r * 0.12)],
                  r * 0.10, ink)
    cv.ell(cx, cy + r * 0.30, r * 0.30, r * 0.20, ink)
    cv.rect([cx - r * 0.22, cy + r * 0.20, cx + r * 0.22, cy + r * 0.28], pad)
    return cv


def face_shock(cv, cx, cy, r, ink=INDIGO):
    """Wide eyes and an open mouth - the startled plane, used for the spin."""
    for sgn in (-1, 1):
        cv.disc(cx + sgn * r * 0.32, cy - r * 0.10, r * 0.15, ink)
        cv.disc(cx + sgn * r * 0.32 + r * 0.05, cy - r * 0.14, r * 0.05, CREAM)
    cv.ell(cx, cy + r * 0.32, r * 0.17, r * 0.22, ink)
    return cv


def body(cv, cx, cy, w, h, colour=CRIMSON):
    """A chunky rounded torso, wider at the shoulders than the hips."""
    cv.ell(cx, cy + h * 0.5, w * 0.5, h * 0.5, colour)
    cv.rect([cx - w * 0.5, cy - h * 0.25, cx + w * 0.5, cy + h * 0.5], colour,
            radius=w * 0.24)
    return cv


def arm(cv, sx, sy, ex, ey, width, colour=CRIMSON):
    cv.stroke([(sx, sy), (ex, ey)], width, colour)
    cv.disc(ex, ey, width * 0.62, colour)
    return cv


def legs(cv, cx, base_y, spread, height, width, colour=CRIMSON):
    for sgn in (-1, 1):
        cv.stroke([(cx + sgn * spread * 0.28, base_y),
                   (cx + sgn * spread, base_y + height)], width, colour)
        cv.ell(cx + sgn * spread, base_y + height + width * 0.30,
               width * 0.78, width * 0.48, colour)
    return cv


# --- decorative marks, straight out of the reference ----------------------
def burst(cv, cx, cy, r, colour=CRIMSON, points=8, spike=0.42, inner=0.34):
    """A spiked star - the 'energy' mark, on hats, explosions and impacts."""
    pts = []
    for i in range(points * 2):
        a = math.radians(-90 + i * (180.0 / points))
        rad = r if i % 2 == 0 else r * inner
        pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    cv.poly(pts, colour)
    return cv


def wisp(cv, cx, cy, r, colour=CRIMSON, thick=0.30):
    """A four-point puff, for smoke and speed."""
    cv.poly([(cx, cy - r), (cx + r * thick / 2, cy - r * thick / 2),
             (cx + r, cy), (cx + r * thick / 2, cy + r * thick / 2),
             (cx, cy + r), (cx - r * thick / 2, cy + r * thick / 2),
             (cx - r, cy), (cx - r * thick / 2, cy - r * thick / 2)], colour)
    return cv


def question(cv, cx, cy, s, colour=CREAM, width=None):
    """A question mark, chunky, in the reference's cream."""
    width = width or s * 0.34
    cv.arc(cx, cy - s * 0.42, s * 0.40, width, colour, 170, 20)
    cv.stroke([(cx + s * 0.40 * math.cos(math.radians(-20)),
                cy - s * 0.42 + s * 0.40 * math.sin(math.radians(-20))),
               (cx, cy + s * 0.02)], width, colour)
    cv.disc(cx, cy + s * 0.52, width * 0.56, colour)
    return cv


def speech(cv, box, radius, tail, colour, tail_dir="left"):
    """A rounded bubble with a tail that comes DOWN off the bottom edge.

    The earlier version put the tail's tip below the box but started the polygon
    at the box's bottom-right corner, so it rendered as a floating triangle under
    the bubble rather than a tail attached to it."""
    cv.rect(box, colour, radius=radius)
    x0, y0, x1, y1 = box
    w = x1 - x0
    if tail_dir == "left":
        ax = x0 + w * 0.26
        tip = (x0 + w * 0.10, y1 + radius * 1.15)
    else:
        ax = x0 + w * 0.74
        tip = (x0 + w * 0.90, y1 + radius * 1.15)
    cv.poly([(ax, y1 - radius * 0.55), tip, (ax + radius * 1.30, y1 - radius * 0.55)],
            colour)
    return cv


def sparkle(cv, cx, cy, s, colour=CREAM, inner=0.26):
    """The AI sparkle, four points, long vertical - the reference's star."""
    cv.poly([(cx, cy - s), (cx + s * inner, cy - s * inner), (cx + s, cy),
             (cx + s * inner, cy + s * inner), (cx, cy + s),
             (cx - s * inner, cy + s * inner), (cx - s, cy),
             (cx - s * inner, cy - s * inner)], colour)
    return cv


def dots(cv, cx, cy, r, colour=INDIGO, n=3, gap=None):
    gap = gap or r * 2.4
    for i in range(n):
        cv.disc(cx + (i - (n - 1) / 2) * gap, cy, r, colour)
    return cv


# --------------------------------------------------------------------------
# ground - the same soft wash on the card surface for every cover
# --------------------------------------------------------------------------
def ground(tint=CRIMSON, opacity=0.10):
    base = Image.new("RGBA", (SW, SH), SURFACE_PANEL + (255,))
    r = max(4, int(SW * 0.62))
    src = 256
    g = Image.new("L", (src, src), 0)
    px = g.load()
    half = (src - 1) / 2.0
    for y in range(src):
        dy = (y - half) / half
        for x in range(src):
            dx = (x - half) / half
            d = math.hypot(dx, dy)
            px[x, y] = 0 if d >= 1.0 else int(255 * (1 - d) ** 1.9)
    m = g.resize((r * 2, r * 2), Image.BICUBIC).point(
        lambda v: int(v * opacity))
    lay = Image.new("RGBA", (r * 2, r * 2), tint + (0,))
    lay.putalpha(m)
    base.alpha_composite(lay, dest=(int(SW * 0.5 - r), int(SH * 0.46 - r)))

    rnd = random.Random(SEED)
    noise = Image.new("L", (SW, SH))
    noise.putdata([128 + int(rnd.gauss(0, 2.0)) for _ in range(SW * SH)])
    grain = Image.new("RGBA", base.size, (255, 255, 255, 0))
    grain.putalpha(ImageChops.difference(
        noise, Image.new("L", noise.size, 128)).point(lambda v: int(v * 0.5)))
    base.alpha_composite(grain)
    return base


# ==========================================================================
# take 1 - the crimson disc, as if the scene sat in a reel window
# ==========================================================================
def t1_guided(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    cx, cy, R = 470 * s, 300 * s, 244 * s

    # the disc, with an arc of ticks - a spinner, and far less noise than a
    # tick every few degrees, which turned to grit at card size
    cv = Canvas(size)
    cv.disc(cx, cy, R, CRIMSON)
    paste(art, cv.outlined(14 * s))

    # a broken cream ring inside the disc's edge, rather than ticks: the plates
    # cover the lower half of any tick ring, so an arc reads as deliberate where
    # a partly-hidden ring of ticks reads as damage
    ring_cv = Canvas(size)
    for a0, a1 in ((196, 232), (244, 280), (292, 328)):
        ring_cv.arc(cx, cy, R - 28 * s, 9 * s, CREAM, a0, a1)
    paste(art, ring_cv.im)

    # the scene, inside the disc: a route of three plates climbing to a flag
    fig = Canvas(size)
    base_y = cy + 128 * s
    plates = [(-176, 0), (-42, 26), (92, 52)]
    for i, (dx, hh) in enumerate(plates):
        x0 = cx + dx * s
        fig.rect([x0, base_y - 52 * s - hh * s, x0 + 138 * s, base_y],
                 CREAM, radius=14 * s)
        fig.rect([x0, base_y - 52 * s - hh * s, x0 + 138 * s,
                  base_y - 52 * s - hh * s + 11 * s], INDIGO, radius=6 * s)
    # the goal flag, planted on the top plate
    flag_x = cx + 156 * s
    fig.stroke([(flag_x, base_y - 52 * s), (flag_x, base_y - 158 * s)],
               10 * s, INDIGO)
    fig.poly([(flag_x, base_y - 158 * s), (flag_x + 74 * s, base_y - 136 * s),
              (flag_x, base_y - 110 * s)], CREAM)

    # the figure, standing on the middle plate, cheering - kept inside the disc
    figure(fig, cx - 40 * s, base_y - 130 * s, 200 * s, face="grin",
           arms="cheer", legs="stand")
    question(fig, cx - 172 * s, cy - 112 * s, 52 * s, CREAM, 15 * s)
    sparkle(fig, cx - 194 * s, cy - 184 * s, 26 * s, CREAM)
    sparkle(fig, cx + 214 * s, base_y - 224 * s, 30 * s, CREAM)
    sparkle(fig, cx + 246 * s, base_y - 182 * s, 16 * s, CREAM)
    paste(art, fig.outlined(12 * s))
    return art


def t1_randomise(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    cx, cy, R = 508 * s, 290 * s, 218 * s

    cv = Canvas(size)
    cv.disc(cx, cy, R, CRIMSON)
    paste(art, cv.outlined(14 * s))

    # the wheel: alternating cream and indigo segments, cream hub, pointer
    wheel = Canvas(size)
    wheel.disc(cx, cy, R - 24 * s, CREAM)
    seg = 360 / 10
    for i in range(10):
        if i % 2:
            continue
        a0, a1 = -90 + i * seg, -90 + (i + 1) * seg
        wheel.poly([(cx, cy)] + [
            (cx + (R - 24 * s) * math.cos(math.radians(a0 + (a1 - a0) * k / 20)),
             cy + (R - 24 * s) * math.sin(math.radians(a0 + (a1 - a0) * k / 20)))
            for k in range(21)], INDIGO)
    wheel.disc(cx, cy, 46 * s, CREAM)
    wheel.disc(cx, cy, 30 * s, CRIMSON)
    wheel.poly([(cx, cy - R + 30 * s), (cx - 36 * s, cy - R - 58 * s),
                (cx + 36 * s, cy - R - 58 * s)], INDIGO)
    # speed arcs, outside the disc
    for rr, a0, a1 in ((R + 40 * s, 196, 250), (R + 62 * s, 260, 300),
                       (R + 34 * s, 316, 356)):
        wheel.arc(cx, cy, rr, 13 * s, CREAM, a0, a1)
    paste(art, wheel.outlined(12 * s))

    # the figure, leaning in, both arms up - clear of the disc so nothing
    # reads as having been sliced off by it
    fig = Canvas(size)
    figure(fig, 150 * s, 470 * s, 250 * s, face="shock", arms="reach",
           legs="stride")
    paste(art, fig.outlined(12 * s))
    return art


def t1_ai_chat(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    cx, cy, R = 450 * s, 296 * s, 240 * s

    cv = Canvas(size)
    cv.disc(cx, cy, R, CRIMSON)
    paste(art, cv.outlined(14 * s))

    scene = Canvas(size)
    # the reply: cream bubble, sparkles; the ask: indigo bubble, dots
    speech(scene, [cx - 34 * s, cy - 158 * s, cx + 214 * s, cy - 32 * s],
           28 * s, "right", CREAM)
    sparkle(scene, cx + 76 * s, cy - 96 * s, 40 * s, CRIMSON)
    sparkle(scene, cx + 152 * s, cy - 122 * s, 19 * s, CRIMSON)
    speech(scene, [cx - 222 * s, cy - 112 * s, cx + 30 * s, cy + 12 * s],
           28 * s, "left", INDIGO)
    dots(scene, cx - 96 * s, cy - 50 * s, 13 * s, CREAM)

    # the asker, below the bubbles, waving up at the reply
    figure(scene, cx + 6 * s, cy + 214 * s, 232 * s, face="dots", arms="wave",
           legs="stand")
    paste(art, scene.outlined(12 * s))
    return art


# ==========================================================================
# take 2 - the rounded tile, framed, with a three-step notch
# ==========================================================================
def figure(cv, fx, fy, size, face="dots", hat=None, arms="up", legs="stand",
           core=CRIMSON, pad=CREAM, ink=INDIGO):
    """The reference character, built so it holds up at 60px tall.

    `size` is the height of the whole character. Everything is derived from it:
    the head is a solid dome with ears that sit wide of the skull, the face is a
    single cream pad, and the limbs are stubs with rounded caps, because that is
    what survives being shrunk onto a card.

    Limbs are drawn BEFORE the body so their round ends tuck under it and the
    union reads as one shape - the same trick the reference art uses.

    arms: up | shrug | cheer | out | reach | wave
    legs: stand | stride | together
    """
    hr = size * 0.205            # head radius
    hy = fy - size * 0.72        # head centre: top third
    by = fy - size * 0.36        # torso centre: middle
    bw = size * 0.40             # torso width
    bh = size * 0.42             # torso height
    lw = size * 0.135            # limb width

    # --- legs, first, so the torso covers where they join ----------------
    hips = by + bh * 0.34
    foot = fy
    if legs == "stride":
        ends = ((-0.62, 1.00), (0.62, 0.86))
    elif legs == "together":
        ends = ((-0.16, 0.96), (0.16, 1.02))
    else:
        ends = ((-0.50, 0.98), (0.50, 0.98))
    for hx, (ex_, ey_) in zip((-0.30, 0.30), ends):
        sx = fx + bw * hx
        ex = fx + bw * ex_
        ey = hips + (foot - hips) * ey_
        cv.stroke([(sx, hips), (ex, ey - lw * 0.40)], lw, core)
        cv.ell(ex, ey, lw * 0.66, lw * 0.48, core)

    # --- arms: from the torso's own edge, so they JOIN rather than float --
    # Length is what stops a cheering figure looking like a letter Y: the hand
    # lands about half a body away, not a whole one.
    sh = by - bh * 0.20
    edge = bw * 0.42
    reach = size * 0.33
    poses = {
        "up": ((-edge, -0.22, -reach, -0.62), (edge, -0.22, reach, -0.62)),
        "cheer": ((-edge, -0.24, -reach, -0.74), (edge, -0.24, reach, -0.74)),
        "shrug": ((-edge, -0.16, -reach, 0.02), (edge, -0.16, reach, 0.02)),
        "out": ((-edge, -0.20, -reach, -0.30), (edge, -0.20, reach, -0.30)),
        "reach": ((-edge, -0.24, -reach, -0.62), (edge, -0.20, reach * 0.90, -0.04)),
        "wave": ((-edge, -0.18, -reach * 0.94, 0.02), (edge, -0.28, reach, -0.66)),
    }[arms]
    for (sx_, sy_, ex_, ey_) in poses:
        cv.stroke([(fx + sx_, sh + sy_ * size), (fx + ex_, sh + ey_ * size)],
                  lw, core)
        cv.disc(fx + ex_, sh + ey_ * size, lw * 0.60, core)

    # --- torso and head ---------------------------------------------------
    cv.rect([fx - bw / 2, by - bh / 2, fx + bw / 2, by + bh / 2], core,
            radius=bw * 0.34)
    head(cv, fx, hy, hr, core=core, pad=pad, ink=ink)
    if hat:
        cv.poly([(fx - hr * 0.92, hy - hr * 0.66), (fx + hr * 0.92, hy - hr * 0.66),
                 (fx + hr * 0.66, hy - hr * 1.52), (fx - hr * 0.66, hy - hr * 1.52)],
                hat)
        cv.disc(fx, hy - hr * 1.52, hr * 0.64, hat)

    if face == "dots":
        face_dots(cv, fx, hy, hr, ink)
    elif face == "grin":
        face_grin(cv, fx, hy, hr, ink)
    elif face == "shock":
        face_shock(cv, fx, hy, hr, ink)
    else:
        _face_shut(cv, fx, hy, hr, ink)
    return cv


def _face_shut(cv, cx, cy, r, ink=INDIGO):
    """Eyes shut, small smile - the calm reader."""
    for sgn in (-1, 1):
        cv.stroke([(cx + sgn * r * 0.30 - r * 0.13, cy - r * 0.04),
                   (cx + sgn * r * 0.30, cy - r * 0.18),
                   (cx + sgn * r * 0.30 + r * 0.13, cy - r * 0.04)], r * 0.10, ink)
    cv.arc(cx, cy + r * 0.22, r * 0.24, r * 0.11, ink, 20, 160)
    return cv


def tile(size, cx, cy, w, h, radius, step_index, accent=CRIMSON):
    """A cream tile with an indigo frame and three step pips, the current one
    filled - the wizard's own progress, drawn into every cover."""
    cv = Canvas(size)
    cv.rect([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], CREAM,
            radius=radius)
    layer = cv.outlined(w * 0.030)
    d = ImageDraw.Draw(layer)
    # the notch marker row, sitting on the frame
    pip_r = w * 0.028
    gap = w * 0.108
    for i in range(3):
        px = cx + (i - 1) * gap
        py = cy - h / 2
        if i == step_index:
            d.ellipse([px - pip_r, py - pip_r, px + pip_r, py + pip_r],
                      fill=accent + (255,), outline=INDIGO + (255,),
                      width=int(max(1, w * 0.010)))
        else:
            d.ellipse([px - pip_r * 0.72, py - pip_r * 0.72,
                       px + pip_r * 0.72, py + pip_r * 0.72],
                      fill=SURFACE_PANEL + (255,), outline=INDIGO + (255,),
                      width=int(max(1, w * 0.008)))
    return layer


def t2_guided(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    cx, cy, w, h = 450 * s, 306 * s, 660 * s, 448 * s
    paste(art, tile(size, cx, cy, w, h, 58 * s, 0))

    fig = Canvas(size)
    # a route of three stops joined by a cream road, the first and last marked -
    # a wider, shorter road than the first attempt, which read as a machine part
    road_y = cy + 118 * s
    fig.stroke([(cx - 208 * s, road_y), (cx + 208 * s, road_y)], 34 * s, CREAM)
    for i, dx in enumerate((-208, 0, 208)):
        fig.disc(cx + dx * s, road_y, 46 * s, CREAM)
        fig.ring(cx + dx * s, road_y, 46 * s, 11 * s, INDIGO)
    fig.disc(cx - 208 * s, road_y, 23 * s, INDIGO)
    fig.disc(cx + 208 * s, road_y, 23 * s, CRIMSON)

    # the figure standing on the first stop, arms cheering - inside the tile
    figure(fig, cx - 196 * s, road_y - 24 * s, 224 * s, face="grin",
           arms="cheer", legs="stand")
    question(fig, cx + 118 * s, cy - 130 * s, 54 * s, CRIMSON, 15 * s)
    sparkle(fig, cx + 214 * s, cy - 168 * s, 30 * s, CRIMSON)
    sparkle(fig, cx + 254 * s, cy - 126 * s, 16 * s, CRIMSON)
    paste(art, fig.outlined(12 * s))
    return art


def t2_randomise(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    cx, cy, w, h = 450 * s, 306 * s, 660 * s, 448 * s
    paste(art, tile(size, cx, cy, w, h, 58 * s, 1))

    fig = Canvas(size)
    wx, wy, R = cx + 74 * s, cy + 8 * s, 158 * s
    fig.disc(wx, wy, R, INDIGO)
    fig.disc(wx, wy, R - 20 * s, CREAM)
    seg = 360 / 8
    for i in range(8):
        if i % 2:
            continue
        a0, a1 = -90 + i * seg, -90 + (i + 1) * seg
        fig.poly([(wx, wy)] + [
            (wx + (R - 20 * s) * math.cos(math.radians(a0 + (a1 - a0) * k / 18)),
             wy + (R - 20 * s) * math.sin(math.radians(a0 + (a1 - a0) * k / 18)))
            for k in range(19)], CRIMSON)
    fig.disc(wx, wy, 36 * s, CREAM)
    fig.disc(wx, wy, 23 * s, INDIGO)
    fig.poly([(wx, wy - R + 22 * s), (wx - 30 * s, wy - R - 48 * s),
              (wx + 30 * s, wy - R - 48 * s)], INDIGO)
    for rr, a0, a1 in ((R + 30 * s, 168, 226), (R + 46 * s, 236, 282)):
        fig.arc(wx, wy, rr, 12 * s, CRIMSON, a0, a1)

    figure(fig, cx - 216 * s, cy + 158 * s, 250 * s, face="shock",
           arms="reach", legs="stride")
    paste(art, fig.outlined(12 * s))
    return art


def t2_ai_chat(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    cx, cy, w, h = 450 * s, 306 * s, 660 * s, 448 * s
    paste(art, tile(size, cx, cy, w, h, 58 * s, 2))

    fig = Canvas(size)
    # the ask, left, indigo with dots; the reply, right, crimson with sparkles
    speech(fig, [cx - 244 * s, cy - 150 * s, cx + 6 * s, cy - 20 * s],
           32 * s, "left", INDIGO)
    dots(fig, cx - 120 * s, cy - 86 * s, 14 * s, CREAM)
    speech(fig, [cx - 24 * s, cy - 78 * s, cx + 232 * s, cy + 54 * s],
           32 * s, "right", CRIMSON)
    sparkle(fig, cx + 82 * s, cy - 14 * s, 38 * s, CREAM)
    sparkle(fig, cx + 152 * s, cy - 42 * s, 17 * s, CREAM)

    figure(fig, cx + 150 * s, cy + 196 * s, 236 * s, face="grin", arms="wave",
           legs="stand")
    paste(art, fig.outlined(12 * s))
    return art


# ==========================================================================
# take 3 - the diagonal cut, the figure breaking the frame
# ==========================================================================
def diagonal_field(size, above_colour, below_colour, cut=0.34):
    """One bold diagonal band across the frame. Not a CSS gradient: two flat
    fields meeting on a hard line, the way the reference art breaks a shape."""
    cv = Canvas(size)
    w, h = size
    pts_top = [(0, 0), (w, h * cut), (w, 0)]
    cv.poly(pts_top, above_colour)
    cv.poly([(0, 0), (0, h), (w, h), (w, h * (cut + 0.20))], below_colour)
    return cv.im


def t3_guided(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    # cream wedge above, indigo mass below, the cut running down to the right
    field = Canvas(size)
    field.poly([(0, 60 * s), (900 * s, 60 * s), (900 * s, 214 * s),
                (0, 392 * s)], CREAM)
    field.poly([(0, 392 * s), (900 * s, 214 * s), (900 * s, 600 * s),
                (0, 600 * s)], INDIGO)
    paste(art, field.outlined(13 * s))

    fig = Canvas(size)
    # three plates climbing across the indigo, the last one crimson
    base_y = 528 * s
    for i, (dx, hh) in enumerate(((76, 0), (318, 0), (560, 0))):
        fig.rect([dx * s, base_y - 118 * s - hh * s, (dx + 208) * s, base_y],
                 CREAM, radius=16 * s)
        fig.rect([dx * s, base_y - 118 * s - hh * s, (dx + 208) * s,
                  base_y - 118 * s - hh * s + 12 * s], CRIMSON, radius=6 * s)
    fig.disc(824 * s, base_y - 150 * s, 44 * s, CRIMSON)

    # the figure breaking UP out of the indigo field into the cream, standing on
    # the middle plate - placed where the cut runs low enough to hold it
    figure(fig, 470 * s, base_y - 126 * s, 250 * s, face="grin", arms="cheer",
           legs="stand")
    question(fig, 118 * s, 214 * s, 58 * s, INDIGO, 17 * s)
    sparkle(fig, 748 * s, 330 * s, 34 * s, CREAM)
    sparkle(fig, 802 * s, 386 * s, 17 * s, CREAM)
    paste(art, fig.outlined(12 * s))
    return art


def t3_randomise(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    field = Canvas(size)
    field.poly([(0, 0), (900 * s, 0), (900 * s, 322 * s), (0, 170 * s)], CREAM)
    field.poly([(0, 170 * s), (900 * s, 322 * s), (900 * s, 600 * s),
                (0, 600 * s)], CRIMSON)
    paste(art, field.outlined(13 * s))

    fig = Canvas(size)
    # the wheel, half in each field, so the cut crosses it
    wx, wy, R = 596 * s, 296 * s, 212 * s
    fig.disc(wx, wy, R, INDIGO)
    fig.disc(wx, wy, R - 22 * s, CREAM)
    seg = 360 / 12
    for i in range(12):
        if i % 2:
            continue
        a0, a1 = -90 + i * seg, -90 + (i + 1) * seg
        fig.poly([(wx, wy)] + [
            (wx + (R - 22 * s) * math.cos(math.radians(a0 + (a1 - a0) * k / 14)),
             wy + (R - 22 * s) * math.sin(math.radians(a0 + (a1 - a0) * k / 14)))
            for k in range(15)], CRIMSON)
    fig.disc(wx, wy, 44 * s, CREAM)
    fig.disc(wx, wy, 28 * s, INDIGO)
    fig.poly([(wx, wy - R - 4 * s), (wx - 34 * s, wy - R + 56 * s),
              (wx + 34 * s, wy - R + 56 * s)], INDIGO)
    # speed arcs, in the cream field
    for rr, a0, a1 in ((R + 34 * s, 172, 222), (R + 54 * s, 232, 276)):
        fig.arc(wx, wy, rr, 13 * s, CRIMSON, a0, a1)

    # the figure, stranded on the left, knocked back by the result
    figure(fig, 214 * s, 470 * s, 268 * s, face="shock", arms="out",
           legs="stride")
    for cx_, cy_, r_ in ((96 * s, 300 * s, 30 * s), (146 * s, 246 * s, 18 * s)):
        burst(fig, cx_, cy_, r_, INDIGO, 6)
    paste(art, fig.outlined(12 * s))
    return art


def t3_ai_chat(size):
    s = size[0] / 900.0
    art = Image.new("RGBA", size, (0, 0, 0, 0))
    field = Canvas(size)
    field.poly([(0, 0), (900 * s, 0), (900 * s, 196 * s), (0, 348 * s)], INDIGO)
    field.poly([(0, 348 * s), (900 * s, 196 * s), (900 * s, 600 * s),
                (0, 600 * s)], CREAM)
    paste(art, field.outlined(13 * s))

    fig = Canvas(size)
    # the reply, in the indigo, and the ask, in the cream
    speech(fig, [512 * s, 56 * s, 836 * s, 190 * s], 32 * s, "right", CREAM)
    sparkle(fig, 674 * s, 122 * s, 42 * s, CRIMSON)
    sparkle(fig, 756 * s, 88 * s, 19 * s, CRIMSON)
    speech(fig, [64 * s, 336 * s, 408 * s, 476 * s], 32 * s, "left", CRIMSON)
    dots(fig, 236 * s, 406 * s, 15 * s, CREAM)

    # one asker on each side of the cut; the upper one is kept clear of the top
    # edge, where it was losing the top of its head off the frame
    figure(fig, 700 * s, 512 * s, 244 * s, face="grin", arms="wave",
           legs="stand")
    figure(fig, 172 * s, 240 * s, 200 * s, face="dots", arms="shrug",
           legs="together")
    paste(art, fig.outlined(12 * s))
    return art


# ==========================================================================
# render
# ==========================================================================
def flattened(art_layer, base):
    """Downsample the 2x art onto the 1x ground.

    The base comes back from `ground()` at 2x, so it has to be resized too -
    resizing only the art leaves the file at 1800x1200 with the drawing sitting
    in a quarter of the frame."""
    out = base.convert("RGB").resize((W, H), Image.LANCZOS).convert("RGBA")
    out.alpha_composite(art_layer.resize((W, H), Image.LANCZOS))
    return out


def make(cid, fn, out_dir):
    tint = {"1": CRIMSON, "2": INDIGO, "3": CRIMSON}[cid[1]]
    base = ground(tint)
    art = fn((SW, SH))
    out = flattened(art, base)
    jpg = out_dir / f"{cid}.jpg"
    out.convert("RGB").save(jpg, quality=94, subsampling=0, optimize=True,
                            progressive=True)
    return jpg


def contact_sheet(items, check_dir, name):
    f = ImageFont.truetype(FONT_SEMI, 15)
    cw, ch = 285, 300
    sheet = Image.new("RGB", (cw * len(items) + 40, ch + 44), (0x10, 0x10, 0x14))
    d = ImageDraw.Draw(sheet)
    for i, (cid, jpg, label) in enumerate(items):
        cx = 20 + i * cw
        d.rounded_rectangle([cx, 20, cx + 265, 290], radius=16,
                            fill=SURFACE_PANEL, outline=(0x34, 0x34, 0x37))
        im = Image.open(jpg).convert("RGB").resize((265, 177), Image.LANCZOS)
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


TAKES = ("1", "2", "3")
SUBJECTS = [("1", "Answer Questions"), ("2", "Randomise"), ("3", "Chat with AI")]
SCENES = {
    "1": [t1_guided, t1_randomise, t1_ai_chat],
    "2": [t2_guided, t2_randomise, t2_ai_chat],
    "3": [t3_guided, t3_randomise, t3_ai_chat],
}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--check", type=Path, default=DEFAULT_CHECK)
    ap.add_argument("--only", type=str, default=None)
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    args.check.mkdir(parents=True, exist_ok=True)

    panels = []
    for take in TAKES:
        for (sub, label), fn in zip(SUBJECTS, SCENES[take]):
            panels.append((f"{take}{sub}", fn, label))
    if args.only:
        want = set(args.only.split(","))
        panels = [p for p in panels if p[0] in want]

    made = []
    for cid, fn, label in panels:
        jpg = make(cid, fn, args.out)
        made.append((cid, jpg, label))
        print(f"{cid}: {jpg.name} {jpg.stat().st_size // 1024} KB")

    for take in TAKES:
        group = [m for m in made if m[0][0] == take]
        if len(group) == 3:
            contact_sheet(group, args.check, f"wizard-cover-take{take}-cardsize.png")
    print(f"wrote {args.out}")


if __name__ == "__main__":
    main()
