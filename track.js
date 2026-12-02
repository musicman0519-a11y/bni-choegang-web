// 멤버 클릭 기록 — 전문가 찾기·멤버 페이지·글의 멤버 버튼이 눌리면 Supabase click_logs 에 한 줄 남깁니다.
//   window.track(action, member, extra?)   action: profile_view | namecard | homepage | contact | visitor
//   data-track="action" data-track-member="이름" 속성이 있는 요소는 클릭 시 자동 기록
// 저장하는 것: 멤버 이름·액션·페이지·유입 채널·기기·세션 난수. 개인정보 없음.
// 기록하지 않는 경우: ?journey=off(운영진), 헤드리스 브라우저(자동 테스트), 봇 UA, Supabase 미연결, 10분 내 같은 세션·멤버·액션 반복
(() => {
  const ACTIONS = new Set(["profile_view", "namecard", "homepage", "contact", "visitor"]);
  const DEDUPE_MS = 10 * 60 * 1000;
  const BOT_UA = /bot|crawl|spider|slurp|yeti|headless|lighthouse|gptbot|claudebot|perplexity|facebookexternalhit/i;

  // 순수 로직 (테스트용): 기록할지 판단
  const shouldSkip = ({ off, webdriver, userAgent, configured }) => {
    if (!configured) return "미연결";
    if (off) return "journey=off";
    if (webdriver) return "자동 테스트";
    if (BOT_UA.test(String(userAgent || ""))) return "봇";
    return "";
  };
  const dedupeKey = (action, member) => `${action}|${member}`;
  const isDuplicate = (seen, key, now, windowMs = DEDUPE_MS) => seen[key] && now - seen[key] < windowMs;
  const buildRow = ({ action, member, page, journey, session }) => ({
    member: String(member || "").slice(0, 30),
    action,
    page: String(page || "").slice(0, 200) || null,
    channel: journey?.channel ? String(journey.channel).slice(0, 40) : null,
    channel_label: journey?.channel_label ? String(journey.channel_label).slice(0, 60) : null,
    referrer_host: journey?.entry_ref_host ? String(journey.entry_ref_host).slice(0, 100) : null,
    device: journey?.device === "mobile" || journey?.device === "desktop" ? journey.device : null,
    session: session ? String(session).slice(0, 40) : null,
  });
  const core = { shouldSkip, dedupeKey, isDuplicate, buildRow, ACTIONS, DEDUPE_MS };
  if (typeof module !== "undefined" && module.exports) module.exports = core;
  if (typeof window === "undefined") return;

  // ── 브라우저 ─────────────────────────────────────────
  const SESSION_KEY = "cg_track_session", SEEN_KEY = "cg_track_seen";
  const read = (k, fallback) => { try { return JSON.parse(sessionStorage.getItem(k) || "null") ?? fallback; } catch (_) { return fallback; } };
  const save = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* ignore */ } };
  let session = read(SESSION_KEY, "");
  if (!session) { session = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); save(SESSION_KEY, session); }

  window.track = async (action, member, extra = {}) => {
    if (!ACTIONS.has(action) || !member) return false;
    const skip = shouldSkip({ off: window.journeyOff, webdriver: navigator.webdriver, userAgent: navigator.userAgent, configured: window.siteConfigured });
    if (skip) return false;
    const seen = read(SEEN_KEY, {});
    const key = dedupeKey(action, member);
    const now = Date.now();
    if (isDuplicate(seen, key, now)) return false;
    seen[key] = now; save(SEEN_KEY, seen);
    try {
      const sb = await window.getSupabase?.();
      if (!sb) return false;
      const journey = window.getJourney?.() || null;
      const page = (journey && journey.current_path) || location.pathname;
      const { error } = await sb.from("click_logs").insert(buildRow({ action, member, page, journey, session, ...extra }));
      return !error;
    } catch (_) { return false; }
  };

  // data-track 요소 자동 바인딩 (동적으로 생긴 요소도 포함: 문서 단위 위임)
  document.addEventListener("click", (event) => {
    const el = event.target.closest("[data-track]");
    if (!el) return;
    const member = el.dataset.trackMember || el.closest("[data-track-member]")?.dataset.trackMember || "";
    if (member) window.track(el.dataset.track, member);
  }, true);

  // 멤버 페이지 로드 = 프로필 조회
  const pageMember = document.documentElement.dataset.memberName;
  if (pageMember) window.track("profile_view", pageMember);
})();
