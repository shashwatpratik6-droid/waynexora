"use strict";
const $ = (s) => document.querySelector(s),
  main = $("main");
let S,
  page = "home",
  next = "write",
  edit = {},
  topic = "College life",
  goal = "Just listen",
  query = "",
  result = null;
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const paths = {
  write: "M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4 M13 20h8",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  people:
    "M15 21v-2a6 5 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q6 3 0 7M18 15q4 1 4 6",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 15v2",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  spark: "M12 2Q13 11 22 12 13 13 12 22 11 13 2 12 11 11 12 2",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  paths[k] +
  '"/></svg>';
const b = (label, to, cls = "quiet", id = "") =>
  '<button type="button" class="' +
  cls +
  '" data-to="' +
  to +
  '" data-id="' +
  id +
  '">' +
  label +
  "</button>";
const link = (label, to) => b(label, to, page === to ? "active" : "quiet");
const field = (label, name, value = "", max = 100, required = true) =>
  "<label>" +
  label +
  (max > 100
    ? '<textarea name="' +
      name +
      '" maxlength="' +
      max +
      '" ' +
      (required ? "required" : "") +
      ">" +
      esc(value) +
      "</textarea>"
    : '<input name="' +
      name +
      '" maxlength="' +
      max +
      '" value="' +
      esc(value) +
      '" ' +
      (required ? "required" : "") +
      ">") +
  "</label>";
const check = (label, name, required = false, on = false) =>
  '<label class="check"><input type="checkbox" name="' +
  name +
  '" ' +
  (required ? "required " : "") +
  (on ? " checked" : "") +
  ">" +
  label +
  "</label>";
const select = (label, name, list, val) =>
  "<label>" +
  label +
  '<select name="' +
  name +
  '">' +
  list
    .map(
      (x) =>
        "<option " + (x === val ? "selected" : "") + ">" + esc(x) + "</option>",
    )
    .join("") +
  "</select></label>";
const form = (a, html, label, id = "") =>
  '<form data-action="' +
  a +
  '" data-id="' +
  id +
  '">' +
  html +
  '<button class="primary">' +
  label +
  "</button></form>";
const prefs = (t = topic, g = goal) =>
  '<div class="row">' +
  select("Topic", "topic", S.topics, t) +
  select("What support would help?", "goal", S.goals, g) +
  "</div>";
const title = (t, p = "") => "<h1>" + t + "</h1><p>" + p + "</p>";
const privacy =
  "Leave out names, contact details, links and anything that could identify someone.";
const help = () =>
  '<aside aria-label="Urgent help">In immediate danger in India? Call <a href="tel:112">112</a>.' +
  (S.line
    ? ' For mental health support, call Tele-MANAS at <a href="tel:14416">14416</a>.'
    : "") +
  " Elsewhere, contact local emergency services. This pilot is not monitored live. A response is never guaranteed.</aside>";
function home() {
  return (
    '<section class="hero"><canvas aria-hidden="true"></canvas><div class="copy"><small>' +
    icon("spark") +
    ' STUDENT PEER SUPPORT</small><h1>Real people.<br>Shared experience.<br><em>A way forward.</em></h1><p>Talk to students who’ve been through something similar. Share at your own pace, without using your real name.</p><div class="actions">' +
    b("Get started " + icon("arrow"), "write", "primary") +
    b("How it works", "how", "outline") +
    '</div><div class="note">' +
    icon("lock") +
    ' Private by default &nbsp; · &nbsp; 18+ student pilot</div></div></section><section class="cards">' +
    [
      [
        "write",
        "Express yourself",
        "Put your thoughts into words in a private space.",
      ],
      [
        "book",
        "Read experiences",
        "Explore what helped other students through tough times.",
      ],
      [
        "people",
        "Find a peer",
        "Connect with someone who understands your situation.",
      ],
    ]
      .map(([k, t, p]) =>
        b(
          "<span>" +
            icon(k) +
            "</span>" +
            icon("arrow") +
            "<strong>" +
            t +
            "</strong><span>" +
            p +
            "</span>",
          k,
          "card",
        ),
      )
      .join("") +
    "</section>"
  );
}
const storyFields = {
  helped: "What helped?",
  unhelpful: "What didn’t help?",
  lesson: "What did you learn?",
  boundaries: "What boundaries matter to you?",
};
function writer() {
  let e = edit,
    x = JSON.parse(e.extra || "{}"),
    story = e.kind === "story",
    reply = e.kind === "reply";
  return (
    title(
      story
        ? "Share an experience"
        : reply
          ? "Reply to the group"
          : "Express yourself",
      privacy,
    ) +
    form(
      "entry",
      (reply ? "" : prefs(e.topic, e.goal) + field("Title", "title", e.title)) +
        field(
          story ? "What happened?" : "What’s on your mind?",
          "body",
          e.body,
          2000,
        ) +
        (story
          ? Object.entries(storyFields)
              .map(([k, l]) => field(l, k, x[k], 600))
              .join("")
          : "") +
        (reply
          ? ""
          : field(
              "Institution (optional, always private)",
              "campus",
              e.campus,
              80,
              false,
            ) +
            select(
              "Who can see this?",
              "visibility",
              ["private", "community"],
              e.visibility,
            )) +
        "<p>Review your words before submitting. Deleting a discussion also deletes its replies. Community posts go to moderators first. Editing a post removes it from view until reviewed again.</p>" +
        check(
          "I agree to share this with the community under my alias. Required for community posts only.",
          "consent",
          reply,
        ) +
        (story
          ? check(
              "Allow my “What helped” excerpt to be sent to OpenAI for the guide after approval.",
              "ai",
            )
          : ""),
      "Save " + (story ? "experience" : reply ? "reply" : "entry"),
      e.id,
    )
  );
}
function body(e) {
  return (
    "<small>" +
    esc(e.topic) +
    " · " +
    esc(e.status || e.alias) +
    "</small><h2>" +
    esc(e.title) +
    "</h2><p>" +
    esc(e.body) +
    "</p>" +
    Object.entries(JSON.parse(e.extra || "{}"))
      .map(
        ([k, v]) =>
          "<strong>" + storyFields[k] + "</strong><p>" + esc(v) + "</p>",
      )
      .join("")
  );
}
const secret = (label, name, auto = "current-password") =>
  "<label>" +
  label +
  '<input required type="password" autocomplete="' +
  auto +
  '" maxlength="128" name="' +
  name +
  '"></label>';
const newPass = () =>
  secret("New passphrase • 15 to 128 characters", "password", "new-password") +
  secret("Repeat passphrase", "repeat", "new-password");
const otp = (required) =>
  "<label>Authenticator code" +
  (required ? "" : " (if enabled)") +
  '<input name="otp" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" ' +
  (required ? "required" : "") +
  "></label>";
const reauth = () =>
  secret(
    S.me.legacy ? "Original sign-in key" : "Current passphrase",
    "current",
  ) + (S.me.mfa ? otp(true) : "");
function security() {
  let me = S.me;
  const control = (label, action, fields, button) =>
    "<details><summary>" +
    label +
    "</summary>" +
    form(action, reauth() + fields, button) +
    "</details>";
  return (
    title(
      "Account security",
      esc(me.alias) +
        " · " +
        me.sessions +
        " active session" +
        (me.sessions === 1 ? "" : "s") +
        ". Inactive sessions close after " +
        (me.role === "member" ? "30" : "15") +
        " minutes. Security changes close your other sessions. Use a fresh authenticator code for each change.",
    ) +
    (me.legacy
      ? empty(
          "Set a passphrase to replace your old key and create a recovery code.",
        )
      : "") +
    control(
      me.legacy ? "Set a passphrase" : "Change passphrase",
      "change",
      newPass(),
      "Save passphrase",
    ) +
    (me.legacy
      ? ""
      : (me.mfa
          ? empty(
              "Two-step sign-in is enabled. Keep your authenticator backed up.",
            ) +
            (me.passkey
              ? empty("Review passkey registered.")
              : me.role !== "member"
                ? empty(
                    "Ask the operator to reset your staff role before enrolling a passkey.",
                  )
                : control(
                    "Add a review passkey",
                    "register-begin",
                    "<p>For prospective moderators and admins only. Use a fresh authenticator code and confirm on your device.</p>",
                    "Register passkey",
                  ))
          : control(
              "Enable two-step sign-in",
              "enroll",
              "<p>Use a time-based authenticator app. Required for moderators and admins.</p>",
              "Set up authenticator",
            )) +
        control(
          "Replace recovery code",
          "rotate",
          "<p>Your old recovery code will stop working.</p>",
          "Create replacement",
        )) +
    control("Sign out other sessions", "revoke", "", "Sign out others") +
    "<article><h2>Recent activity</h2>" +
    S.security
      .map((x) => "<p>" + esc(x.event) + " · " + esc(x.at) + " UTC</p>")
      .join("") +
    "</article>" +
    b("Delete account", "remove", "outline")
  );
}
let events = null,
  connection = "Connecting…";
function closeEvents() {
  if (events) events.close();
  events = null;
  connection = "Connecting…";
}
function setConnection(label) {
  connection = label;
  if ($("#connection")) $("#connection").textContent = label;
}
function sync() {
  if (!S.me) {
    closeEvents();
    return;
  }
  if (events) return;
  if (!window.EventSource) {
    setConnection("Live updates unavailable. Use Refresh.");
    return;
  }
  const stream = (events = new EventSource("/api/live"));
  stream.onopen = () => setConnection("Live updates on");
  stream.onerror = () =>
    setConnection(
      stream.readyState === 2 ? "Disconnected. Use Refresh." : "Reconnecting…",
    );
  stream.onmessage = (event) => {
    if (stream !== events) return;
    let data = JSON.parse(event.data);
    if (
      data.expired ||
      data.alias !== S.me.alias ||
      data.suspended !== !!S.me.suspended ||
      data.role !== S.me.role
    ) {
      closeEvents();
      location.reload();
      return;
    }
    if (page === "review" && !data.staff_verified) lockReview();
    if (
      S.me.suspended ||
      JSON.stringify(data.requests) === JSON.stringify(S.requests)
    )
      return;
    updateChats(data.requests);
  };
}
function updateChats(requests) {
  const previous = S.requests;
  S.requests = requests;
  if (page !== "chat") {
    const tab = $("[data-to=chat]");
    if (tab) {
      tab.classList.add("updated");
      tab.title = "Chat activity";
    }
    return;
  }
  const section = $("#threads");
  if (!section) return;
  if (!requests.length) {
    section.innerHTML = threads();
    return;
  }
  section.querySelectorAll(":scope > article").forEach((n) => {
    if (!requests.some((r) => "thread" + r.id === n.id)) n.remove();
  });
  for (let r of requests) {
    let card = $("#thread" + r.id);
    let before = previous.find((x) => x.id === r.id);
    if (!card) section.insertAdjacentHTML("beforeend", thread(r));
    else if (before?.status !== r.status || before?.paused !== r.paused)
      card.outerHTML = thread(r);
    else if (r.status === "accepted") {
      let log = card.querySelector(".log"),
        near = log.scrollHeight - log.scrollTop - log.clientHeight < 70;
      let last = before.messages.at(-1)?.id || 0;
      if (r.more && r.messages[0]?.id > last) {
        log.innerHTML = "";
        if (!card.querySelector("[data-to=older]"))
          log.insertAdjacentHTML(
            "beforebegin",
            b("Earlier messages", "older", "outline", r.id),
          );
      }
      for (let m of r.messages)
        if (m.id > last) log.insertAdjacentHTML("beforeend", bubble(m));
      if (near) log.scrollTop = log.scrollHeight;
    }
  }
}
function bubble(m) {
  let mine = m.alias === S.me.alias;
  return (
    '<div data-mid="' +
    m.id +
    '" class="bubble ' +
    (mine ? "own" : "") +
    '"><strong>' +
    esc(mine ? "You" : m.alias) +
    "</strong><p>" +
    esc(m.body) +
    "</p><time>" +
    esc(m.created) +
    " UTC</time>" +
    (mine ? "" : b("Report", "flag", "quiet", m.id)) +
    "</div>"
  );
}
function thread(r) {
  return (
    '<article id="thread' +
    r.id +
    '"><h2>' +
    esc(r.alias) +
    "</h2><p>" +
    esc(r.topic) +
    " · " +
    esc(r.goal) +
    "</p>" +
    (r.status === "pending"
      ? r.paused
        ? empty("This request is paused pending helper approval.")
        : r.outgoing
          ? "<p>Waiting for consent</p>"
          : b("Accept", "accepted", "primary", r.id) +
            b("Decline", "declined", "outline", r.id)
      : (r.more ? b("Earlier messages", "older", "outline", r.id) : "") +
        '<div class="log" role="log" aria-label="Messages with ' +
        esc(r.alias) +
        '" tabindex="0">' +
        r.messages.map(bubble).join("") +
        "</div>" +
        (r.paused
          ? empty("Messaging is paused pending helper approval.")
          : form(
              "message",
              field("Message", "body", "", 1000),
              "Send",
              r.id,
            ))) +
    b("Withdraw", "closed", "quiet", r.id) +
    b("Block", "block", "quiet", r.id) +
    "</article>"
  );
}
function threads() {
  return (
    S.requests.map(thread).join("") ||
    empty("No open chats. Both peers must agree before messaging.")
  );
}
function chat() {
  return (
    title(
      "My chats",
      "Closing or blocking ends contact permanently for this pilot. " + privacy,
    ) +
    '<div class="row"><span id="connection" role="status">' +
    esc(connection) +
    "</span>" +
    b("Refresh", "refresh", "outline") +
    '</div><div id="threads">' +
    threads() +
    "</div>" +
    help()
  );
}
// Only explicit interaction refreshes the server-side idle clock.
let lastActivity = 0;
async function recordActivity(event) {
  if (
    !event.isTrusted ||
    !S?.me ||
    document.hidden ||
    Date.now() - lastActivity < 60000
  )
    return;
  lastActivity = Date.now();
  const account = S;
  try {
    await api("activity", {});
  } catch {
    if (S !== account) return;
    try {
      const current = await api("state");
      if (S === account && current.binding !== account.binding)
        location.reload();
    } catch {
      notice("Connection lost. Check your session before saving.");
    }
  }
}
for (const type of ["pointerdown", "keydown", "wheel"])
  document.addEventListener(type, recordActivity, { passive: true });
window.addEventListener("pagehide", () => {
  closeEvents();
  main.replaceChildren();
  result = null;
  edit = {};
  S = null;
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
function screen() {
  switch (page) {
    case "home":
      return home();
    case "join":
      return (
        title(
          "Your own space",
          "We’ll make a public alias for you. No email or real name needed. Use fictional details for this pilot.",
        ) +
        form(
          "join",
          newPass() +
            check(
              "I’m 18 or older and agree to the community guidelines.",
              "adult",
              true,
            ) +
            b("Read guidelines", "rules"),
          "Create my space",
        ) +
        b("Already joined? Sign in", "login")
      );
    case "login":
      return (
        title(
          "Welcome back",
          "Use your Peer alias and passphrase. If you enabled an authenticator, enter a fresh code each time.",
        ) +
        form(
          "login",
          '<label>Peer alias<input name="alias" autocomplete="username" required maxlength="40"></label>' +
            secret("Passphrase", "password") +
            otp(false),
          "Continue",
        ) +
        b("Recover account", "recover", "outline") +
        b("Use an older sign-in key", "legacy")
      );
    case "legacy":
      return (
        title(
          "Sign in with a legacy key",
          "After signing in, set a passphrase in Account security to get a recovery code.",
        ) + form("login", secret("Private sign-in key", "key"), "Continue")
      );
    case "recover":
      return (
        title(
          "Recover your account",
          "Use the recovery code you saved when you joined. All previous sessions will close and you’ll get a new recovery code. If you enabled an authenticator you also need its current code.",
        ) +
        form(
          "recover",
          secret("One-time recovery code", "recovery", "off") +
            otp(false) +
            newPass(),
          "Reset passphrase",
        ) +
        b("Back to sign in", "login")
      );
    case "key":
      return (
        title(
          "Save your recovery code",
          "Keep your alias with your passphrase. Store the recovery code separately, somewhere safe offline. It works once and is shown only here.",
        ) +
        "<article><h2>" +
        esc(S.me.alias) +
        "</h2><code>" +
        esc(result.recovery) +
        "</code><p>Never send this code to anyone. We can’t replace it if you also lose access to your account.</p></article>" +
        b("I saved it. Continue", "continue", "primary")
      );
    case "pair":
      return (
        title(
          "Connect an authenticator",
          "Add a time-based account in your authenticator app. Enter this setup key manually and save a secure backup. This setup expires in ten minutes. You’ll need your authenticator even for account recovery.",
        ) +
        "<code>" +
        esc(result.seed) +
        "</code>" +
        form("activate", otp(true), "Verify and enable")
      );
    case "security":
      return security();
    case "remove":
      return (
        title(
          "Delete this account",
          "This permanently removes your entries and conversations. Other people’s replies to your posts will also be removed.",
        ) +
        form(
          "delete-account",
          reauth() +
            check("I understand this cannot be undone.", "confirm", true),
          "Delete permanently",
        )
      );
    case "write":
      return writer();
    case "mine":
      return (
        title("My space", esc(S.me.alias)) +
        (S.checkin
          ? form(
              "checkin",
              select(
                "One-week check-in • Has anything you tried here helped?",
                "answer",
                ["Skip", "Yes", "No", "Not sure"],
              ),
              "Finish check-in",
            )
          : "") +
        b("New entry", "write", "primary") +
        b("Account security", "security", "outline") +
        (S.me.legacy
          ? empty(
              "Upgrade your old key in Account security to set up recovery.",
            )
          : "") +
        (S.mine
          .map(
            (e) =>
              "<article>" +
              body(e) +
              b("Edit", "edit", "outline", e.id) +
              b("Delete", "delete-entry", "quiet", e.id) +
              "</article>",
          )
          .join("") || "<p>Your private entries will appear here.</p>") +
        account()
      );
    case "how":
      return (
        title(
          "How it works",
          "Create a private space with a generated alias. Write privately or send a post for review. Choose a topic and the kind of support you want. A peer must accept before either of you can send messages. This adult pilot is for testing with fictional details. It is not a clinical or emergency service.",
        ) + b("Get started", "write", "primary")
      );
    case "privacy":
      return title(
        "Privacy",
        "Your alias hides your name from peers. It does not make you untraceable. Local operators can access stored data. Private entries and campus details stay out of community feeds and AI requests. Reported messages can be reviewed. Activity counts use a browser cookie and account events. Closed chat messages are cleared after 30 days. Delete your account in My space. Backups may persist up to 30 days under the pilot policy.",
      );
    case "rules":
      return title(
        "Community guidelines",
        privacy +
          " Listen first. Ask before giving suggestions. Respect boundaries and keep shared stories confidential. No harassment, graphic content, medical instructions or requests to meet off-platform. Report concerns and block unwanted contact. Moderators can reject posts or suspend accounts. Appeal in My space.",
      );
    default:
      return more();
  }
}
function render() {
  let u = S.me;
  $("header").innerHTML =
    b("<i></i>Waynexora", "home", "logo") +
    "<nav>" +
    (u ? link("Write", "write") : link("How it works", "how")) +
    link("Experiences", "book") +
    link("Find a peer", "people") +
    link("Communities", "groups") +
    (u ? link("Chat", "chat") + link("Guide", "guide") : "") +
    "</nav><div>" +
    (u
      ? b("My space", "mine", "outline")
      : b("Sign in", "login") + b("Join pilot", "join", "primary")) +
    "</div>";
  $("footer").innerHTML =
    b("Privacy", "privacy") +
    b("Guidelines", "rules") +
    b("Urgent help", "help") +
    (u
      ? b("Feedback", "feedback") +
        b("Sign out", "logout") +
        (u.role !== "member" && u.mfa ? b("Review", "review") : "")
      : "");
  main.className = page === "home" ? "" : "inner";
  main.innerHTML =
    u?.suspended &&
    !["security", "key", "remove", "pair", "help"].includes(page)
      ? title("Account suspended") + account()
      : page === "help"
        ? help()
        : screen();
  if ($("canvas")) orbit($("canvas"));
  document
    .querySelectorAll(".log")
    .forEach((n) => (n.scrollTop = n.scrollHeight));
  sync();
}
function notice(msg = "") {
  $("#notice").textContent = msg;
}
async function api(a, d) {
  let r = await fetch(
      "/api/" + a,
      d
        ? {
            method: "POST",
            headers: {
              "X-Waynexora": "1",
              "X-Session": S?.binding || "",
              "Content-Type": "application/json",
            },
            body: JSON.stringify(d),
          }
        : {},
    ),
    out = await r.json();
  if (
    !r.ok &&
    [
      "login",
      "recover",
      "enroll",
      "change",
      "activate",
      "revoke",
      "rotate",
      "delete-account",
    ].includes(a) &&
    r.status === 403
  )
    throw Error(
      "Check your credentials. If you use an authenticator, wait for a fresh code.",
    );
  if (!r.ok) throw Error(out.error || "Please try again.");
  return out;
}
let reviewTimer;
function lockReview() {
  if (page !== "review") return;
  S.me.staff_verified = false;
  go("mine");
  notice("Review access expired. Open Review to verify again.");
}
function go(to) {
  clearTimeout(reviewTimer);
  if (to === "review")
    reviewTimer = setTimeout(lockReview, S.review_seconds * 1000);
  notice();
  if (to !== "review") {
    for (const field of ["pending", "reports", "metrics", "audit"])
      delete S[field];
  }
  if (
    !S.me &&
    ![
      "home",
      "join",
      "login",
      "recover",
      "legacy",
      "how",
      "rules",
      "privacy",
      "help",
      "book",
    ].includes(to)
  ) {
    next = to;
    to = "join";
  }
  if (!["key", "pair"].includes(to) && (result?.recovery || result?.seed))
    result = null;
  feedVersion++;
  page = to;
  render();
  if ($("#posts")) fetchPosts();
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
async function passkey(action, data) {
  const create = action === "register-begin";
  const parse = create
    ? "parseCreationOptionsFromJSON"
    : "parseRequestOptionsFromJSON";
  if (
    !window.PublicKeyCredential?.[parse] ||
    !PublicKeyCredential.prototype.toJSON
  )
    throw Error("Use an up-to-date browser with passkey support.");
  const options = await api(action, data);
  const publicKey = PublicKeyCredential[parse](options.publicKey);
  const result = await navigator.credentials[create ? "create" : "get"]({
    publicKey,
  });
  closeEvents();
  try {
    await api(create ? "register-finish" : "verify-finish", {
      credential: result.toJSON(),
    });
  } catch (err) {
    sync();
    throw err;
  }
}
async function load(to, reviewPage = 0) {
  const updated = await api("state");
  S = updated;
  if (
    to === "review" &&
    updated.me?.mfa &&
    !updated.me.suspended &&
    updated.me.role !== "member"
  ) {
    if (!updated.me.passkey)
      throw Error("Ask the operator to arrange passkey enrollment.");
    if (!updated.me.staff_verified) {
      await passkey("verify-begin", {});
      return load("review", reviewPage);
    }
    const review = await api("review", { page: reviewPage });
    if (S !== updated) return;
    Object.assign(updated, review);
  } else if (to === "review") to = "mine";
  go(to);
}
async function send(a, d) {
  const rotates = [
    "change",
    "recover",
    "rotate",
    "revoke",
    "activate",
    "logout",
    "delete-account",
  ].includes(a);
  if (rotates) closeEvents();
  let r;
  try {
    r = await api(a, d);
  } catch (err) {
    if (rotates) sync();
    throw err;
  }
  if (a === "message") {
    if (r.held) {
      notice("Message not sent. See urgent help below.");
      return;
    }
    const area = $("#thread" + d.id + " textarea");
    if (area && area.value === d.body) {
      area.value = "";
      area.focus();
    }
    notice();
    if (!events || events.readyState !== 1)
      updateChats((await api("state")).requests || []);
    return;
  }
  if (["change", "recover", "rotate"].includes(a)) next = "security";
  if (a === "guide") {
    topic = d.topic;
    goal = d.goal;
  }
  if (["logout", "delete-account"].includes(a)) {
    query = "";
    edit = {};
    next = "write";
    topic = "College life";
    goal = "Just listen";
  }
  result = r;
  await load(
    {
      join: "key",
      recover: "key",
      change: "key",
      rotate: "key",
      enroll: "pair",
      activate: "security",
      login: "mine",
      entry: "mine",
      logout: "home",
      "delete-account": "home",
      request: "chat",
      guide: "guide",
    }[a] || page,
  );
  if (r.urgent && a !== "guide" && a !== "message" && a !== "flag") {
    notice(r.held ? "Message not sent. Please use urgent help." : "");
    main.insertAdjacentHTML("afterbegin", help());
  } else if (r.held) notice("Message not sent. See urgent help below.");
  else if (!["join", "login", "logout", "guide", "delete-account"].includes(a))
    notice("Saved.");
}
document.addEventListener("click", async (ev) => {
  let el = ev.target.closest("[data-to]");
  if (!el) return;
  let a = el.dataset.to,
    id = Number(el.dataset.id);
  try {
    if (a === "continue") {
      result = null;
      return go(next);
    }
    if (a === "edit") {
      edit = S.mine.find((x) => x.id === id);
      return go("write");
    }
    if (a === "write") {
      edit = {};
      if (!S.me) next = "write";
    }
    if (a === "logout") return await send(a, {});
    if (a.startsWith("delete-")) {
      if (confirm("Permanently delete this and associated data?"))
        await send(a, { id, confirm: true });
      return;
    }
    if (a === "posts") return await fetchPosts(id || null, el);
    if (a === "review") return await load("review", id || 0);
    if (await special(a, id)) return;
    go(a);
  } catch (e) {
    notice(e.message);
  }
});
document.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  let f = ev.target,
    a = f.dataset.action,
    d = Object.fromEntries(new FormData(f));
  for (let c of f.querySelectorAll("[type=checkbox]")) d[c.name] = c.checked;
  if ("repeat" in d) {
    if (d.repeat !== d.password) return notice("The passphrases don’t match.");
    delete d.repeat;
  }
  if (f.dataset.id) d.id = Number(f.dataset.id);
  if (
    a === "entry" &&
    d.kind !== "reply" &&
    edit.kind !== "reply" &&
    d.visibility === "private" &&
    (d.ai || d.consent)
  ) {
    notice(
      "Choose community to share, or clear the permissions to save privately.",
    );
    return;
  }
  if (
    a === "entry" &&
    (d.visibility === "community" || edit.kind === "reply") &&
    !confirm(
      "Submit for community review?\n\n" +
        [d.title, d.body, d.helped, d.unhelpful, d.lesson, d.boundaries]
          .filter(Boolean)
          .join("\n\n"),
    )
  )
    return;
  if (a === "entry") {
    d.kind = edit.kind || "problem";
    if (d.kind === "reply")
      Object.assign(d, {
        parent: edit.parent,
        visibility: "community",
        title: "Reply",
        topic: edit.topic,
        goal,
      });
  }
  let submit = f.querySelector("button.primary");
  submit.disabled = true;
  notice("Working…");
  try {
    if (a === "filter") {
      topic = d.topic;
      goal = d.goal || goal;
      query = d.query || "";
      return await load(page);
    }
    if (a === "register-begin") {
      await passkey(a, d);
      return await load("security");
    }
    await send(a, d);
  } catch (e) {
    notice(e.message);
  } finally {
    submit.disabled = false;
  }
});
api("state")
  .then((s) => {
    S = s;
    render();
  })
  .catch(() => notice("Unable to load your space. Refresh to try again."));
function account() {
  return (
    "<article>" +
    b("Share feedback", "feedback", "outline") +
    b("Sign out", "logout") +
    b("Account security", "security", "outline") +
    (S.me.suspended || S.mine?.some((e) => e.status === "rejected")
      ? form(
          "appeal",
          field("Explain your appeal", "reason", "", 500),
          "Send appeal",
        )
      : "") +
    S.cases
      .map((c) => "<p>" + esc(c.kind) + " · " + esc(c.status) + "</p>")
      .join("") +
    "</article>"
  );
}
const search = () =>
  form(
    "filter",
    select("Topic", "topic", S.topics, topic) +
      field("Search posts", "query", query, 100, false),
    "Search",
  );
const empty = (t) => "<article>" + t + "</article>";
let feedVersion = 0;
async function fetchPosts(parent = null, button = null) {
  const version = feedVersion;
  const target = parent ? $("#replies" + parent) : $("#posts");
  if (!target) return;
  if (button) button.disabled = true;
  try {
    const before = Number(target.dataset.cursor) || undefined;
    const data = await api("feed", {
      parent,
      before,
      topic,
      query: parent ? "" : query,
      stories: page === "book",
    });
    if (version !== feedVersion || !target.isConnected) return;
    if (button) button.remove();
    if (!before) target.replaceChildren();
    target.insertAdjacentHTML(
      "beforeend",
      data.items.map(post).join("") ||
        empty("No approved posts match. Try another topic."),
    );
    if (data.more) {
      target.dataset.cursor = data.items.at(-1).id;
      target.insertAdjacentHTML(
        "beforeend",
        b("Load more", "posts", "outline", parent || 0),
      );
    }
  } catch (err) {
    if (button) button.disabled = false;
    else if (target.isConnected)
      target.innerHTML = b("Retry", "posts", "outline", parent || 0);
    notice(err.message);
  }
}

function post(e) {
  const actions = e.sample
    ? ""
    : e.alias === S.me.alias
      ? "Your post"
      : b(e.liked ? "Remove support" : "Send support", "react", "quiet", e.id) +
        b("Report", "report", "quiet", e.id);
  return (
    "<article>" +
    body(e) +
    (e.sample
      ? "Fictional example"
      : "Post #" + e.id + " · " + e.hearts + " supporting") +
    " " +
    actions +
    (page === "groups" && !e.parent
      ? (S.groups.includes(topic) ? b("Reply", "reply", "outline", e.id) : "") +
        (e.replies
          ? '<div id="replies' +
            e.id +
            '">' +
            b("Read replies", "posts", "outline", e.id) +
            "</div>"
          : "")
      : "") +
    "</article>"
  );
}
function more() {
  const u = S.me,
    v = S.vote || {},
    choices = ["Yes", "No", "Not sure"],
    opt = ["Skip", ...choices];
  switch (page) {
    case "book":
    case "groups": {
      let group = page === "groups";
      let list = [...(group ? [] : S.samples)].filter(
        (e) =>
          !e.parent &&
          e.topic === topic &&
          (group || e.kind === "story") &&
          [e.title, e.body]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase()),
      );
      return (
        title(
          group ? "Communities" : "Experiences",
          group
            ? "Read approved discussions by topic. Join to reply. Posts wait for review."
            : u
              ? "Stories are shared by alias. Samples are fictional."
              : "Sign in to read approved stories. These examples are fictional.",
        ) +
        search() +
        (group
          ? b(
              (S.groups.includes(topic) ? "Leave " : "Join ") + esc(topic),
              "group",
              "outline",
            ) + b("Write a post", "post", "primary")
          : b("Share an experience", "story", "primary")) +
        (u ? '<div id="posts" aria-live="polite">Loading posts…</div>' : "") +
        (list.map(post).join("") ||
          (!u ? empty("No sample for this topic.") : ""))
      );
    }
    case "people": {
      let list = S.peers.filter(
        (p) =>
          p.topic === topic &&
          p.goal === goal &&
          !S.requests.some((r) => r.alias === p.alias),
      );
      return (
        title(
          "Find a peer",
          "Matches share both your topic and support preference. Peers list themselves for one hour. They may not reply. Private notes are never sent. A declined or closed connection cannot reopen.",
        ) +
        form("filter", prefs(), "Find matches") +
        (list
          .map(
            (p) =>
              "<article><h2>" +
              esc(p.alias) +
              "</h2><p>" +
              esc(p.topic) +
              " · " +
              esc(p.goal) +
              "</p>" +
              b("Request a chat", "request", "primary", S.peers.indexOf(p)) +
              "</article>",
          )
          .join("") ||
          empty(
            "No matching peers are listed right now. You can read experiences or check back later.",
          )) +
        b("My chats", "chat", "outline") +
        "<details><summary>Offer peer support</summary><p>Listen without judging. Reflect what you heard. Ask permission before suggestions and avoid medical advice. Keep details private. For immediate danger, suggest emergency services. End the chat and report harmful messages.</p>" +
        (u.until_at > Date.now() / 1000
          ? b("Stop listing me", "stop", "outline")
          : "") +
        (!u.helper_approved
          ? empty(
              "A pilot operator must confirm your age and training before you can offer support. Ask for a review using your Peer alias. Do not post identification documents here.",
            )
          : form(
              "helper",
              select("Topic you’ve experienced", "topic", S.topics, topic) +
                select("Support you can offer", "goal", S.goals, goal) +
                select(
                  "A student feels overwhelmed. What comes first?",
                  "answer",
                  [
                    "Choose one",
                    "Tell them exactly what to do",
                    "Ask what would help",
                  ],
                ) +
                check(
                  "I have faced this issue and agree to these boundaries.",
                  "training",
                  true,
                ) +
                check("List my alias for one hour.", "opt", true),
              "Offer support",
            )) +
        "</details>"
      );
    }
    case "chat":
      return chat();
    case "guide":
      return (
        title(
          "Reflection guide",
          "What kind of support would you like? Your note stays local for a basic safety check. Only approved stories with permission for guide use appear here. This cannot diagnose or provide treatment.",
        ) +
        (result?.reply
          ? "<article><h2>" +
            (result.model ? "AI-selected question" : "Local guide · no AI") +
            "</h2><p>" +
            (result.unavailable ? "AI unavailable. " : "") +
            esc(result.reply) +
            "</p>" +
            result.stories
              .map(
                (s) =>
                  "<p>Peer experience #" +
                  s.id +
                  "<br>" +
                  esc(s.excerpt) +
                  "</p>",
              )
              .join("") +
            "</article>"
          : "") +
        form(
          "guide",
          prefs() +
            field("Private reflection", "body", "", 1000) +
            (S.ai
              ? check(
                  "Let OpenAI select a question using my topic, goal and consented story excerpts.",
                  "consent",
                )
              : "<p>Local guide only. External AI is disabled.</p>"),
          "Reflect",
        ) +
        "<p>Consider speaking with a qualified counsellor if you need more support.</p>" +
        help()
      );
    case "feedback":
      return (
        title(
          "Pilot feedback",
          "One response per account. Saving again replaces it. " + privacy,
        ) +
        form(
          "vote",
          select(
            "Would you use Waynexora?",
            "vote",
            ["Choose one", ...choices],
            v.vote,
          ) +
            field("Why? (optional)", "reason", v.reason, 500, false) +
            select("Was it helpful?", "helpful", opt, v.helpful) +
            select("Would you return?", "again", opt, v.again) +
            select(
              "What did you do?",
              "actions",
              [
                "Skip",
                "Wrote privately",
                "Reached out",
                "Tried a suggestion",
                "None yet",
              ],
              v.actions,
            ) +
            check(
              "Show me one optional check-in in My space after seven days.",
              "followup",
              false,
              v.followup,
            ),
          "Save feedback",
        )
      );
    case "review":
      return (
        title(
          "Review queue",
          "Reject identifying or harmful content. Prioritize urgent reports. Follow the safety procedure before resolving them.",
        ) +
        help() +
        (S.reports
          .map(
            (c) =>
              "<article><h2>" +
              (c.urgent ? "Urgent · " : "") +
              esc(c.kind) +
              " #" +
              c.id +
              "</h2><p>" +
              esc(c.alias) +
              "<br>" +
              esc(c.reason) +
              "<br>" +
              esc(c.evidence) +
              "</p>" +
              (!c.urgent
                ? b("Escalate to admin", "escalate", "outline", c.id)
                : "") +
              (!c.urgent || S.metrics
                ? b("Resolve", "resolve", "outline", c.id)
                : "Admin review required") +
              (S.metrics
                ? c.kind === "appeal"
                  ? b("Restore", "restore", "quiet", c.id)
                  : b("Suspend", "suspend", "quiet", c.id)
                : "") +
              "</article>",
          )
          .join("") +
          S.pending
            .map(
              (e) =>
                "<article>" +
                (e.urgent ? "Urgent · hold for safety review" : "") +
                body(e) +
                (e.urgent ? "" : b("Approve", "approve", "outline", e.id)) +
                b("Reject", "reject", "quiet", e.id) +
                "</article>",
            )
            .join("") || empty("Nothing waiting for review.")) +
        (S.review_page
          ? b("Previous review page", "review", "outline", S.review_page - 1)
          : "") +
        (S.review_more
          ? b("Next review page", "review", "outline", S.review_page + 1)
          : "") +
        (S.metrics
          ? "<h2>Pilot activity</h2><p>Unique accounts per step, except browser visits. Counts below five are hidden. Steps can occur independently.</p>" +
            Object.entries(S.metrics)
              .map(([k, n]) => "<p>" + esc(k) + " — " + esc(n) + "</p>")
              .join("") +
            b("Export totals", "export", "outline") +
            form(
              "resource",
              check("Display Tele-MANAS alongside 112", "show", false, S.line),
              "Update resources",
            ) +
            "<h2>Recent audit trail</h2>" +
            S.audit
              .map(
                (x) =>
                  "<p>" +
                  esc([x.at, x.actor, x.action, x.target].join(" · ")) +
                  "</p>",
              )
              .join("")
          : "")
      );
    default:
      return title("Page unavailable");
  }
}
async function special(a, id) {
  const act = async (action, data) => {
    await send(action, data);
    return true;
  };
  if (a === "story" || a === "post" || a === "reply") {
    edit = {
      kind: a === "post" ? "problem" : a,
      parent: id || null,
      visibility: a === "story" ? "private" : "community",
      topic,
    };
    go("write");
    return true;
  }
  if (a === "older") {
    const log = $("#thread" + id + " .log"),
      button = $("#thread" + id + " [data-to=older]");
    button.disabled = true;
    try {
      const earlier = await api("history", {
        id,
        before: Number(log.firstElementChild.dataset.mid),
      });
      if (log.isConnected) {
        const height = log.scrollHeight;
        log.insertAdjacentHTML(
          "afterbegin",
          earlier.messages.map(bubble).join(""),
        );
        log.scrollTop += log.scrollHeight - height;
        if (!earlier.more) {
          button.remove();
          log.focus();
        }
      }
    } finally {
      button.disabled = false;
    }
    return true;
  }
  if (a === "refresh") {
    if (events?.readyState === 2) closeEvents();
    let latest = await api("state");
    if (latest.me?.alias !== S.me.alias || latest.me.suspended)
      return location.reload();
    updateChats(latest.requests);
    sync();
    return true;
  }
  if (a === "group") return act(a, { topic, join: !S.groups.includes(topic) });
  if (a === "stop") return act("helper", { topic, goal, opt: false });
  if (a === "request") {
    let peer = S.peers[id];
    if (
      !confirm(
        "Share your alias and request support for " +
          peer.topic +
          " (" +
          peer.goal +
          ") from " +
          peer.alias +
          "?",
      )
    )
      return true;
    return act(a, peer);
  }
  if (["accepted", "declined", "closed"].includes(a)) {
    if (a !== "accepted" && !confirm("End this connection permanently?"))
      return true;
    return act("respond", { id, status: a });
  }
  if (a === "flag" || a === "report") {
    const reason = prompt(
      "Why are you reporting this? For immediate danger in India, call 112.",
    );
    if (!reason) return true;
    return act(
      a,
      a === "flag"
        ? {
            reason,
            id: Number(
              $('[data-mid="' + id + '"]')
                .closest("article")
                .id.slice(6),
            ),
            message: id,
          }
        : { reason, id },
    );
  }
  if (["approve", "reject"].includes(a))
    return act(a, {
      id,
      revision: S.pending.find((e) => e.id === id).revision,
    });
  if (
    ["block", "suspend", "restore", "resolve", "react", "escalate"].includes(a)
  ) {
    if (a !== "react" && !confirm("Confirm " + a + "?")) return true;
    return act(a, { id });
  }
  if (a === "export") {
    const l = document.createElement("a");
    l.href = URL.createObjectURL(
      new Blob([JSON.stringify(S.metrics, null, 2)], {
        type: "application/json",
      }),
    );
    l.download = "aggregate.json";
    l.click();
    setTimeout(() => URL.revokeObjectURL(l.href), 1000);
    return true;
  }
  return false;
}
