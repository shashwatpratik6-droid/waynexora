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
    ORIGIN: "http://localhost:8321",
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
      p.setDefaultTimeout(18000);
      await p.addInitScript({ path: require.resolve("axe-core/axe.min.js") });
      await p.goto(env.ORIGIN);
      await p.waitForSelector("canvas");
      p.pressButton = async (name) => {
        const button = p.getByRole("button", { name, exact: true }).first();
        if (
          !(await button.isVisible()) &&
          (await p.locator("#menu-toggle").isVisible()) &&
          (await p
            .locator("#navigation")
            .getByRole("button", { name, exact: true, includeHidden: true })
            .count())
        ) {
          await p.locator("#menu-toggle").click();
        }
        await button.click();
      };
      p.joinPilot = async () => {
        await p.pressButton("Get started");
        await p.fill("[name=password]", "synthetic passphrase sample");
        await p.fill("[name=repeat]", "synthetic passphrase sample");
        await p.check("[name=adult]");
        await p.pressButton("Create my space");
        p.recovery = await p.locator("code").textContent();
        await p.pressButton("I saved it. Continue");
        await p.waitForSelector("textarea");
      };
      return p;
    }
    const p = await open(1440),
      click = p.pressButton;
    const sizes = [
      [320, 568],
      [360, 800],
      [390, 844],
      [430, 932],
      [568, 320],
      [700, 720],
      [701, 760],
      [768, 1024],
      [844, 390],
      [951, 768],
      [1100, 800],
      [1440, 900],
    ];
    async function layout(name) {
      const initial = p.viewportSize();
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height });
        const errors = await p.evaluate(() => {
          const issues = [];
          if (document.documentElement.scrollWidth > innerWidth)
            issues.push("page overflow");
          for (const el of document.querySelectorAll(
            "button,summary,input,select,textarea,code,article,form,.log,h1,h2",
          )) {
            if (!el.getClientRects().length) continue;
            const r = el.getBoundingClientRect();
            if (r.x < -1 || r.right > innerWidth + 1)
              issues.push(el.tagName + " outside viewport");
            if (el.matches("button,summary") && r.height < 44)
              issues.push(el.textContent + " small tap target");
            if (
              el.matches("input,textarea,select") &&
              parseFloat(getComputedStyle(el).fontSize) < 16
            )
              issues.push("small control text");
            if (
              el.matches("h1,h2,button,form,article,code,.log") &&
              el.scrollWidth > el.clientWidth + 1
            )
              issues.push(el.tagName + " clipped");
          }
          return issues;
        });
        assert.deepEqual(
          errors,
          [],
          name + " at " + width + "px: " + errors.join(", "),
        );
      }
      await p.setViewportSize(initial);
    }
    async function check(name) {
      const result = await p.evaluate(async () => [
        document.body.scrollWidth - window.innerWidth,
        (await axe.run()).violations.map((x) => x.id),
      ]);
      console.log(name, result);
      assert.deepEqual(result, [0, []]);
      if (!["desktop", "menu", "passkey"].includes(name)) await layout(name);
    }
    await check("desktop");
    await p.keyboard.press("Tab");
    assert.equal(
      await p.evaluate(() => document.activeElement.textContent),
      "Skip to content",
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await check("mobile");
    const phone = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      viewport: { width: 320, height: 568 },
    });
    await phone.goto(env.ORIGIN);
    await phone.locator("#menu-toggle").tap();
    await phone.locator("nav [data-to=join]").tap();
    await phone.locator("[name=password]").fill("synthetic passphrase sample");
    await phone.locator("summary").tap();
    await phone.getByText("Listen first", { exact: false }).waitFor();
    assert.equal(
      await phone.locator("[name=password]").inputValue(),
      "synthetic passphrase sample",
    );
    assert.equal(
      await phone.evaluate(() => document.documentElement.scrollWidth),
      320,
    );
    await phone.close();
    await click("Menu");
    await check("menu");
    assert.equal(
      await p.locator("#menu-toggle").getAttribute("aria-expanded"),
      "true",
    );
    await p.keyboard.press("Escape");
    assert.equal(
      await p.evaluate(() => document.activeElement.id),
      "menu-toggle",
    );
    for (const name of [
      "How it works",
      "Privacy",
      "Guidelines",
      "Urgent help",
    ]) {
      await click(name);
      await check(name);
    }
    await click("Waynexora");
    await p.joinPilot();
    await check("write");
    const permissions = p.locator(".permissions");
    assert.equal(await permissions.isVisible(), false);
    await p.selectOption("[name=visibility]", "community");
    await p.check("[name=consent]");
    await p.selectOption("[name=visibility]", "private");
    assert.equal(await p.isChecked("[name=consent]"), false);
    assert.equal(await permissions.isVisible(), false);
    await p.fill("[name=title]", "Synthetic");
    await p.fill("textarea", "<img src=x onerror=alert(1)>");
    await click("Save entry");
    await p.waitForSelector("article");
    assert.equal(await p.locator("img").count(), 0);
    await check("mine");
    await click("Menu");
    await p.locator("nav [data-to=book]").click();
    await click("Share an experience");
    await p.selectOption("[name=visibility]", "community");
    await check("story");
    await click("My space");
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
    await click("My space");
    const helperAlias = await p.locator("main > p").first().textContent();
    execFileSync(
      "python",
      [
        "server.py",
        "helper",
        "approve",
        helperAlias,
        "--adult-and-training-verified",
      ],
      { env },
    );
    await p.reload();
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
    await p.waitForSelector("text=College life · Under review");
    const q = await open(1280);
    q.on("dialog", (d) => d.accept());
    await q.joinPilot();
    await click("Chat");
    await p.waitForSelector("text=Live updates on");
    await q.pressButton("Find a peer");
    await q.pressButton("Request a chat");
    await q.waitForSelector("text=Waiting for your peer to accept");
    await click("Accept");
    await q.waitForSelector("textarea");
    await q.fill("textarea", "draft text");
    await p.fill("[name=body]", "Hello from test A");
    await click("Send");
    await p.waitForSelector("text=Hello from test A");
    await q.waitForSelector("text=Hello from test A");
    assert.equal(await q.inputValue("textarea"), "draft text");
    await q.fill("[name=body]", "Reply from test B");
    await q.pressButton("Send");
    await q.waitForSelector("text=Reply from test B");
    await p.waitForSelector("text=Reply from test B");
    await check("active chat");
    const longMessage = "w".repeat(180);
    await q.fill("[name=body]", longMessage);
    await q.pressButton("Send");
    await p.getByText(longMessage).waitFor();
    await layout("unbroken chat message");
    await q.pressButton("Block");
    await p.waitForSelector("text=No open chats.");
    for (let i = 1; i <= 11; i++) {
      await q.pressButton("Communities");
      await q.pressButton("Write a post");
      await q.fill("[name=title]", "Queue fixture " + i);
      await q.fill("textarea", "Example for review");
      await q.check("[name=consent]");
      await q.pressButton("Save entry");
      await q
        .getByText("Queue fixture " + i, { exact: true })
        .first()
        .waitFor();
    }
    await click("Sign out");
    await p.waitForSelector("canvas");
    await click("Sign in");
    await check("login");
    await click("Recover account");
    await check("recovery");
    await p.fill("[name=recovery]", p.recovery);
    await p.fill("[name=password]", "new synthetic passphrase");
    await p.fill("[name=repeat]", "new synthetic passphrase");
    await click("Reset passphrase");
    await p.waitForSelector("code");
    assert.notEqual(await p.locator("code").textContent(), p.recovery);
    await check("recovery code");
    await click("I saved it. Continue");
    await check("security");
    await p.getByText("Enable two-step sign-in").click();
    await p
      .locator("[data-action=enroll] [name=current]")
      .fill("new synthetic passphrase");
    await click("Set up authenticator");
    const seed = await p.locator("code").textContent();
    const otp = execFileSync(
      "python",
      [
        "-c",
        "import pyotp,sys,time;print(pyotp.TOTP(sys.stdin.read()).at(time.time()-30))",
      ],
      { input: seed, env },
    )
      .toString()
      .trim();
    await p.fill("[name=otp]", otp);
    await click("Verify and enable");
    await p.waitForSelector("text=Two-step sign-in is enabled");
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    await p.getByText("Add a review passkey").click();
    const reg = p.locator("[data-action=register-begin]");
    await reg.locator("[name=current]").fill("new synthetic passphrase");
    await reg
      .locator("[name=otp]")
      .fill(
        execFileSync(
          "python",
          ["-c", "import pyotp,sys;print(pyotp.TOTP(sys.stdin.read()).now())"],
          { input: seed, env },
        )
          .toString()
          .trim(),
      );
    await check("passkey");
    await click("Register passkey");
    await p.waitForSelector("text=Review passkey registered.");

    await click("My space");
    const alias = await p.locator("main > p").first().textContent();
    execFileSync("python", ["server.py", "role", alias, "admin"], { env });
    await p.reload();
    await p.waitForSelector("canvas");
    await click("Sign in");
    await p.fill("[name=alias]", alias);
    await p.fill("[name=password]", "new synthetic passphrase");
    const fresh = execFileSync(
      "python",
      [
        "-c",
        "import pyotp,sys,time;print(pyotp.TOTP(sys.stdin.read()).at(time.time()+30))",
      ],
      { input: seed, env },
    )
      .toString()
      .trim();
    await p.fill("[name=otp]", fresh);
    await click("Continue");
    await p.getByRole("button", { name: "Review", exact: true }).waitFor();
    const state = async () =>
      (await p.request.get(env.ORIGIN + "/api/state")).json();
    const signed = await state();
    assert.equal(signed.me.staff_verified, false);
    await click("Review");
    await p.waitForSelector("text=Review queue");
    const verified = await state();
    assert.equal(verified.me.staff_verified, true);
    assert.notEqual(verified.binding, signed.binding);
    await check("admin");
    await click("Next review page");
    await p.getByText("Queue fixture 11", { exact: true }).first().waitFor();
    await check("second review page");
    await click("Previous review page");
    await p.getByText("Queue fixture 1", { exact: true }).first().waitFor();
    await click("Approve");
    await p.waitForSelector("text=Saved.");
    assert.equal(
      await p.getByText("Queue fixture 1", { exact: true }).count(),
      0,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Browser scenarios passed across " + sizes.length + " viewport sizes",
    );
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
