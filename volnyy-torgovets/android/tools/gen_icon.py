#!/usr/bin/env python3
"""Generate a 192x192 medieval wagon + scales launcher PNG (no PIL required)."""
import math
import os
import struct
import zlib

W = H = 192
OUT = os.path.join(
    os.path.dirname(__file__),
    "..",
    "app",
    "src",
    "main",
    "res",
    "mipmap-xxxhdpi",
    "ic_launcher.png",
)


def write_png(path, pixels):
    raw = b"".join(b"\x00" + pixels[y * W * 4 : (y + 1) * W * 4] for y in range(H))

    def chunk(tag, data):
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", W, H, 8, 6, 0, 0, 0)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR", ihdr))
        f.write(chunk(b"IDAT", zlib.compress(raw, 9)))
        f.write(chunk(b"IEND", b""))


def blend(px, idx, r, g, b, a):
    if a <= 0:
        return
    src_a = a / 255.0
    dr, dg, db, da = px[idx], px[idx + 1], px[idx + 2], px[idx + 3]
    dst_a = da / 255.0
    out_a = src_a + dst_a * (1 - src_a)
    if out_a <= 0:
        return
    px[idx] = int((r * src_a + dr * dst_a * (1 - src_a)) / out_a)
    px[idx + 1] = int((g * src_a + dg * dst_a * (1 - src_a)) / out_a)
    px[idx + 2] = int((b * src_a + db * dst_a * (1 - src_a)) / out_a)
    px[idx + 3] = int(out_a * 255)


def stamp(px, x, y, r, g, b, a):
    if a <= 0:
        return
    xi, yi = int(x), int(y)
    if 0 <= xi < W and 0 <= yi < H:
        blend(px, (yi * W + xi) * 4, r, g, b, int(max(0, min(255, a))))


def disk(px, cx, cy, radius, color, feather=1.2):
    r, g, b, a = color
    x0, x1 = int(cx - radius - 2), int(cx + radius + 3)
    y0, y1 = int(cy - radius - 2), int(cy + radius + 3)
    for y in range(max(0, y0), min(H, y1)):
        for x in range(max(0, x0), min(W, x1)):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            cov = max(0.0, min(1.0, radius + feather * 0.5 - d))
            if cov > 0:
                stamp(px, x, y, r, g, b, a * cov)


def ring(px, cx, cy, outer, inner, color, feather=1.2):
    r, g, b, a = color
    x0, x1 = int(cx - outer - 2), int(cx + outer + 3)
    y0, y1 = int(cy - outer - 2), int(cy + outer + 3)
    for y in range(max(0, y0), min(H, y1)):
        for x in range(max(0, x0), min(W, x1)):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            cov_o = max(0.0, min(1.0, outer + feather * 0.5 - d))
            cov_i = max(0.0, min(1.0, d - (inner - feather * 0.5)))
            cov = min(cov_o, cov_i)
            if cov > 0:
                stamp(px, x, y, r, g, b, a * cov)


def rect(px, x0, y0, x1, y1, color, feather=1.0):
    r, g, b, a = color
    for y in range(max(0, int(y0 - 2)), min(H, int(y1 + 3))):
        for x in range(max(0, int(x0 - 2)), min(W, int(x1 + 3))):
            dx = min(x + 0.5 - x0, x1 - (x + 0.5))
            dy = min(y + 0.5 - y0, y1 - (y + 0.5))
            cov = max(0.0, min(1.0, min(dx, dy) / feather + 0.5))
            if cov > 0:
                stamp(px, x, y, r, g, b, a * cov)


def line(px, x0, y0, x1, y1, width, color):
    length = math.hypot(x1 - x0, y1 - y0)
    steps = max(1, int(length * 2) + 1)
    rad = width / 2.0
    for i in range(steps + 1):
        t = i / steps
        disk(px, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rad, color, feather=1.0)


def wheel(px, cx, cy, radius, tire, wood, hub_gold):
    ring(px, cx, cy, radius, radius - 7, tire)
    ring(px, cx, cy, radius - 7, radius - 9, wood)
    for i in range(8):
        ang = i * math.pi / 4
        line(
            px,
            cx + math.cos(ang) * 6,
            cy + math.sin(ang) * 6,
            cx + math.cos(ang) * (radius - 8),
            cy + math.sin(ang) * (radius - 8),
            3.4,
            wood,
        )
    disk(px, cx, cy, 8, hub_gold)
    disk(px, cx, cy, 4, (42, 33, 24, 255))


def main():
    px = bytearray(W * H * 4)
    ink = (26, 20, 16, 255)
    parchment = (232, 216, 188, 255)
    gold = (201, 162, 74, 255)
    moss = (61, 90, 56, 255)
    wood = (90, 58, 32, 255)
    wood_dark = (58, 36, 20, 255)
    tire = (42, 33, 24, 255)
    seal = (122, 40, 48, 255)

    disk(px, 96, 96, 94, ink)
    disk(px, 96, 96, 88, gold)
    disk(px, 96, 96, 80, moss)

    # Covered wagon body
    rect(px, 48, 92, 150, 128, wood)
    rect(px, 50, 94, 148, 112, (122, 82, 42, 255))
    # canvas cover hoops
    for cx in (70, 96, 122):
        ring(px, cx, 92, 22, 18, parchment)
    rect(px, 52, 90, 146, 96, parchment)
    # cargo crates
    rect(px, 62, 100, 86, 118, gold)
    rect(px, 90, 102, 112, 118, seal)
    rect(px, 116, 100, 140, 118, (74, 52, 28, 255))

    wheel(px, 70, 138, 26, tire, parchment, gold)
    wheel(px, 132, 138, 26, tire, parchment, gold)
    line(px, 70, 138, 132, 138, 4, wood_dark)

    # Driver perch / tongue
    rect(px, 40, 108, 52, 122, wood_dark)
    line(px, 42, 116, 22, 128, 3, wood)

    # Trade scales on the wagon roof
    line(px, 96, 42, 96, 72, 3.5, gold)
    line(px, 64, 52, 128, 52, 3.2, gold)
    disk(px, 96, 42, 4, gold)
    # left pan
    line(px, 70, 52, 70, 64, 2, parchment)
    line(px, 58, 66, 82, 66, 3, parchment)
    line(px, 60, 66, 64, 74, 2.4, parchment)
    line(px, 80, 66, 76, 74, 2.4, parchment)
    line(px, 64, 74, 76, 74, 2.4, parchment)
    # right pan
    line(px, 122, 52, 122, 64, 2, parchment)
    line(px, 110, 66, 134, 66, 3, parchment)
    line(px, 112, 66, 116, 74, 2.4, parchment)
    line(px, 132, 66, 128, 74, 2.4, parchment)
    line(px, 116, 74, 128, 74, 2.4, parchment)
    # coins in pans
    disk(px, 70, 70, 3, gold)
    disk(px, 122, 70, 3, gold)

    path = os.path.abspath(OUT)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    write_png(path, bytes(px))
    print("wrote", path, os.path.getsize(path), "bytes")


if __name__ == "__main__":
    main()
