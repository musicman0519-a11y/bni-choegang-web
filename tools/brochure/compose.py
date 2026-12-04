# 원본 브로슈어 4쪽 그림 위에 render.js 가 만든 구역 PNG 를 덮고 새 PDF 를 만든다.
# 실행: python tools/brochure/compose.py
# 원본 PDF 는 저장소 밖(E:\projects\_backup\brochure\)에 둔다. 2~3쪽에 멤버 전화번호가 있어 공개 저장소에 넣지 않는다.
import io
import sys
from pathlib import Path

import pymupdf
from PIL import Image

HERE = Path(__file__).resolve().parent
BACKUP = Path(r"E:\projects\_backup\brochure")
SRC = BACKUP / "원본_2026-11-09_피처발표판.pdf"
OUT = BACKUP / "BNI_최강챕터_브로슈어_피처발표판_2026-12.pdf"
BLOCK = HERE / "out" / "feature-block.png"
REGION_TOP = 700  # 원본 4쪽 그림(2382×3369px)에서 구역이 시작하는 y
PAGE_INDEX = 3


def main():
    if not SRC.exists():
        sys.exit(f"원본 PDF 가 없습니다: {SRC}")
    if not BLOCK.exists():
        sys.exit(f"구역 PNG 가 없습니다. 먼저 node tools/brochure/render.js 를 실행하세요: {BLOCK}")
    src = pymupdf.open(SRC)
    page = src[PAGE_INDEX]
    xref = page.get_images(full=True)[0][0]
    info = src.extract_image(xref)
    base = Image.open(io.BytesIO(info["image"])).convert("RGB")
    block = Image.open(BLOCK).convert("RGB")
    if block.width != base.width:
        sys.exit(f"폭이 다릅니다: 원본 {base.width}, 구역 {block.width}")
    base.paste(block, (0, REGION_TOP))
    buf = io.BytesIO()
    base.save(buf, "JPEG", quality=92, optimize=True)

    out = pymupdf.open()
    out.insert_pdf(src, from_page=0, to_page=PAGE_INDEX - 1)
    new_page = out.new_page(width=page.rect.width, height=page.rect.height)
    new_page.insert_image(new_page.rect, stream=buf.getvalue())
    out.set_metadata({**src.metadata, "title": "BNI 최강챕터 브로슈어 – 피처 발표 시즌판 (2026-12 일정)"})
    out.save(OUT, garbage=3, deflate=True)
    (HERE / "out").mkdir(exist_ok=True)
    preview = HERE / "out" / "page4-preview.jpg"
    base.resize((base.width // 4, base.height // 4)).save(preview, quality=85)
    print("저장:", OUT, "| 쪽수", len(out), "| 미리보기", preview)


if __name__ == "__main__":
    main()
