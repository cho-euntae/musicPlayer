"""앱 아이콘 · 스플래시 그림을 만든다. 외부 패키지 없이 파이썬만 쓴다.

    python3 scripts/make-icons.py

그림: 어두운 바탕 위에 큰 소리 막대(연두 → 초록)와 그 아래 작은 「ET」 글자.
글자와 막대는 모두 끝이 둥근 선(캡슐)이다. 모양이나 색을 바꾸려면
아래 상수를 고치고 다시 돌린다. 좌표는 0~1 의 정사각형 기준이다.
"""

import struct
import sys
import zlib
from collections.abc import Callable
from pathlib import Path

SIZE = 1024
OUT = Path(__file__).resolve().parent.parent / "assets" / "images"

Color = tuple[int, int, int]
Stroke = tuple[float, float, float, float, float]  # x1, y1, x2, y2, 반지름

BG_TOP: Color = (18, 24, 20)
BG_BOTTOM: Color = (5, 7, 6)
INK_TOP: Color = (215, 255, 226)  # #d7ffe2
INK_BOTTOM: Color = (29, 185, 84)  # #1DB954
WHITE: Color = (255, 255, 255)

# 소리 막대: 그림의 주인공. 가운데 선을 기준으로 위아래 대칭이다.
WAVE_MID_Y = 0.40
WAVE_MAX_HALF = 0.21
WAVE_WIDTH = 0.46
WAVE_GAP_RATIO = 0.6  # 막대 사이 간격 / 막대 너비
WAVE_HEIGHTS = (0.34, 0.66, 1.0, 0.52, 0.78)

# 글자 「ET」: 막대 아래에 작게 둔다.
LETTER_R = 0.0195
LETTER_TOP, LETTER_BOTTOM = 0.705, 0.822
LETTER_MID = (LETTER_TOP + LETTER_BOTTOM) / 2
E_LEFT, E_RIGHT, E_MID_RIGHT = 0.4025, 0.4675, 0.457
T_LEFT, T_RIGHT = 0.5115, 0.5975
T_STEM = (T_LEFT + T_RIGHT) / 2

LETTERS: tuple[Stroke, ...] = (
    (E_LEFT, LETTER_TOP, E_LEFT, LETTER_BOTTOM, LETTER_R),
    (E_LEFT, LETTER_TOP, E_RIGHT, LETTER_TOP, LETTER_R),
    (E_LEFT, LETTER_MID, E_MID_RIGHT, LETTER_MID, LETTER_R),
    (E_LEFT, LETTER_BOTTOM, E_RIGHT, LETTER_BOTTOM, LETTER_R),
    (T_LEFT, LETTER_TOP, T_RIGHT, LETTER_TOP, LETTER_R),
    (T_STEM, LETTER_TOP, T_STEM, LETTER_BOTTOM, LETTER_R),
)


def wave_strokes() -> tuple[Stroke, ...]:
    n = len(WAVE_HEIGHTS)
    bar_w = WAVE_WIDTH / (n + (n - 1) * WAVE_GAP_RATIO)
    radius = bar_w / 2
    left = 0.5 - WAVE_WIDTH / 2 + radius
    strokes = []
    for i, ratio in enumerate(WAVE_HEIGHTS):
        x = left + i * bar_w * (1 + WAVE_GAP_RATIO)
        half = max(WAVE_MAX_HALF * ratio - radius, 0.0)
        strokes.append((x, WAVE_MID_Y - half, x, WAVE_MID_Y + half, radius))
    return tuple(strokes)


WAVE: tuple[Stroke, ...] = wave_strokes()

# 막대 색 번짐의 위 · 아래 끝
INK_Y0 = WAVE_MID_Y - WAVE_MAX_HALF
INK_Y1 = WAVE_MID_Y + WAVE_MAX_HALF


def lerp(a: Color, b: Color, t: float) -> Color:
    return (
        round(a[0] + (b[0] - a[0]) * t),
        round(a[1] + (b[1] - a[1]) * t),
        round(a[2] + (b[2] - a[2]) * t),
    )


def background(t: float) -> Color:
    return lerp(BG_TOP, BG_BOTTOM, t)


def gradient(t: float) -> Color:
    return lerp(INK_TOP, INK_BOTTOM, min(max(t, 0.0), 1.0))


def white(_t: float) -> Color:
    return WHITE


