// 클릭 기록 로직 테스트 — track.js (브라우저 없이 순수 함수만)
const path = require("path");
const { shouldSkip, dedupeKey, isDuplicate, buildRow, ACTIONS, DEDUPE_MS } = require(path.resolve(__dirname, "..", "..", "track.js"));
const results = [];
const test = (name, fn) => { try { const d = fn(); results.push(["PASS", name, d || ""]); } catch (e) { results.push(["FAIL", name, e.message]); } };
const expect = (c, m) => { if (!c) throw new Error(m); };

test("제외 규칙: 미연결·journey=off·헤드리스·봇 UA 는 기록 안 함, 일반 브라우저는 기록", () => {
  expect(shouldSkip({ configured: false }) === "미연결", "미연결");
  expect(shouldSkip({ configured: true, off: true }) === "journey=off", "off");
  expect(shouldSkip({ configured: true, webdriver: true }) === "자동 테스트", "webdriver");
  expect(shouldSkip({ configured: true, userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1)" }) === "봇", "googlebot");
  expect(shouldSkip({ configured: true, userAgent: "Mozilla/5.0 (compatible; Yeti/1.1)" }) === "봇", "yeti");
  expect(shouldSkip({ configured: true, userAgent: "Mozilla/5.0 (iPhone) Safari" }) === "", "일반");
});
test("중복 억제: 같은 액션·멤버는 10분 안에 한 번만", () => {
  const seen = {}; const key = dedupeKey("namecard", "윤성기"); const t = 1_700_000_000_000;
  expect(!isDuplicate(seen, key, t), "처음은 기록");
  seen[key] = t;
  expect(isDuplicate(seen, key, t + 5 * 60 * 1000), "5분 뒤 중복");
  expect(!isDuplicate(seen, key, t + DEDUPE_MS + 1), "10분 뒤 다시 기록");
  expect(!isDuplicate(seen, dedupeKey("homepage", "윤성기"), t + 1000), "다른 액션은 별도");
});
test("행 만들기: 허용 필드만, 길이 제한, journey 요약 붙임", () => {
  const row = buildRow({ action: "homepage", member: "박웅희", page: "/experts.html", session: "abc123", journey: { channel: "naver", channel_label: "네이버", entry_ref_host: "m.search.naver.com", device: "mobile", history: ["/", "/experts.html"], session_dwell_sec: 42 } });
  expect(row.member === "박웅희" && row.action === "homepage" && row.page === "/experts.html", JSON.stringify(row));
  expect(row.channel === "naver" && row.channel_label === "네이버" && row.referrer_host === "m.search.naver.com" && row.device === "mobile" && row.session === "abc123", JSON.stringify(row));
  expect(!("history" in row) && !("session_dwell_sec" in row), "여정 세부는 저장 안 함");
  const long = buildRow({ action: "namecard", member: "가".repeat(50), page: "/x".repeat(300), journey: null });
  expect(long.member.length === 30 && long.page.length === 200 && long.channel === null && long.device === null, "길이 제한·null");
});
test("허용 액션 5종", () => {
  expect(ACTIONS.size === 5 && ["profile_view", "namecard", "homepage", "contact", "visitor"].every((a) => ACTIONS.has(a)), [...ACTIONS].join(","));
});

const pass = results.filter((r) => r[0] === "PASS").length, fail = results.length - pass;
for (const [s, n, d] of results) console.log(`${s === "PASS" ? "✔" : "✘"} ${s}  ${n}${d ? "  — " + d : ""}`);
console.log(`\ntrack 결과: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
