// BNI 최강챕터 사이트 브라우저 테스트 (puppeteer-core + 설치된 Chrome)
// 사용: node site.test.js <base-url>   예) http://127.0.0.1:8080/  또는 https://musicman0519-a11y.github.io/bni-choegang-web/
const puppeteer = require("puppeteer-core");
const BASE = (process.argv[2] || "http://127.0.0.1:8080/").replace(/\/?$/, "/");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const results = [];
const test = async (name, fn) => {
  try { const detail = await fn(); results.push(["PASS", name, detail || ""]); }
  catch (e) { results.push(["FAIL", name, e.message.split("\n")[0]]); }
};
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--window-size=1280,900"] });
  const errors = {};
  const open = async (path, opts = {}) => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    errors[path] = [];
    page.on("pageerror", (e) => errors[path].push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.text())) errors[path].push("console: " + m.text()); });
    page.on("requestfailed", (r) => { if (!/favicon/.test(r.url())) errors[path].push("requestfailed: " + r.url()); });
    await page.goto(BASE + path, { waitUntil: "networkidle0", timeout: 60000, ...opts });
    return page;
  };
  const visible = (page, sel) => page.$eval(sel, (el) => !el.hidden && el.offsetParent !== null).catch(() => false);
  const count = (page, sel) => page.$$eval(sel, (els) => els.length);
  const visibleCount = (page, sel) => page.$$eval(sel, (els) => els.filter((el) => el.offsetParent !== null && !el.hidden).length);

  // ── 홈 ──────────────────────────────────────────────
  await test("홈: 제목과 최신 뉴스 타일 4개(blog.js 설계값), 스크립트 오류 없음", async () => {
    const page = await open("index.html");
    const title = await page.title();
    expect(/최강챕터/.test(title), "제목에 최강챕터 없음: " + title);
    const tiles = await count(page, ".news-tile");
    expect(tiles === 4, `뉴스 타일 ${tiles}개 (기대 4)`);
    expect(errors["index.html"].length === 0, errors["index.html"].join(" | "));
    await page.close();
    return `타일 ${tiles}개`;
  });

  // ── 전문가 찾기 · 명함 · 홈페이지 링크 ───────────────
  await test("전문가 찾기: 멤버 카드 수 = 명함보기 버튼 수(20개 이상)", async () => {
    const page = await open("experts.html");
    const n = await count(page, "[data-namecard]");
    const cards = await count(page, "#expertGrid .expert-card");
    expect(n >= 20 && n === cards, `카드 ${cards}개, 명함보기 버튼 ${n}개`); // 멤버 수는 관리자가 바꾸므로 고정하지 않는다
    expect(errors["experts.html"].length === 0, errors["experts.html"].join(" | "));
    await page.close();
  });
  await test("등급 리본: 사진 오른쪽 위에 세로로, 직급 배지는 아래 가운데 (전문가 찾기)", async () => {
    const page = await open("experts.html");
    const info = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const cards = [...document.querySelectorAll("#expertGrid .expert-card")].filter((c) => c.querySelector(".member-ribbon"));
      const ribbons = cards.map((c) => { const p = box(c.querySelector(".expert-photo")); const r = box(c.querySelector(".member-ribbons")); return { top: Math.round(r.top - p.top), rightGap: Math.round(p.right - r.right), inside: r.bottom < p.bottom, n: c.querySelectorAll(".member-ribbon").length }; });
      const ranks = [...document.querySelectorAll("#expertGrid .badge-rank")].map((b) => { const p = box(b.closest(".expert-photo")); const r = box(b); return { bottomGap: Math.round(p.bottom - r.bottom), centered: Math.abs((r.left + r.right) / 2 - (p.left + p.right) / 2) < 4 }; });
      return { ribbons, ranks };
    });
    expect(info.ribbons.length >= 1, "등급 리본이 있는 카드가 없음");
    expect(info.ribbons.every((r) => r.top === 0 && r.rightGap >= 4 && r.rightGap <= 20 && r.inside), "리본 위치: " + JSON.stringify(info.ribbons));
    expect(info.ranks.length >= 1 && info.ranks.every((r) => r.bottomGap >= 2 && r.bottomGap <= 12 && r.centered), "직급 위치: " + JSON.stringify(info.ranks));
    await page.close();
    return `리본 카드 ${info.ribbons.length}, 직급 ${info.ranks.length}`;
  });
  await test("홈 골드·그린클럽: 멤버당 카드 1장, 카드마다 리본 1개 이상, 그린라이트 섹션은 GREEN LIGHT 보유자만", async () => {
    const page = await open("index.html");
    await page.waitForFunction(() => document.querySelectorAll(".recognition-grid article").length > 0, { timeout: 10000 });
    const info = await page.evaluate(() => ({
      names: [...document.querySelectorAll(".recognition-grid article h3")].map((h) => h.textContent),
      ribbons: [...document.querySelectorAll(".recognition-grid article")].map((a) => a.querySelectorAll(".member-ribbon").length),
      spotlight: [...document.querySelectorAll(".spotlight-grid article")].map((a) => a.querySelector("h3").textContent),
      greenLight: [...document.querySelectorAll(".recognition-grid article")].filter((a) => [...a.querySelectorAll(".member-ribbon")].some((r) => r.textContent === "GREEN LIGHT")).map((a) => a.querySelector("h3").textContent),
    }));
    expect(new Set(info.names).size === info.names.length, "중복 카드: " + info.names.join(","));
    expect(info.ribbons.every((n) => n >= 1), "리본 없는 카드: " + info.ribbons.join(","));
    expect(info.spotlight.length === info.greenLight.length && info.spotlight.every((n) => info.greenLight.includes(n)), `그린라이트 ${info.spotlight.join(",")} vs ${info.greenLight.join(",")}`);
    await page.close();
    return `골드그린 ${info.names.length}명, 그린라이트 ${info.spotlight.length}명`;
  });
  await test("명함보기: 윤성기 → 옛 사이트 소개 카드 이미지가 보인다", async () => {
    const page = await open("experts.html");
    await page.click('[data-namecard="윤성기"]');
    await page.waitForFunction(() => { const img = document.querySelector(".namecard-image"); return img && !img.hidden && img.complete && img.naturalWidth > 0; }, { timeout: 15000 });
    const info = await page.$eval(".namecard-image", (img) => ({ src: img.getAttribute("src"), w: img.naturalWidth, h: img.naturalHeight, madeHidden: document.querySelector(".namecard-made").hidden }));
    expect(/namecard-윤성기\.jpg$/.test(decodeURIComponent(info.src)), "src 가 다름: " + info.src);
    expect(info.madeHidden === true, "자동 생성 명함이 같이 보임");
    await page.close();
    return `${info.w}x${info.h}`;
  });
  await test("명함보기: 박성찬(카드 없음) → 자동 생성 명함으로 대체된다", async () => {
    const page = await open("experts.html");
    await page.click('[data-namecard="박성찬"]');
    await page.waitForSelector("dialog[open]", { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 1500));
    const made = await page.$eval(".namecard-made", (el) => !el.hidden);
    const img = await page.$eval(".namecard-image", (el) => el.hidden);
    const name = await page.$eval(".namecard-name", (el) => el.textContent);
    expect(made && img, `made=${made} imageHidden=${img}`);
    expect(name === "박성찬", "이름 " + name);
    await page.close();
  });
  await test("홈페이지 버튼: 윤성기는 네이버 플레이스 새 창, 박정호(링크 없음)는 member/박정호/ 프로필 페이지로", async () => {
    const page = await open("experts.html");
    const a = await page.$eval('[data-homepage="윤성기"]', (el) => ({ href: el.href, target: el.target }));
    const b = await page.$eval('[data-homepage="박정호"]', (el) => el.getAttribute("href"));
    expect(/map\.naver\.com/.test(a.href) && a.target === "_blank", JSON.stringify(a));
    expect(/^member\/.+\/$/.test(decodeURIComponent(b)), "박정호 href: " + b);
    await page.close();
    return a.href.slice(0, 40) + "…";
  });

  // ── 블로그 목록 · 필터 ───────────────────────────────
  await test("블로그 목록: 글 카드 52개", async () => {
    const page = await open("blog.html");
    const n = await count(page, ".blog-card");
    expect(n === 52, `카드 ${n}개`);
    expect(errors["blog.html"].length === 0, errors["blog.html"].join(" | "));
    await page.close();
  });
  await test("블로그 필터: 주간회의 9 · 멤버소개 33 · 121후기 3 · 일상소개 7 · 파워팀소개 0", async () => {
    const page = await open("blog.html");
    const expected = { "주간회의": 9, "멤버소개": 33, "121후기": 3, "일상소개": 7, "파워팀소개": 0 };
    const got = {};
    for (const [cat, n] of Object.entries(expected)) {
      await page.click(`.blog-filter[data-category="${cat}"]`);
      await new Promise((r) => setTimeout(r, 200));
      got[cat] = await visibleCount(page, ".blog-card");
      expect(got[cat] === n, `${cat} ${got[cat]}개 (기대 ${n})`);
    }
    await page.click('.blog-filter[data-category="전체"]');
    await new Promise((r) => setTimeout(r, 200));
    const all = await visibleCount(page, ".blog-card");
    expect(all === 52, `전체 ${all}개`);
    await page.close();
    return JSON.stringify(got);
  });

  // ── 글 상세 ─────────────────────────────────────────
  await test("글 상세(옛 HTML 글): 이재상 소개글에 소제목 3개 이상, 인라인 스타일·이미지 없음, 멤버 박스 표시", async () => {
    const page = await open("post.html?id=auto-repair-lee-jaesang");
    const h1 = await page.$eval(".post-title", (el) => el.textContent);
    expect(/이재상/.test(h1), "제목: " + h1);
    const body = await page.$eval(".post-body", (el) => ({ h2: el.querySelectorAll("h2").length, style: /style=/.test(el.innerHTML), img: el.querySelectorAll("img").length, len: el.textContent.trim().length }));
    expect(body.h2 >= 3, `h2 ${body.h2}개`);
    expect(!body.style && body.img === 0, `style=${body.style} img=${body.img}`);
    expect(body.len > 500, `본문 ${body.len}자`);
    const profile = await visible(page, ".post-profile");
    expect(profile, "멤버 프로필 박스 없음");
    expect(errors["post.html?id=auto-repair-lee-jaesang"].length === 0, errors["post.html?id=auto-repair-lee-jaesang"].join(" | "));
    await page.close();
    return `h2 ${body.h2}개, ${body.len}자`;
  });
  await test("글 상세(병합 글): 이병길 글이 '준비 중' 대신 본문을 보여준다", async () => {
    const page = await open("post.html?id=lee-byeonggil");
    const pending = await count(page, ".post-pending");
    const len = await page.$eval(".post-body", (el) => el.textContent.trim().length);
    expect(pending === 0 && len > 500, `pending=${pending} 본문 ${len}자`);
    await page.close();
    return `${len}자`;
  });
  await test("글 상세(옛 Markdown 글): 5월 13일 주간회의 본문에 굵은 글씨와 박웅희 언급", async () => {
    const page = await open("post.html?id=weekly-meeting-20260513");
    const info = await page.$eval(".post-body", (el) => ({ strong: el.querySelectorAll("strong").length, text: el.textContent, md: /\*\*|!\[|\\\*/.test(el.textContent) }));
    expect(info.strong > 0, "strong 없음");
    expect(/박웅희/.test(info.text), "박웅희 없음");
    expect(!info.md, "Markdown 기호가 남아 있음");
    await page.close();
    return `strong ${info.strong}개`;
  });
  await test("글 상세(없는 id): '글을 찾을 수 없습니다' 안내", async () => {
    const page = await open("post.html?id=no-such-post");
    const txt = await page.$eval(".post-title", (el) => el.textContent);
    expect(/찾을 수 없습니다/.test(txt), txt);
    await page.close();
  });

  // ── 관리자 ──────────────────────────────────────────
  await test("관리자: 연결 전엔 설정 안내, 연결 후엔 로그인 화면이 뜬다", async () => {
    const page = await open("admin.html");
    const configured = await page.evaluate(() => Boolean(window.siteConfigured));
    const setup = await visible(page, "#setupScreen");
    const login = await visible(page, "#loginScreen");
    const app = await visible(page, "#adminApp");
    expect(configured ? login && !setup && !app : setup && !app, `configured=${configured} setup=${setup} login=${login} app=${app}`);
    expect(errors["admin.html"].length === 0, errors["admin.html"].join(" | "));
    await page.close();
  });
  await test("관리자(데모): 자동 로그인, 데모 표시줄, 새 문의 2건 → '전체 상태'로 바꾸면 3건", async () => {
    const page = await open("admin.html?demo");
    await page.waitForFunction(() => !document.querySelector("#adminApp").hidden, { timeout: 15000 });
    const demo = await visible(page, "#demoBar");
    const email = await page.$eval("#adminEmail", (el) => el.textContent);
    await page.waitForFunction(() => document.querySelectorAll("#inquiryList > *").length >= 2, { timeout: 10000 });
    const fresh = await count(page, "#inquiryList > *");
    await page.select("#inquiryStatus", "");
    await page.waitForFunction(() => document.querySelectorAll("#inquiryList > *").length >= 3, { timeout: 10000 }).catch(() => {});
    const all = await count(page, "#inquiryList > *");
    expect(demo, "데모 표시줄 없음");
    expect(email === "demo@choegang.kr", "이메일 " + email);
    expect(fresh === 2 && all === 3, `새 문의 ${fresh}건, 전체 ${all}건`);
    await page.close();
    return `새 ${fresh} / 전체 ${all}`;
  });
  await test("관리자(데모): 멤버 29명 · 글 52건 · 배너 3장 · 일정 2건 · 관리자 2명 탭이 모두 열린다", async () => {
    const page = await open("admin.html?demo");
    await page.waitForFunction(() => !document.querySelector("#adminApp").hidden, { timeout: 15000 });
    const counts = {};
    const tabs = [["members", "#memberRows > *", 29], ["posts", "#postRows > *", 52], ["banners", "#bannerGrid figure", 3], ["schedule", "#scheduleRows > *", 2], ["admins", "#adminRows > *", 2]];
    for (const [tab, sel, want] of tabs) {
      await page.click(`.admin-tabs [data-tab="${tab}"]`);
      await page.waitForFunction((s, w) => document.querySelectorAll(s).length >= w, { timeout: 10000 }, sel, want).catch(() => {});
      counts[tab] = await count(page, sel);
      const panelShown = await page.$eval(`[data-panel="${tab}"]`, (el) => !el.hidden);
      expect(panelShown, `${tab} 패널이 안 보임`);
      expect(counts[tab] === want, `${tab} ${counts[tab]}개 (기대 ${want})`);
    }
    expect(errors["admin.html?demo"].length === 0, errors["admin.html?demo"].join(" | "));
    await page.close();
    return JSON.stringify(counts);
  });
  await test("관리자(데모): 글 탭의 가져오기 안내가 숨겨지고(이미 52건), 멤버 검색이 동작한다", async () => {
    const page = await open("admin.html?demo");
    await page.waitForFunction(() => !document.querySelector("#adminApp").hidden, { timeout: 15000 });
    await page.click('.admin-tabs [data-tab="posts"]');
    await page.waitForFunction(() => document.querySelectorAll("#postRows > *").length >= 52, { timeout: 10000 });
    const seedHidden = await page.$eval("#postSeed", (el) => el.hidden);
    await page.click('.admin-tabs [data-tab="members"]');
    await page.waitForFunction(() => document.querySelectorAll("#memberRows > *").length >= 29, { timeout: 10000 });
    await page.type("#memberSearch", "윤성기");
    await new Promise((r) => setTimeout(r, 400));
    const shown = await visibleCount(page, "#memberRows > *");
    expect(seedHidden, "글 52건이 있는데 가져오기 안내가 보임");
    expect(shown === 1, `검색 결과 ${shown}행`);
    await page.close();
  });


  await test("관리자(데모): 등급 체크박스 3개, 2개 체크 저장 → 표에 chip 2개, 다시 열면 체크 유지", async () => {
    const page = await open("admin.html?demo");
    page.on("dialog", (d) => d.accept());
    await page.waitForFunction(() => !document.querySelector("#adminApp").hidden, { timeout: 15000 });
    await page.click('.admin-tabs [data-tab="members"]');
    await page.waitForFunction(() => document.querySelectorAll("#memberRows > *").length >= 29, { timeout: 10000 });
    const openEditor = () => page.evaluate(() => { [...document.querySelectorAll("#memberRows tr")].find((r) => r.textContent.includes("박웅희")).querySelector("[data-edit]").click(); });
    await openEditor();
    await page.waitForFunction(() => document.querySelector("#memberEditor").open);
    const boxes = await page.$$eval('#memberForm input[name="grades"]', (els) => els.map((e) => e.value + ":" + e.checked));
    expect(boxes.length === 3 && boxes[0] === "GOLD CLUB:true", "체크박스: " + boxes.join(","));
    await page.evaluate(() => document.querySelector('#memberForm input[value="GREEN LIGHT"]').click());
    await page.evaluate(() => document.querySelector("#memberForm .btn-primary").click());
    await page.waitForFunction(() => !document.querySelector("#memberEditor").open, { timeout: 10000 });
    await page.waitForFunction(() => [...document.querySelectorAll("#memberRows tr")].find((r) => r.textContent.includes("박웅희"))?.textContent.includes("GREEN LIGHT"), { timeout: 10000 });
    const chips = await page.evaluate(() => [...[...document.querySelectorAll("#memberRows tr")].find((r) => r.textContent.includes("박웅희")).querySelectorAll(".chip")].map((c) => c.textContent).filter((t) => /CLUB|LIGHT/.test(t)));
    await openEditor();
    await page.waitForFunction(() => document.querySelector("#memberEditor").open);
    const after = await page.$$eval('#memberForm input[name="grades"]:checked', (els) => els.map((e) => e.value));
    expect(chips.join("+") === "GOLD CLUB+GREEN LIGHT", "chip: " + chips.join("+"));
    expect(after.join("+") === "GOLD CLUB+GREEN LIGHT", "다시 연 체크: " + after.join("+"));
    expect(errors["admin.html?demo"].length === 0, errors["admin.html?demo"].join(" | "));
    await page.close();
  });

  // ── 정적 글·멤버 페이지 (prerender) ─────────────────
  await test("정적 글 페이지 blog/<id>/: JS 실행 후에도 같은 글, 오류 없음, 뒤로가기·CTA 링크가 루트 기준", async () => {
    const page = await open("blog/weekly-meeting-20260513/");
    await page.waitForFunction(() => document.querySelector(".post-title")?.textContent.includes("5월 13일"), { timeout: 10000 });
    const links = await page.$$eval(".post-back, .post-cta-button", (els) => els.map((a) => a.href));
    expect(links.every((h) => /\/(blog|visitor)\.html$/.test(h)), "링크: " + links.join(" "));
    const canon = await page.$eval('link[rel="canonical"]', (l) => l.href);
    expect(/\/blog\/weekly-meeting-20260513\/$/.test(canon), "canonical " + canon);
    const errs = errors["blog/weekly-meeting-20260513/"];
    expect(errs.length === 0, errs.join(" | "));
    await page.close();
  });
  await test("post.html?id= 로 연 정적 글은 canonical 이 blog/<id>/ 를 가리킨다", async () => {
    const page = await open("post.html?id=weekly-meeting-20260513");
    await page.waitForSelector(".post-title", { timeout: 10000 });
    const canon = await page.$eval('link[rel="canonical"]', (l) => l.href);
    expect(/\/blog\/weekly-meeting-20260513\/$/.test(canon), "canonical " + canon);
    await page.close();
  });
  await test("멤버 페이지 member/박웅희/: 제목·소개·명함 이미지 로드, 메뉴 동작, 오류 없음", async () => {
    const page = await open("member/%EB%B0%95%EC%9B%85%ED%9D%AC/");
    const h1 = await page.$eval(".post-title", (el) => el.textContent);
    expect(/박웅희/.test(h1), "h1 " + h1);
    const imgs = await page.$$eval("article img", (els) => els.map((i) => ({ src: i.getAttribute("src"), ok: i.complete && i.naturalWidth > 0 })));
    expect(imgs.length >= 2 && imgs.every((i) => i.ok), "이미지 로드 실패: " + JSON.stringify(imgs.filter((i) => !i.ok)));
    const nav = await page.$eval('.main-nav a[href="experts.html"]', (a) => a.href);
    expect(/\/experts\.html$/.test(nav), "메뉴 링크 " + nav);
    const errs = errors["member/%EB%B0%95%EC%9B%85%ED%9D%AC/"];
    expect(errs.length === 0, errs.join(" | "));
    await page.close();
    return `이미지 ${imgs.length}개`;
  });
  await test("멤버 페이지 390px: 가로 스크롤 없음", async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await page.goto(BASE + "member/%EB%B0%95%EC%9B%85%ED%9D%AC/", { waitUntil: "networkidle0", timeout: 60000 });
    const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
    expect(w.scroll <= w.inner + 1, `scrollWidth ${w.scroll} > ${w.inner}`);
    await page.close();
    return `${w.scroll}/${w.inner}`;
  });
  await test("전문가 찾기: 멤버 이름이 member/<이름>/ 프로필로 링크된다", async () => {
    const page = await open("experts.html");
    const href = await page.$eval('.expert-card h2 a', (a) => a.getAttribute("href"));
    expect(/^member\/.+\/$/.test(decodeURIComponent(href)), "href " + href);
    await page.close();
  });



  // ── 방문 여정 기록 (journey.js) ──────────────────────
  await test("여정 기록: 홈 → 소개 → 참관 신청 이동 후 getJourney 가 경로 3개·진입 /·직전 /about.html 을 돌려준다", async () => {
    const page = await open("index.html");
    await page.goto(BASE + "about.html", { waitUntil: "networkidle0" });
    await page.goto(BASE + "visitor.html", { waitUntil: "networkidle0" });
    const j = await page.evaluate(() => window.getJourney && window.getJourney());
    expect(j, "getJourney 없음");
    expect(j.entry_path === "/" || j.entry_path === "/index.html", "entry " + j.entry_path);
    expect(j.history.length === 3 && j.page_views === 3, JSON.stringify(j.history));
    expect(j.prev_path === "/about.html" && /visitor\.html$/.test(j.current_path), `${j.prev_path} → ${j.current_path}`);
    expect(typeof j.session_dwell_sec === "number" && j.channel && j.channel_label, "요약 필드");
    await page.close();
    return `${j.channel_label}, ${j.device}`;
  });
  await test("여정 기록: ?journey=off 면 getJourney 가 null, ?journey=on 으로 복구", async () => {
    const page = await open("index.html?journey=off");
    const off = await page.evaluate(() => window.getJourney());
    await page.goto(BASE + "index.html?journey=on", { waitUntil: "networkidle0" });
    const on = await page.evaluate(() => window.getJourney());
    expect(off === null && on && on.page_views >= 1, `off=${JSON.stringify(off)} on=${!!on}`);
    await page.close();
  });
  await test("관리자(데모): 문의 카드에 '유입 경로' 블록 2건, 펼치면 8줄 요약, 상단에 이번 달 채널 요약", async () => {
    const page = await open("admin.html?demo");
    await page.waitForFunction(() => document.querySelectorAll("#inquiryList .journey").length >= 2, { timeout: 15000 });
    const n = await count(page, "#inquiryList .journey");
    await page.click("#inquiryList .journey summary");
    const lines = await page.$eval("#inquiryList .journey pre", (el) => el.textContent.trim().split("\n").length);
    const summary = await page.$eval("#inquirySummary", (el) => ({ hidden: el.hidden, text: el.textContent }));
    expect(n === 2, `블록 ${n}개`);
    expect(lines === 8, `${lines}줄`);
    expect(!summary.hidden && /이번 달 유입/.test(summary.text), JSON.stringify(summary));
    await page.close();
    return summary.text;
  });


  // ── 스팸 방지 (허니팟·제출 간격) — DB 연결과 무관 ──
  await test("스팸 방지: 숨은 필드를 채우면 '접수' 문구만 보이고 Supabase 로 insert 요청이 나가지 않는다", async () => {
    const page = await open("visitor.html");
    const inserts = [];
    page.on("request", (r) => { if (/\/rest\/v1\/inquiries/.test(r.url()) && r.method() === "POST") inserts.push(r.url()); });
    await new Promise((r) => setTimeout(r, 3300));
    await page.evaluate(() => { document.querySelector('#visitorForm [name="website"]').value = "http://spam.example"; });
    await page.type('#visitorForm [name="name"]', "봇");
    await page.type('#visitorForm [name="phone"]', "010-9999-9999");
    await page.click('#visitorForm [type="submit"]');
    await page.waitForFunction(() => { const s = document.querySelector("#visitorFormStatus"); return s && !s.hidden && s.textContent.trim(); }, { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 1000));
    expect(inserts.length === 0, `insert 요청 ${inserts.length}건`);
    const hidden = await page.$eval('#visitorForm [name="website"]', (el) => { const r = el.getBoundingClientRect(); return r.right <= 0 || getComputedStyle(el.closest("label")).opacity === "0"; });
    expect(hidden, "허니팟이 화면에 보임");
    await page.close();
  });
  await test("스팸 방지: 페이지 로드 3초 안 제출은 insert 없이 무시된다", async () => {
    const page = await open("visitor.html");
    const inserts = [];
    page.on("request", (r) => { if (/\/rest\/v1\/inquiries/.test(r.url()) && r.method() === "POST") inserts.push(r.url()); });
    await page.type('#visitorForm [name="name"]', "빠른봇");
    await page.type('#visitorForm [name="phone"]', "010-9999-9998");
    await page.click('#visitorForm [type="submit"]');
    await new Promise((r) => setTimeout(r, 1500));
    expect(inserts.length === 0, `insert 요청 ${inserts.length}건`);
    await page.close();
  });

  // ── 실 DB 모드 (supabase-config.js 에 연결 정보가 있을 때만) ──
  {
    const probe = await open("index.html");
    const configured = await probe.evaluate(() => Boolean(window.siteConfigured));
    await probe.close();
    if (configured) {
      await test("실 DB: 홈이 Supabase 멤버 데이터로 렌더된다(siteMembers 20명 이상, 가져오기 전이면 건너뜀)", async () => {
        const page = await open("index.html");
        const n = await page.evaluate(() => (window.siteMembers || []).length);
        if (n === 0) { await page.close(); results.push(["SKIP", "실 DB: members 표가 비어 있음(관리자 '기존 멤버 가져오기' 전)", ""]); return "표 비어 있음"; }
        expect(n >= 20, `siteMembers ${n}`); // 관리자가 멤버를 지우거나 숨길 수 있어 정확한 수는 고정하지 않는다
        await page.close();
        return `${n}명`;
      });
      // 실제 행이 DB 에 남으므로 E2E_REAL_SUBMIT=1 일 때만 실행한다 (매번 관리자가 지워야 하는 부담 방지)
      if (!process.env.E2E_REAL_SUBMIT) results.push(["SKIP", "실 DB: 참관 신청 제출 — E2E_REAL_SUBMIT=1 로 실행할 때만 (DB 에 테스트 행이 남음)", ""]);
      else await test("실 DB: 참관 신청 폼 제출 → '접수되었습니다' (테스트 건은 관리자 문의 탭에서 삭제)", async () => {
        const page = await open("visitor.html");
        await new Promise((r) => setTimeout(r, 3300)); // 스팸 방지 규칙(로드 3초 내 제출 무시)을 넘긴다
        await page.type('#visitorForm [name="name"]', "자동테스트 삭제요망");
        await page.type('#visitorForm [name="phone"]', "010-0000-0000");
        await page.type('#visitorForm [name="message"]', `e2e 자동 테스트 ${new Date().toISOString()} — 관리자 페이지에서 삭제해 주세요`);
        await page.click('#visitorForm [type="submit"]');
        await page.waitForFunction(() => { const s = document.querySelector("#visitorFormStatus"); return s && !s.hidden && s.textContent.trim(); }, { timeout: 20000 });
        const msg = await page.$eval("#visitorFormStatus", (el) => el.textContent.trim());
        expect(/접수되었습니다/.test(msg), msg);
        await page.close();
        return msg.slice(0, 20);
      });
      await test("실 DB: 필수값(이름·전화) 비우면 브라우저가 제출을 막는다", async () => {
        const page = await open("visitor.html");
        await page.click('#visitorForm [type="submit"]');
        const invalid = await page.$eval("#visitorForm", (f) => !f.checkValidity());
        const shown = await page.$eval("#visitorFormStatus", (el) => !el.hidden && el.textContent.trim().length > 0).catch(() => false);
        expect(invalid && !shown, `invalid=${invalid} statusShown=${shown}`);
        await page.close();
      });
    } else {
      results.push(["SKIP", "실 DB 모드 3건 — supabase-config.js 미연결이라 건너뜀", ""]);
    }
  }



  // ── 클릭 통계 ─────────────────────────────────────────
  await test("관리자(데모) 통계 탭: 카드 7개·멤버 29행·유입 경로·최근 로그·CSV 버튼", async () => {
    const page = await open("admin.html?demo");
    await page.waitForFunction(() => !document.querySelector("#adminApp").hidden, { timeout: 15000 });
    await page.click('.admin-tabs [data-tab="stats"]');
    await page.waitForFunction(() => document.querySelectorAll("#statsMembers tbody tr").length >= 29, { timeout: 10000 });
    const st = await page.evaluate(() => ({ cards: document.querySelectorAll("#statsCards .stats-card").length, rows: document.querySelectorAll("#statsMembers tbody tr").length, ch: document.querySelectorAll("#statsChannels .stats-bar").length, recent: document.querySelectorAll("#statsRecent tbody tr").length, csv: !!document.querySelector("#statsCsv") }));
    expect(st.cards === 7 && st.rows === 29 && st.ch > 0 && st.recent > 0 && st.csv, JSON.stringify(st));
    const sum = await page.$$eval("#statsMembers tbody tr td:last-child", (tds) => tds.reduce((a, td) => a + Number(td.textContent), 0));
    const total = await page.$eval("#statsCards .stats-card:nth-child(6) b", (b) => Number(b.textContent));
    expect(sum === total, `멤버 합계 ${sum} ≠ 전체 ${total}`);
    await page.close();
    return `전체 ${total}`;
  });
  await test("클릭 기록 제외: 헤드리스 브라우저에서는 명함보기·홈페이지를 눌러도 click_logs 요청이 나가지 않는다", async () => {
    const page = await open("experts.html");
    const posts = [];
    page.on("request", (r) => { if (/\/rest\/v1\/click_logs/.test(r.url())) posts.push(r.url()); });
    await page.click('[data-namecard="윤성기"]');
    await new Promise((r) => setTimeout(r, 800));
    const ok = await page.evaluate(() => typeof window.track === "function" && !!document.querySelector('[data-track="profile_view"][data-track-member="윤성기"]'));
    expect(ok, "track 함수/속성 없음");
    expect(posts.length === 0, `click_logs 요청 ${posts.length}건`);
    await page.close();
  });

  // ── 모바일 폭(390px) ───────────────────────────────────
  for (const path of ["index.html", "experts.html", "blog/weekly-meeting-20260513/", "visitor.html", "contact.html"]) {
    await test(`모바일 390px: ${path} 가로 스크롤 없음, 본문·버튼 보임`, async () => {
      const page = await browser.newPage();
      await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
      const errs = [];
      page.on("pageerror", (e) => errs.push(e.message));
      await page.goto(BASE + path, { waitUntil: "networkidle0", timeout: 60000 });
      const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth, h1: !!document.querySelector("h1"), submit: !!document.querySelector('[type="submit"], .visitor-submit, .post-cta-button, .news-tile, [data-namecard]') }));
      expect(w.scroll <= w.inner + 1, `scrollWidth ${w.scroll} > ${w.inner}`);
      expect(w.h1 && w.submit, `h1=${w.h1} cta=${w.submit}`);
      expect(errs.length === 0, errs.join(" | "));
      await page.close();
      return `${w.scroll}/${w.inner}`;
    });
  }

  // ── 옛 주소 리다이렉트 (공개 URL 에서만 404.html 이 동작) ──
  if (/github\.io|choegang\.co\.kr/.test(BASE)) {
    for (const [from, to] of [["blog/weekly-meeting-20260513", "blog/weekly-meeting-20260513/"], ["blog/no-such-post-xyz", "post.html?id=no-such-post-xyz"], ["members.html", "experts.html"], ["collaborate.html", "contact.html"], ["blogs.html", "blog.html"]]) {
      await test(`옛 주소 /${from} → ${to}`, async () => {
        const page = await browser.newPage();
        await page.goto(BASE + from, { waitUntil: "networkidle0", timeout: 60000 });
        const url = page.url();
        expect(url.endsWith(to), "최종 주소: " + url);
        await page.close();
      });
    }
  }

  await browser.close();
  const pass = results.filter((r) => r[0] === "PASS").length, skip = results.filter((r) => r[0] === "SKIP").length, fail = results.length - pass - skip;
  console.log(`\n대상: ${BASE}`);
  for (const [s, name, d] of results) console.log(`${s === "PASS" ? "✔" : s === "SKIP" ? "–" : "✘"} ${s}  ${name}${d ? "  — " + d : ""}`);
  console.log(`\n결과: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("테스트 실행 오류:", e); process.exit(2); });
