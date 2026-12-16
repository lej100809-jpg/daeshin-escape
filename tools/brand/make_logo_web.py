"""학교 교표(컬러 원형 PNG)에서 웹용 그림을 만듭니다.
사용법: python tools/brand/make_logo_web.py source/대신고_로고.png app/img
 - logo-seal.png      원형 교표 (원 바깥은 투명)       → 첫 화면·수료증·관리자
 - emblem-ivory.png   방패(大高)만 종이색 단색         → 상단 막대 작은 표시
 - emblem-brass.png   방패만 황동색 단색
 - icon-*.png         홈 화면 아이콘 (흰 바탕 + 교표)"""
import sys
from PIL import Image, ImageDraw, ImageFilter
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGBA")
W, H = im.size
px = im.load()
# 회색 테두리 바깥 끝을 찾아 원으로 오려 냄
gray = [(x, y) for y in range(H) for x in range(W) if abs(px[x, y][0] - 128) < 30 and abs(px[x, y][0] - px[x, y][2]) < 12]
x0 = min(p[0] for p in gray); x1 = max(p[0] for p in gray); y0 = min(p[1] for p in gray); y1 = max(p[1] for p in gray)
S = 4
mask = Image.new("L", (W * S, H * S), 0)
ImageDraw.Draw(mask).ellipse((x0 * S, y0 * S, (x1 + 1) * S, (y1 + 1) * S), fill=255)
mask = mask.resize((W, H), Image.LANCZOS)
seal = im.copy(); seal.putalpha(mask)
seal = seal.crop((x0, y0, x1 + 1, y1 + 1))
seal.save(f"{out}/logo-seal.png")
# 짙은 초록(#004B3D) 부분 = 방패
g = Image.new("L", (W, H), 0); gp = g.load()
for y in range(H):
    for x in range(W):
        r, gg, b, a = px[x, y]
        d = abs(r - 0) + abs(gg - 75) + abs(b - 61)
        gp[x, y] = max(0, min(255, int(255 - (d - 40) * 2.2))) if d < 156 else 0
bb = g.getbbox(); g = g.crop(bb)
side = max(g.size); pad = int(side * .04); sq = Image.new("L", (side + 2 * pad,) * 2, 0)
sq.paste(g, ((sq.size[0] - g.size[0]) // 2, (sq.size[1] - g.size[1]) // 2))
def tint(rgb, size, name):
    m = sq.resize((size, size), Image.LANCZOS)
    Image.merge("RGBA", (*[Image.new("L", m.size, c) for c in rgb], m)).save(f"{out}/{name}")
tint((243, 238, 223), 160, "emblem-ivory.png")
tint((212, 169, 60), 160, "emblem-brass.png")
for size, name in [(192, "icon-192.png"), (512, "icon-512.png"), (180, "apple-touch-icon.png")]:
    bg = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    s = seal.resize((int(size * .9),) * 2, Image.LANCZOS)
    o = (size - s.size[0]) // 2; bg.alpha_composite(s, (o, o)); bg.convert("RGB").save(f"{out}/{name}")
print("ok", (x0, y0, x1, y1), bb)
