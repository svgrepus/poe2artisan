import puppeteer from "puppeteer-core";
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"],
});
const page = await browser.newPage();
const apiCalls = new Set();
page.on("request", r => {
  const u = r.url();
  if (/poe\.ninja.*\/api\//.test(u) || /assets\.poe\.ninja.*\.json/.test(u)) apiCalls.add(u.replace(/https:\/\/[^/]+/,""));
});
try {
  await page.goto("https://poe.ninja/poe2/builds/runesofaldur", { waitUntil: "networkidle2", timeout: 45000 });
} catch(e){ console.log("nav:", e.message.slice(0,60)); }
await browser.close();
console.log("API calls captured:");
for (const u of [...apiCalls].sort()) console.log("  " + u.slice(0,150));
process.exit(0);
