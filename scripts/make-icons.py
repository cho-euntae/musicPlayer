"""앱 아이콘 · 스플래시 그림을 만든다. 외부 패키지 없이 파이썬만 쓴다.

    python3 scripts/make-icons.py

그림: 어두운 바탕 위에 소리 막대 다섯 개(연두 → 초록).
막대 모양이나 색을 바꾸려면 아래 상수를 고치고 다시 돌린다.
"""

import struct
import sys
import zlib
from pathlib import Path

SIZE = 1024
OUT = Path(__file__).resolve().parent.parent / "assets" / "images"

BG_TOP = (18, 24, 20)
BG_BOTTOM = (5, 7, 6)
BAR_TOP = (215, 255, 226)  # #d7ffe2
BAR_BOTTOM = (29, 185, 84)  # #1DB954
WHITE = (255, 255, 255)

# 막대 높이(가장 큰 막대 = 1). 가운데 선을 기준으로 위아래 대칭으로 그린다.
BAR_HEIGHTS = (0.34, 0.66, 1.0, 0.52, 0.78)
GAP_RATIO = 0.6  # 막대 사이 간격 / 막대 너비


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def new_canvas(fill=None):
    """RGBA 바이트 배열. fill 이 없으면 투명."""
    if fill is None:
        return bytearray(SIZE * SIZE * 4)
    buf = bytearray()
    for y in range(SIZE):
        r, g, b = fill(y / (SIZE - 1))
        buf += bytes((r, g, b, 255)) * SIZE
    return buf


def draw_bars(buf, width_frac, height_frac, color_at):
    """가운데에 막대를 그린다. width_frac · height_frac 는 캔버스 대비 전체 크기."""
    n = len(BAR_HEIGHTS)
    total_w = SIZE * width_frac
    bar_w = total_w / (n + (n - 1) * GAP_RATIO)
    radius = bar_w / 2
    max_h = SIZE * height_frac
    left = (SIZE - total_w) / 2
    mid_y = SIZE / 2
    top_all = mid_y - max_h / 2

    for i, ratio in enumerate(BAR_HEIGHTS):
        cx = left + radius + i * bar_w * (1 + GAP_RATIO)
        half_h = max(max_h * ratio / 2, radius)
        # 캡슐: 위아래 끝이 반원이다. 가운데 선분까지의 거리로 덮인 정도를 구한다.
        seg_top = mid_y - half_h + radius
        seg_bottom = mid_y + half_h - radius
        x0, x1 = int(cx - radius - 1), int(cx + radius + 2)
        y0, y1 = int(mid_y - half_h - 1), int(mid_y + half_h + 2)
        for y in range(max(y0, 0), min(y1, SIZE)):
            py = y + 0.5
            ny = min(max(py, seg_top), seg_bottom)
            r, g, b = color_at((py - top_all) / max_h)
            for x in range(max(x0, 0), min(x1, SIZE)):
                px = x + 0.5
                dist = ((px - cx) ** 2 + (py - ny) ** 2) ** 0.5 - radius
                cover = min(max(0.5 - dist, 0.0), 1.0)
                if cover <= 0:
                    continue
                o = (y * SIZE + x) * 4
                inv = 1 - cover
                dst_a = buf[o + 3] / 255
                out_a = cover + dst_a * inv
                for c, v in enumerate((r, g, b)):
                    buf[o + c] = round((v * cover + buf[o + c] * dst_a * inv) / out_a)
                buf[o + 3] = round(out_a * 255)


def write_png(path, buf):
    def chunk(tag, data):
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body))

    raw = bytearray()
    row = SIZE * 4
    for y in range(SIZE):
        raw.append(0)
        raw += buf[y * row:(y + 1) * row]
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    path.write_bytes(png)
    print(f"wrote {path.relative_to(OUT.parent.parent)}")


def main():
    if not OUT.is_dir():
        sys.exit(f"assets 폴더가 없습니다: {OUT}")

    background = lambda t: lerp(BG_TOP, BG_BOTTOM, t)
    gradient = lambda t: lerp(BAR_TOP, BAR_BOTTOM, min(max(t, 0.0), 1.0))
    white = lambda t: WHITE

    # iOS · 일반 아이콘: 바탕 + 막대
    icon = new_canvas(background)
    draw_bars(icon, 0.50, 0.50, gradient)
    write_png(OUT / "icon.png", icon)

    # 안드로이드 적응형 아이콘: 런처가 가장자리를 자르므로 막대를 가운데 안전 영역에 둔다
    write_png(OUT / "android-icon-background.png", new_canvas(background))
    foreground = new_canvas()
    draw_bars(foreground, 0.36, 0.36, gradient)
    write_png(OUT / "android-icon-foreground.png", foreground)
    mono = new_canvas()
    draw_bars(mono, 0.36, 0.36, white)
    write_png(OUT / "android-icon-monochrome.png", mono)

    # 스플래시: 투명 바탕에 막대만. 바탕색은 app.json 에서 준다
    splash = new_canvas()
    draw_bars(splash, 0.62, 0.62, gradient)
    write_png(OUT / "splash-icon.png", splash)


if __name__ == "__main__":
    main()