def letter_ink(_t: float) -> Color:
    return INK_TOP


def new_canvas(fill: Callable[[float], Color] | None = None) -> bytearray:
    """RGBA 바이트 배열. fill 이 없으면 투명."""
    if fill is None:
        return bytearray(SIZE * SIZE * 4)
    buf = bytearray()
    for y in range(SIZE):
        r, g, b = fill(y / (SIZE - 1))
        buf += bytes((r, g, b, 255)) * SIZE
    return buf


def draw_strokes(
    buf: bytearray,
    strokes: tuple[Stroke, ...],
    scale: float,
    color_at: Callable[[float], Color],
) -> None:
    """선들을 캔버스 가운데 기준으로 scale 배 해서 그린다."""

    def to_px(v: float) -> float:
        return (0.5 + (v - 0.5) * scale) * SIZE

    for ux1, uy1, ux2, uy2, ur in strokes:
        x1, y1, x2, y2 = to_px(ux1), to_px(uy1), to_px(ux2), to_px(uy2)
        radius = ur * scale * SIZE
        dx, dy = x2 - x1, y2 - y1
        length_sq = dx * dx + dy * dy
        px0 = max(int(min(x1, x2) - radius - 1), 0)
        px1 = min(int(max(x1, x2) + radius + 2), SIZE)
        py0 = max(int(min(y1, y2) - radius - 1), 0)
        py1 = min(int(max(y1, y2) + radius + 2), SIZE)
        for y in range(py0, py1):
            py = y + 0.5
            # 색은 막대 높이를 따라 위 → 아래로 번진다.
            unit_y = (py / SIZE - 0.5) / scale + 0.5
            r, g, b = color_at((unit_y - INK_Y0) / (INK_Y1 - INK_Y0))
            for x in range(px0, px1):
                px = x + 0.5
                # 선분까지의 거리로 덮인 정도를 구한다(가장자리를 부드럽게).
                t = 0.0
                if length_sq > 0:
                    t = min(max(((px - x1) * dx + (py - y1) * dy) / length_sq, 0.0), 1.0)
                dist = ((px - x1 - t * dx) ** 2 + (py - y1 - t * dy) ** 2) ** 0.5 - radius
                cover = min(max(0.5 - dist, 0.0), 1.0)
                if cover <= 0:
                    continue
                o = (y * SIZE + x) * 4
                inv = 1 - cover
                dst_a = buf[o + 3] / 255
                out_a = cover + dst_a * inv
                buf[o] = round((r * cover + buf[o] * dst_a * inv) / out_a)
                buf[o + 1] = round((g * cover + buf[o + 1] * dst_a * inv) / out_a)
                buf[o + 2] = round((b * cover + buf[o + 2] * dst_a * inv) / out_a)
                buf[o + 3] = round(out_a * 255)


def write_png(path: Path, buf: bytearray) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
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
    sys.stdout.write(f"wrote {path.relative_to(OUT.parent.parent)}\n")


def draw_design(buf: bytearray, scale: float, mono: bool = False) -> None:
    """막대와 글자를 그린다. mono 면 모두 흰색(테마 아이콘용)."""
    draw_strokes(buf, WAVE, scale, white if mono else gradient)
    draw_strokes(buf, LETTERS, scale, white if mono else letter_ink)


def main() -> None:
    if not OUT.is_dir():
        sys.exit(f"assets 폴더가 없습니다: {OUT}")

    # iOS · 일반 아이콘: 바탕 + 그림
    icon = new_canvas(background)
    draw_design(icon, 1.0)
    write_png(OUT / "icon.png", icon)

    # 안드로이드 적응형 아이콘: 런처가 가장자리를 자르므로 그림을 가운데 안전 영역에 둔다
    write_png(OUT / "android-icon-background.png", new_canvas(background))
    foreground = new_canvas()
    draw_design(foreground, 0.72)
    write_png(OUT / "android-icon-foreground.png", foreground)
    mono = new_canvas()
    draw_design(mono, 0.72, mono=True)
    write_png(OUT / "android-icon-monochrome.png", mono)

    # 스플래시: 투명 바탕에 그림만. 바탕색은 app.json 에서 준다
    splash = new_canvas()
    draw_design(splash, 1.25)
    write_png(OUT / "splash-icon.png", splash)


if __name__ == "__main__":
    main()
