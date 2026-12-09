// 브로슈어에 덮을 구역들을 원본과 같은 픽셀 크기의 PNG 로 찍는다.
// 실행: node tools/brochure/render.js  → tools/brochure/out/*.png
//   feature-block.png : 4쪽 피처 발표 일정 (feature-data.json)
//   <team id>.png     : 2~3쪽 팀 구역 (teams.json)
const path = require("path");
const fs = require("fs");
const puppeteer = require("puppeteer-core");

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = __dirname;
const OUT = path.join(DIR, "out");
const ASSETS = path.join(DIR, "..", "..", "assets", "images");
// 전화번호·홈페이지에 없는 멤버 사진은 공개 저장소에 두지 않고 백업 폴더에서 가져온다.
const BACKUP = "E:/projects/_backup/brochure";
const PHONES_FILE = path.join(BACKUP, "phones.json");

const photoPath = (name) => {
  for (const file of [path.join(ASSETS, `member-${name}.jpg`), path.join(BACKUP, "photos", `member-${name}.jpg`)]) {
    if (fs.existsSync(file)) return file;
  }
  throw new Error(`사진 없음: ${name} (assets/images 또는 ${BACKUP}/photos)`);
};
const fileUrl = (file) => "file:///" + file.replace(/\\/g, "/");

const phones = fs.existsSync(PHONES_FILE) ? JSON.parse(fs.readFileSync(PHONES_FILE, "utf8")) : {};
const feature = JSON.parse(fs.readFileSync(path.join(DIR, "feature-data.json"), "utf8"));
const teams = JSON.parse(fs.readFileSync(path.join(DIR, "teams.json"), "utf8")).teams;

const JOBS = [
  {
    html: "feature-block.html", out: "feature-block.png", width: 2382, height: 1390,
    data: { ...feature, presenters: feature.presenters.map((p) => ({ ...p, photoSrc: fileUrl(photoPath(p.name)) })) },
  },
  ...teams.map((team) => ({
    html: "team-block.html", out: `${team.id}.png`, width: 2382, height: team.height_px,
    data: { ...team, members: team.members.map((m) => ({ ...m, phone: phones[m.name] || "", photoSrc: fileUrl(photoPath(m.name)) })) },
  })),
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--window-size=2400,1400"] });
  try {
    for (const job of JOBS) {
      const page = await browser.newPage();
      await page.setViewport({ width: job.width, height: job.height, deviceScaleFactor: 1 });
      await page.goto(fileUrl(path.join(DIR, job.html)), { waitUntil: "networkidle0" });
      await page.evaluate((d) => window.renderBlock(d), job.data);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => Promise.all([...document.images].map((img) => img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
      const overflow = await page.evaluate(() => {
        const el = document.querySelector("#block");
        return el.scrollHeight - el.clientHeight;
      });
      if (overflow > 0) throw new Error(`${job.out}: 구역이 ${overflow}px 넘칩니다. CSS 나 photo_h 를 줄이세요.`);
      const file = path.join(OUT, job.out);
      await page.screenshot({ path: file, clip: { x: 0, y: 0, width: job.width, height: job.height } });
      console.log("저장:", file);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
