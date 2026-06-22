import puppeteer from "puppeteer-core";
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 2000 });
try { await page.goto("https://poe.ninja/poe2/builds/runesofaldur", { waitUntil: "networkidle2", timeout: 50000 }); } catch(e){ console.log("nav:", e.message.slice(0,50)); }
await new Promise(r=>setTimeout(r,3000));
// Dump visible text lines that contain a % (usage stats) and look like item/skill names
const data = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll("a, span, div").forEach(el => {
    const t = (el.innerText||"").trim();
    if (t && t.length < 60 && /\d{1,3}(\.\d)?%/.test(t) && el.children.length <= 2) out.push(t.replace(/\s+/g,' '));
  });
  return [...new Set(out)].slice(0, 80);
});
console.log("=== rendered usage stats (name + %) ===");
for (const d of data) console.log("  " + d);
await browser.close(); process.exit(0);
