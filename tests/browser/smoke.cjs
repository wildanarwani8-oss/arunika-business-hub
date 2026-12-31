const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");

(async () => {
  const server = spawn("python", ["-m", "http.server", "4173", "--bind", "127.0.0.1"], {
    stdio: "ignore",
    cwd: process.cwd()
  });
  let browser;
  try {
    await new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const check = async () => {
        try {
          const response = await fetch("http://127.0.0.1:4173");
          if (response.ok) return resolve();
        } catch {}
        if (Date.now() > deadline) return reject(new Error("Static server tidak siap"));
        setTimeout(check, 200);
      };
      check();
    });

    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4173", { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Pusat Bisnis ARUNIKA" }).waitFor();

    await page.locator('[data-tab="peluang"]').click();
    await page.locator("#title").fill("Uji Browser Otomatis");
    await page.locator("#revenue").fill("1500000");
    await page.locator("#cost").fill("500000");
    await page.getByRole("button", { name: "Simpan peluang" }).click();
    await page.locator("#opportunities").getByText("Uji Browser Otomatis", { exact: true }).waitFor();

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator('[data-tab="peluang"]').click();
    await page.locator("#opportunities").getByText("Uji Browser Otomatis", { exact: true }).waitFor();

    await page.locator('[data-tab="ringkasan"]').click();
    await page.getByRole("heading", { name: "Opportunity Pipeline" }).waitFor();
    assert.equal(await page.locator("#opportunities").count(), 1);
    await page.locator('[data-tab="keputusan"]').click();
    await page.locator('#keputusan [data-founder-action="approve"]').click();
    await page.locator('[data-tab="ringkasan"]').click();
    await page.locator('#followUps [data-followup-action="start"]').click();
    await page.locator('#followUps [data-followup-action="complete"]').click();
    await page.locator("#recommendations").getByText("Tidak ada peluang aktif yang perlu direkomendasikan saat ini.").waitFor();
    assert.equal(await page.locator("#recommendations").getByText("Uji Browser Otomatis", { exact: true }).count(), 0);
    await page.locator('[data-tab="peluang"]').click();
    const realization = page.locator('#opportunities [data-realization-card]');
    await realization.locator('[data-actual-revenue]').fill("1200000");
    await realization.locator('[data-actual-cost]').fill("400000");
    await realization.getByRole("button", { name: "Simpan realisasi" }).click();
    const realizationSummary = await page.locator("#realizationMetrics").innerText();
    assert.match(realizationSummary, /1\.200\.000/);
    assert.match(realizationSummary, /400\.000/);
    assert.match(realizationSummary, /800\.000/);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator('[data-tab="peluang"]').click();
    const persistedRealization = page.locator('#opportunities [data-realization-card]');
    assert.equal(await persistedRealization.locator('[data-actual-revenue]').inputValue(), "1200000");
    assert.equal(await persistedRealization.locator('[data-actual-cost]').inputValue(), "400000");
    console.log("PASS: aplikasi mobile, persistensi, navigasi, siklus peluang hingga selesai, pencatatan realisasi, perhitungan surplus aktual, dan persistensi realisasi.");
    await context.close();
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
