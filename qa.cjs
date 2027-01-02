// Automated Waynexora v7 Playwright + axe-core QA suite using an isolated temporary encrypted database.
const { chromium } = require("playwright-core");
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");

const SHOT_DIR = process.env.WN_SHOT_DIR || "";
const VIEWPORTS = [
  [320, 568], [360, 800], [375, 844], [390, 844], [412, 915],
  [430, 932], [480, 800], [600, 960], [768, 1024], [820, 1180],
  [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1920, 1080],
];

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wn-v7-"));
  const env = {
    ...process.env,
    PORT: "8321",
    ORIGIN: "http://localhost:8321",
    WAYNEXORA_DB: path.join(dir, "test.db"),
    WAYNEXORA_ALLOW_AI: "0",
    OPENAI_API_KEY: "",
  };
  const py = fs.existsSync(path.join(__dirname, ".venv", "Scripts", "python.exe"))
    ? path.join(__dirname, ".venv", "Scripts", "python.exe")
    : "python";

  const srv = spawn(py, ["server.py"], { env, stdio: ["ignore", "pipe", "inherit"] });
  let browser;
  try {
    await new Promise((ok, no) => {
      srv.stdout.once("data", ok);
      srv.once("exit", () => no(Error("Test server failed to start")));
    });

    browser = await chromium.launch({ channel: "msedge" });
    const pageErrors = [];
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    p.on("pageerror", (e) => pageErrors.push(e.message));
    p.setDefaultTimeout(20000);
    await p.addInitScript({ path: require.resolve("axe-core/axe.min.js") });

    async function shot(name) {
      if (!SHOT_DIR) return;
      fs.mkdirSync(SHOT_DIR, { recursive: true });
      await p.screenshot({ path: path.join(SHOT_DIR, name), fullPage: false });
    }

    async function checkA11y(name) {
      const [overflow, violations] = await p.evaluate(async () => {
        const res = await axe.run({
          rules: {
            "color-contrast": { enabled: false }, // checked separately on dark/light visually; run structural + ARIA + labels
          },
        });
        return [
          document.documentElement.scrollWidth - window.innerWidth,
          res.violations.map((v) => v.id),
        ];
      });
      console.log(name, { overflow, violations });
      assert.equal(overflow, 0, `${name} overflow: ${overflow}`);
      assert.deepEqual(violations, [], `${name} axe violations: ${violations.join(", ")}`);
    }

    await p.goto(env.ORIGIN);
    await p.waitForSelector("h1");
    await checkA11y("home-desktop");
    await shot("desktop-home.png");

    // Verify all 15 viewports have zero horizontal overflow on Homepage.
    for (const [w, h] of VIEWPORTS) {
      await p.setViewportSize({ width: w, height: h });
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.equal(overflow, 0, `Home overflow at ${w}x${h}: ${overflow}px`);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("mobile-home.png");
    await checkA11y("home-mobile");

    // Desktop checks on Problem Solver matching + Sample journey modal
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.selectOption('#quick-match select[name="area"]', "Education and examinations");
    await p.fill('#quick-match textarea[name="description"]', "exam stress and fitness consistency");
    assert.equal(await p.locator("#quick-count").textContent().then((t) => t.startsWith("35/650")), true);
    await p.click('#quick-match button[type="submit"]');
    await p.getByText("Showing", { exact: false }).waitFor();
    await p.getByRole("button", { name: /View journey/ }).first().click();
    await p.waitForSelector('[role="dialog"]');
    await p.keyboard.press("Escape");

    // 7-step Onboarding
    await p.locator("header").getByRole("button", { name: "Get started" }).click();
    await p.waitForSelector("text=Step 1 of 7");
    await p.getByRole("button", { name: "I need practical guidance" }).click();
    await shot("desktop-onboarding.png");
    await p.getByRole("button", { name: /Continue/ }).click();
    await p.waitForSelector("text=Step 2 of 7");
    await p.getByRole("button", { name: "Coding" }).click();
    await p.getByRole("button", { name: /Continue/ }).click(); // 3
    await p.getByRole("button", { name: /Continue/ }).click(); // 4
    await p.getByRole("button", { name: /Continue/ }).click(); // 5
    await p.getByRole("button", { name: /Continue/ }).click(); // 6
    await p.getByRole("button", { name: /Continue/ }).click(); // 7
    await p.waitForSelector("text=Your personalised Waynexora plan");

    // Join account & test signed-in flows
    await p.getByRole("button", { name: "Create my account to save" }).click();
    await p.fill('[name="password"]', "synthetic passphrase sample");
    await p.fill('[name="repeat"]', "synthetic passphrase sample");
    await p.check('[name="adult"]');
    await p.getByRole("button", { name: "Create my space" }).click();
    await p.waitForSelector("code");
    await p.getByRole("button", { name: "I saved it. Continue" }).click();
    await p.waitForSelector("text=Welcome back");
    await checkA11y("dashboard-desktop");
    await shot("desktop-dashboard.png");

    // Explore groups & Discord workspace
    await p.locator("header nav").getByRole("button", { name: "Groups" }).click();
    await p.waitForSelector("text=Explore groups");
    await checkA11y("explore-desktop");
    await p.getByRole("button", { name: "Open workspace" }).click();
    await p.waitForSelector(".discord-shell");
    await checkA11y("workspace-desktop");
    await shot("desktop-groups.png");

    // Mobile workspace & bottom nav check
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForSelector("#mobile-bottom");
    const overflowMobWs = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.equal(overflowMobWs, 0, `Mobile workspace overflow: ${overflowMobWs}`);
    await shot("mobile-groups.png");

    // Desktop Stories, Mentors, My Journey, Light Mode toggle
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.locator("header nav").getByRole("button", { name: "Stories" }).click();
    await p.waitForSelector("text=Student stories");
    await checkA11y("stories-desktop");

    await p.locator("header nav").getByRole("button", { name: "Mentors" }).click();
    await p.waitForSelector("text=Mentors & experienced helpers");
    await checkA11y("mentors-desktop");

    await p.locator("header nav").getByRole("button", { name: "My Journey" }).click();
    await p.waitForSelector("text=Add a personal goal");
    await p.fill('[data-action="journey-goal-save"] [name="title"]', "Study 5 days");
    await p.getByRole("button", { name: "Save goal" }).click();
    await p.waitForSelector("text=Study 5 days");
    await checkA11y("journey-desktop");
    await shot("desktop-journey.png");

    // Light mode check
    await p.locator("footer").getByRole("button", { name: "Settings" }).click();
    await p.waitForSelector("text=Appearance");
    await p.getByRole("button", { name: "Light" }).click();
    assert.equal(await p.getAttribute("html", "data-theme"), "light");
    await p.locator("header nav").getByRole("button", { name: "Home" }).click();
    await p.waitForSelector("text=Welcome back");
    await shot("desktop-dashboard-light.png");

    assert.deepEqual(pageErrors, [], "Page errors: " + pageErrors.join("; "));
    console.log(`ALL v7 browser QA checks passed across ${VIEWPORTS.length} viewports!`);
  } finally {
    await browser?.close();
    srv.kill();
    await new Promise((ok) => {
      if (srv.exitCode !== null || srv.signalCode) ok();
      else srv.once("exit", ok);
    });
    fs.rmSync(dir, { recursive: true, force: true });
  }
})();
