# 브로슈어 4쪽 피처 발표 일정 재생성

브로슈어 PDF(`BNI_최강챕터_브로슈어_피처발표판.pdf`)는 4쪽짜리 그림 PDF 다. 디자인 원본 파일이 없어서
4쪽의 "이번 시즌 피처 프레젠테이션" 구역(y=700~2090px)만 HTML 로 다시 그려 원본 그림 위에 덮는다.

- 원본·완성 PDF 위치: `E:\projects\_backup\brochure\` (2~3쪽에 멤버 전화번호가 있어 저장소에 넣지 않는다)
  - 원본: `원본_2026-11-09_피처발표판.pdf`
  - 완성: `BNI_최강챕터_브로슈어_피처발표판_2026-12.pdf`
- `feature-data.json` 발표자 순서·날짜·통계 상자·쉬는 날 안내. **일정이 바뀌면 이 파일만 고친다.**
- `feature-block.html` + `feature-block.css` 구역 디자인(2382×1390px). 사진은 `assets/images/member-<이름>.jpg`.
- `render.js` 설치된 Chrome 으로 구역을 PNG 로 찍음 → `out/feature-block.png` (out/ 은 커밋 안 함)
- `compose.py` 원본 4쪽 그림에 PNG 를 덮고 새 PDF 저장, `out/page4-preview.jpg` 미리보기

```
npm run brochure      # render.js → compose.py 순서로 실행
```
숫자 글꼴(Cormorant Garamond)은 구글 폰트에서 받으므로 인터넷이 필요하다.
