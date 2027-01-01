// Use temporary synthetic data. Never reuse an operator database or model key.
const { chromium } = require("playwright-core");
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wn-"));
  const env = {
    ...process.env,
    PORT: "8321",
    ORIGIN: "http://127.0.0.1:8321",
    WAYNEXORA_DB: path.join(dir, "test.db"),
    OPENAI_API_KEY: "",
  };
  let srv = spawn("python", ["server.py"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  let browser;
  try {
    await new Promise((ok, no) => {
      srv.stdout.once("data", ok);
      srv.once("exit", () => no(Error("Test server failed to start")));
    });
    browser = await chromium.launch({ channel: "msedge" });
    const errors = [];
    async function open(width) {
      const p = await browser.newPage({ viewport: { width, height: 900 } });
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(6000);
      await p.addInitScript({ path: require.resolve("axe-core/axe.min.js") });
      await p.goto(env.ORIGIN);
      await p.waitForSelector("canvas");
      p.pressButton = (name) =>
        p.getByRole("button", { name, exact: true }).first().click();
      p.joinPilot = async () => {
        await p.pressButton("Get started");
        await p.check("[name=adult]");
        await p.pressButton("Create my space");
        await p.pressButton("I saved it. Continue");
        await p.waitForSelector("textarea");
      };
      return p;
    }
    const p = await open(1440),
      click = p.pressButton;
    async function check(name) {
      const result = await p.evaluate(async () => [
        document.body.scrollWidth - window.innerWidth,
        (await axe.run()).violations.map((x) => x.id),
      ]);
      console.log(name, result);
      assert.deepEqual(result, [0, []]);
    }
    await check("desktop");
    await p.keyboard.press("Tab");
    assert.equal(
      await p.evaluate(() => document.activeElement.textContent),
      "Skip to content",
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await check("mobile");
    await p.joinPilot();
    await check("write");
    await p.fill("[name=title]", "Synthetic");
    await p.fill("textarea", "<img src=x onerror=alert(1)>");
    await click("Save entry");
    await p.waitForSelector("article");
    assert.equal(await p.locator("img").count(), 0);
    await check("mine");
    for (let name of [
      "Experiences",
      "Communities",
      "Find a peer",
      "Chat",
      "Guide",
      "Feedback",
    ]) {
      await click(name);
      await check(name);
    }
    await p.selectOption("[name=vote]", "Yes");
    await click("Save feedback");
    await p.waitForSelector("text=Saved.");
    await click("Find a peer");
    await p.locator("summary").click();
    await p.selectOption("[name=answer]", "Ask what would help");
    await p.check("[name=training]");
    await p.check("[name=opt]");
    await click("Offer support");
    await p.waitForSelector("text=Saved.");
    await click("Communities");
    await click("Join College life");
    await p.waitForSelector("text=Leave College life");
    await click("Write a post");
    await p.fill("[name=title]", "Synthetic");
    await p.fill("textarea", "Example");
    await p.check("[name=consent]");
    p.on("dialog", (d) => d.accept());
    await click("Save entry");
    await p.waitForSelector("text=College life · pending");
    const q = await open(1280);
    q.on("dialog", (d) => d.accept());
    await q.joinPilot();
    await q.pressButton("Find a peer");
    await q.pressButton("Request a chat");
    await q.waitForSelector("text=Waiting for consent");
    await click("Chat");
    await click("Refresh");
    await click("Accept");
    await p.fill("[name=body]", "Hello from test A");
    await click("Send");
    await p.waitForSelector("text=Hello from test A");
    await q.pressButton("Refresh");
    await q.waitForSelector("text=Hello from test A");
    await q.fill("[name=body]", "Reply from test B");
    await q.pressButton("Send");
    await q.waitForSelector("text=Reply from test B");
    await click("Refresh");
    await p.waitForSelector("text=Reply from test B");
    await check("active chat");
    await click("My space");
    const alias = await p.locator("main > p").first().textContent();
    execFileSync("python", ["server.py", "role", alias, "admin"], { env });
    await p.reload();
    await click("Review");
    await check("admin");
    assert.deepEqual(errors, []);
    console.log("Browser scenarios passed");
  } finally {
    await browser?.close();
    srv.kill();
    await new Promise((ok) => {
      if (srv.exitCode !== null || srv.signalCode) ok();
      else srv.once("exit", ok);
    });
    for (const name of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, name));
    fs.rmdirSync(dir);
  }
})();
