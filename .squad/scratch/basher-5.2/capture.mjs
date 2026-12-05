import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = __dirname;
const BASE = process.env.WEB_BASE ?? "http://localhost:3003";
const SHOW_ID = process.env.SHOW_ID ?? "c866f626-05fa-4bb0-860c-380595317d9e";

const shots = [
  { name: "home-1440", path: "/", width: 1440, height: 2200 },
  { name: "home-390", path: "/", width: 390, height: 2800 },
  { name: "theater-1440", path: `/shows/${SHOW_ID}`, width: 1440, height: 2200 },
  { name: "theater-390", path: `/shows/${SHOW_ID}`, width: 390, height: 2800 },
  { name: "checkout-1440", path: `/checkout/${SHOW_ID}`, width: 1440, height: 1800 },
  { name: "checkout-390", path: `/checkout/${SHOW_ID}`, width: 390, height: 2400 },
];

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = [];

for (const shot of shots) {
  const context = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const url = `${BASE}${shot.path}`;
  console.log(`Capturing ${shot.name} @ ${shot.width}x${shot.height} → ${url}`);
  const response = await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(1500);
  // Full page so below-fold sections are visible for section-order review
  const file = join(OUT, `${shot.name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  const box = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    scrollHeight: document.documentElement.scrollHeight,
  }));
  results.push({
    name: shot.name,
    status: response?.status() ?? null,
    claimedViewport: `${shot.width}x${shot.height}`,
    actualInner: `${box.innerWidth}x${box.innerHeight}`,
    scrollHeight: box.scrollHeight,
    file,
  });
  await context.close();
}

await browser.close();
console.log(JSON.stringify(results, null, 2));
