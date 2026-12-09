# 원본 브로슈어 그림 위에 render.js 가 만든 구역 PNG 와 작은 글자 수정을 덮어 새 PDF 를 만든다.
# 실행: python tools/brochure/compose.py   (먼저 node tools/brochure/render.js)
# 원본 PDF 는 저장소 밖(E:\projects\_backup\brochure\)에 둔다. 2~3쪽에 멤버 전화번호가 있어 공개 저장소에 넣지 않는다.
import io
import json
import sys
from pathlib import Path

import numpy as np
import pymupdf
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE / "out"
BACKUP = Path(r"E:\projects\_backup\brochure")
SRC = BACKUP / "원본_2026-11-09_피처발표판.pdf"
OUT = BACKUP / "BNI_최강챕터_브로슈어_피처발표판_2026-12.pdf"
PX = 4  # 원본 그림 2382px = 595.5pt → 1pt = 4px

MEMBER_COUNT = "30"  # 선주희 노무사 합류 후 멤버 수(원본 그림에는 29 로 적혀 있음)
WANTED_REPLACE = "회계사"  # 4쪽 "이런 분을 찾습니다" 08 노무사 → 채워졌으므로 바꿔 넣는 분야

FONT_DIRS = [Path(r"C:\Windows\Fonts"), Path.home() / "AppData/Local/Microsoft/Windows/Fonts"]


def font(size, weight=500):
    for d in FONT_DIRS:
        f = d / "PretendardVariable.ttf"
        if f.exists():
            ft = ImageFont.truetype(str(f), size)
            try:
                ft.set_variation_by_axes([weight])
            except Exception:
                pass
            return ft
    return ImageFont.truetype(str(FONT_DIRS[0] / ("malgunbd.ttf" if weight >= 600 else "malgun.ttf")), size)


def text_bbox(img, box, bright=True, thresh=140):
    """box 안에서 글자 픽셀(밝거나 어두운)의 경계를 찾는다. (x0, y0, x1, y1) 절대 좌표."""
    a = np.asarray(img.crop(box).convert("L"))
    m = a > thresh if bright else a < thresh
    ys, xs = np.where(m)
    if not len(xs):
        sys.exit(f"글자를 찾지 못했습니다: {box}")
    return (box[0] + xs.min(), box[1] + ys.min(), box[0] + xs.max() + 1, box[1] + ys.max() + 1)


def replace_text(img, search_box, text, fill, bg, weight=500, align="left", bright=True, size_ratio=0.80, thresh=140, fit_width=None):
    """search_box 안의 글자를 bg 색(None 이면 그 자리 바탕색)으로 지우고 같은 높이·세로 위치에 text 를 그린다."""
    x0, y0, x1, y1 = text_bbox(img, search_box, bright, thresh)
    if bg is None:  # 글자가 아닌 픽셀의 중간값 = 그 자리의 바탕색
        reg = np.asarray(img.crop(search_box).convert("RGB")).reshape(-1, 3)
        lum = reg.mean(axis=1)
        keep = reg[lum < thresh] if bright else reg[lum > thresh]
        bg = tuple(int(v) for v in np.median(keep, axis=0))
    d = ImageDraw.Draw(img)
    d.rectangle(search_box, fill=bg)
    size = max(10, round((y1 - y0) / size_ratio))
    ft = font(size, weight)
    while fit_width and ft.getlength(text) > fit_width and size > 8:  # 원래 글자 폭 안에 들어가도록 줄임
        size -= 1
        ft = font(size, weight)
    cy = (y0 + y1) / 2
    if align == "center":
        d.text(((search_box[0] + search_box[2]) / 2, cy), text, font=ft, fill=fill, anchor="mm")
    else:
        d.text((x0, cy), text, font=ft, fill=fill, anchor="lm")
    return (x0, y0, x1, y1)


def jpeg_bytes(img, quality=92):
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=quality, optimize=True)
    return buf.getvalue()


def page_image(doc, page):
    xref = max(page.get_images(full=True), key=lambda i: i[2] * i[3])[0]  # 가장 큰 그림 = 쪽 전체
    return Image.open(io.BytesIO(doc.extract_image(xref)["image"])).convert("RGB")


def build_page4(src):
    page = src[3]
    base = page_image(src, page)
    cream = (241, 236, 226)
    # "어떤 순간이든 29명의 전문가가 한 팀으로 움직입니다" → 30명 (상자 안쪽 x 1744~2257, 금색 제목은 제외하려고 밝기 기준 200)
    replace_text(base, (1760, 612, 2242, 660), f"{MEMBER_COUNT}명의 전문가가 한 팀으로 움직입니다", cream, None, weight=450, align="center", thresh=200)
    # "이런 분을 찾습니다" 08 노무사 → 채워졌으므로 다른 분야로
    replace_text(base, (1812, 2336, 2010, 2382), WANTED_REPLACE, cream, None, weight=600)
    block = Image.open(OUT_DIR / "feature-block.png").convert("RGB")
    if block.width != base.width:
        sys.exit(f"폭이 다릅니다: 원본 {base.width}, 구역 {block.width}")
    base.paste(block, (0, 700))
    return base


