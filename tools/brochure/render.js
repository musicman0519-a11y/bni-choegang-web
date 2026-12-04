// 브로슈어 4쪽 피처 발표 구역을 원본과 같은 픽셀 크기(2382×1390)의 PNG 로 찍는다.
// 실행: node tools/brochure/render.js  → tools/brochure/out/feature-block.png
const path = require("path");
const fs = require("fs");
const puppeteer = require("puppeteer-core");

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = __dirname;
const OUT = path.join(DIR, "out");
const WIDTH = 2382, HEIGHT = 1390;

(async () => {
  const data = JSON.parse(fs.readFileSync(path.join(DIR, "feature-data.json"), "utf8"));
  for (const p of data.presenters) {
    const photo = path.join(DIR, "..", "..", "assets", "images", `member-${p.name}.jpg`);
    if (!fs.existsSync(photo)) throw new Error(`사진 없음: ${photo}`);
  }
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [`--window-size=${WIDTH},${HEIGHT}`] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
    await page.goto("file:///" + path.join(DIR, "feature-block.html").replace(/\\/g, "/"), { waitUntil: "networkidle0" });
    await page.evaluate((d) => window.renderBlock(d), data);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
    const overflow = await page.evaluate(() => {
      const el = document.querySelector("#block");
      return el.scrollHeight - el.clientHeight;
    });
    if (overflow > 0) throw new Error(`구역이 ${overflow}px 넘칩니다. feature-block.css 의 크기를 줄이세요.`);
    const file = path.join(OUT, "feature-block.png");
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
    console.log("저장:", file);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
