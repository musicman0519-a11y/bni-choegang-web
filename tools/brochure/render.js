// 브로슈어에 덮을 구역들을 원본과 같은 픽셀 크기의 PNG 로 찍는다.
// 실행: node tools/brochure/render.js  → tools/brochure/out/*.png
const path = require("path");
const fs = require("fs");
const puppeteer = require("puppeteer-core");

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = __dirname;
const OUT = path.join(DIR, "out");

// 구역 목록: html 이 window.renderBlock(data) 를 제공하고, data 는 json 에서 읽는다.
// 전화번호는 공개 저장소에 두지 않고 백업 폴더의 phones.json({"이름": "010-…"})에서 합친다.
const PHONES_FILE = "E:/projects/_backup/brochure/phones.json";
const withPhones = (data) => {
  if (!data.members || !fs.existsSync(PHONES_FILE)) return data;
  const phones = JSON.parse(fs.readFileSync(PHONES_FILE, "utf8"));
  return { ...data, members: data.members.map((m) => ({ ...m, phone: phones[m.name] || "" })) };
};

const JOBS = [
  { html: "feature-block.html", data: "feature-data.json", out: "feature-block.png", width: 2382, height: 1390, people: (d) => d.presenters },
  { html: "team3-block.html", data: "team3-data.json", out: "team3-block.png", width: 2382, height: 856, people: (d) => d.members },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--window-size=2400,1400"] });
  try {
    for (const job of JOBS) {
      const data = withPhones(JSON.parse(fs.readFileSync(path.join(DIR, job.data), "utf8")));
      for (const p of job.people(data)) {
        const photo = path.join(DIR, "..", "..", "assets", "images", `member-${p.name}.jpg`);
        if (!fs.existsSync(photo)) throw new Error(`사진 없음: ${photo}`);
      }
      const page = await browser.newPage();
      await page.setViewport({ width: job.width, height: job.height, deviceScaleFactor: 1 });
      await page.goto("file:///" + path.join(DIR, job.html).replace(/\\/g, "/"), { waitUntil: "networkidle0" });
      await page.evaluate((d) => window.renderBlock(d), data);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => Promise.all([...document.images].map((img) => img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
      const overflow = await page.evaluate(() => {
        const el = document.querySelector("#block");
        return el.scrollHeight - el.clientHeight;
      });
      if (overflow > 0) throw new Error(`${job.html}: 구역이 ${overflow}px 넘칩니다. CSS 의 크기를 줄이세요.`);
      const file = path.join(OUT, job.out);
      await page.screenshot({ path: file, clip: { x: 0, y: 0, width: job.width, height: job.height } });
      console.log("저장:", file);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