def patch_page1(src, out):
    """1쪽 오른쪽 위 'ISSUE 2026 · 10' 과 밑줄을 지운다(2026-12-04 사용자 요청). 테두리 선은 남긴다."""
    page = out[0]
    base = page_image(src, src[0])
    box = (1870, 125, 2250, 295)  # 글자·밑줄 범위, 이중 테두리(x 2295~, y ~85) 안쪽
    navy = tuple(int(v) for v in np.asarray(base)[400, 1900])
    patch = Image.new("RGB", (box[2] - box[0], box[3] - box[1]), navy)
    rect = pymupdf.Rect(box[0] / PX, box[1] / PX, box[2] / PX, box[3] / PX)
    page.add_redact_annot(rect)  # 보이지 않는 글자층(ISSUE 2026 · 10)도 제거
    page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE)
    page.insert_image(rect, stream=jpeg_bytes(patch, 95))


def patch_page2_count(src, out):
    """2쪽 상단 '어느 순간이든 29명의 전문가가' → 30명의. 원본 쪽은 그대로 두고 숫자 두 자리만 덮는다."""
    page = out[1]
    base = page_image(src, src[1])
    navy = tuple(int(v) for v in np.asarray(base)[520, 500])
    cream = (241, 236, 226)
    box = (663, 512, 701, 552)  # "29" 두 글자(x 667~699), 바로 옆 "명" 은 703 부터
    patch = base.crop(box)
    replace_text(patch, (0, 0, patch.width, patch.height), MEMBER_COUNT, cream, navy, weight=450, size_ratio=0.72, fit_width=33)
    page.insert_image(pymupdf.Rect(box[0] / PX, box[1] / PX, box[2] / PX, box[3] / PX), stream=jpeg_bytes(patch, 95))


def overlay_teams(out):
    """teams.json 의 팀 구역을 해당 쪽 위에 얹는다(원본 사진·보이지 않는 글자층은 아래에 남음). 검색용 글자도 넣는다."""
    teams = json.loads((HERE / "teams.json").read_text("utf-8"))["teams"]
    for team in teams:
        page = out[team["page"] - 1]
        png = OUT_DIR / f"{team['id']}.png"
        if not png.exists():
            sys.exit(f"구역 PNG 가 없습니다. 먼저 node tools/brochure/render.js 를 실행하세요: {png}")
        block = Image.open(png).convert("RGB")
        top = team["top_pt"]
        rect = pymupdf.Rect(0, top, page.rect.width, top + block.height / PX)
        page.insert_image(rect, stream=jpeg_bytes(block))
        words = " ".join(f"{m['name']} {m['company']} {m['field']} {' '.join(m.get('badges', []))}" for m in team["members"])
        page.insert_text(pymupdf.Point(76, top + 20), f"{team['eyebrow']} {team['title']} {words}", fontsize=4, fontname="korea", render_mode=3)


def main():
    if not SRC.exists():
        sys.exit(f"원본 PDF 가 없습니다: {SRC}")
    if not (OUT_DIR / "feature-block.png").exists():
        sys.exit(f"구역 PNG 가 없습니다. 먼저 node tools/brochure/render.js 를 실행하세요: {OUT_DIR / 'feature-block.png'}")
    src = pymupdf.open(SRC)
    out = pymupdf.open()
    out.insert_pdf(src, from_page=0, to_page=2)
    patch_page1(src, out)
    patch_page2_count(src, out)
    overlay_teams(out)
    page4 = build_page4(src)
    new_page = out.new_page(width=src[3].rect.width, height=src[3].rect.height)
    new_page.insert_image(new_page.rect, stream=jpeg_bytes(page4))
    out.set_metadata({**src.metadata, "title": "BNI 최강챕터 브로슈어 – 피처 발표 시즌판 (2026-12 일정)"})
    out.save(OUT, garbage=3, deflate=True)
    OUT_DIR.mkdir(exist_ok=True)
    for i in range(4):
        out[i].get_pixmap(dpi=72).save(OUT_DIR / f"page{i + 1}-preview.png")
    print("저장:", OUT, "| 쪽수", len(out), "| 미리보기", OUT_DIR / "page*-preview.png")


if __name__ == "__main__":
    main()
