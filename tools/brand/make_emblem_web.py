"""학교 엠블럼(흰 반투명 PNG)에서 웹용 단색 엠블럼·아이콘을 만듭니다.
사용법: python make_emblem_web.py tools/posters/emblem_white.png app/img"""
import sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
a = Image.open(src).split()[3]
# 알파 25 = 원판 배경, 56 = 글자·방패. 원판은 지우고 글자·방패만 남김.
mark = a.point(lambda v: 0 if v < 26 else min(255, int((v - 26) / 30 * 255)))
def tint(rgb, size, name):
    im = Image.merge("RGBA", (*[Image.new("L", a.size, c) for c in rgb], mark)).resize((size, size), Image.LANCZOS)
    im.save(f"{out}/{name}")
tint((243, 238, 223), 360, "emblem-ivory.png")
tint((212, 169, 60), 360, "emblem-brass.png")
for size, name in [(192, "icon-192.png"), (512, "icon-512.png"), (180, "apple-touch-icon.png")]:
    bg = Image.new("RGBA", (size, size), (16, 35, 73, 255))
    m = Image.merge("RGBA", (*[Image.new("L", a.size, c) for c in (212, 169, 60)], mark)).resize((int(size * .86),) * 2, Image.LANCZOS)
    o = (size - m.size[0]) // 2; bg.alpha_composite(m, (o, o)); bg.convert("RGB").save(f"{out}/{name}")
print("ok")
