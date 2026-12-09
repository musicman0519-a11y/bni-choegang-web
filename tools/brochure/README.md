# 브로슈어 4쪽 피처 발표 일정 재생성

브로슈어 PDF(`BNI_최강챕터_브로슈어_피처발표판.pdf`)는 4쪽짜리 그림 PDF 다. 디자인 원본 파일이 없어서
4쪽의 "이번 시즌 피처 프레젠테이션" 구역(y=700~2090px)만 HTML 로 다시 그려 원본 그림 위에 덮는다.

- 원본·완성 PDF 위치: `E:\projects\_backup\brochure\` (2~3쪽에 멤버 전화번호가 있어 저장소에 넣지 않는다)
  - 원본: `원본_2026-11-09_피처발표판.pdf`
  - 완성: `BNI_최강챕터_브로슈어_피처발표판_2026-12.pdf`
- `feature-data.json` 4쪽 발표자 순서·날짜·통계 상자·쉬는 날 안내. **일정이 바뀌면 이 파일만 고친다.** 지난 발표는 `done` 으로 옮긴다(그림에는 안 나옴).
- `teams.json` 2~3쪽에서 다시 그리는 팀 구역 4개(Ⅰ·Ⅲ·Ⅳ·Ⅴ): 쪽·시작 y·높이·멤버(이름·회사·분야·배지 배열). 전화번호는 저장소 밖 `E:\projects\_backuprochure\phones.json`(이름→번호), 홈페이지에 없는 멤버 사진(김서영)은 `_backuprochure\photos\member-<이름>.jpg`. render.js 가 합친다. 번호가 없으면 빈 줄.
- `feature-block.html` + `feature-block.css` 4쪽 구역 디자인(2382×1390px, y=700px 부터). 사진은 `assets/images/member-<이름>.jpg`.
- `team-block.html` + `team-block.css` 팀 구역 공용 디자인(2382px 폭, 높이는 teams.json). 2~3쪽은 원본 쪽 위에 그림을 얹는 방식이라 보이지 않는 글자층(검색용)이 남고, 새 이름·배지 검색어는 compose.py 가 따로 넣는다. 배지가 2개면 두 줄.
- `render.js` 설치된 Chrome 으로 구역을 PNG 로 찍음 → `out/feature-block.png` (out/ 은 커밋 안 함)
- `compose.py` 원본 위에 PNG 를 덮고 새 PDF 저장, `out/page1~4-preview.png` 미리보기. 1쪽 ISSUE 연월 표기 제거도 여기서. 작은 글자 수정도 여기서: 2쪽·4쪽 멤버 수(`MEMBER_COUNT`, 29→30), 4쪽 "이런 분을 찾습니다" 08 노무사 → `WANTED_REPLACE`(기본 회계사).

```
npm run brochure      # render.js → compose.py 순서로 실행
```
숫자 글꼴(Cormorant Garamond)은 구글 폰트에서 받으므로 인터넷이 필요하다.
