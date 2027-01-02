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
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M5 19L19 5",
  chat: "M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-9l-6 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 9h8M8 13h5",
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
        '<option value="' +
        esc(x) +
        '" ' +
        (x === val ? "selected" : "") +
        ">" +
        esc(
          name === "visibility"
            ? x === "private"
              ? "Private"
              : "Group"
            : x,
        ) +
        "</option>",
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
  select("What kind of support would help?", "goal", S.goals, g) +
  "</div>";
const title = (t, p = "") =>
  "<h1>" + t + "</h1>" + (p ? "<p>" + p + "</p>" : "");
const privacy =
  "Leave out names, phone numbers, links, and anything that shows who you or someone else is.";
const rulesText =
  "<p>" +
  privacy +
  " Listen first and ask before giving advice. Respect other people’s limits and keep their stories private.</p>" +
  "<p>Don’t bully others, share upsetting or violent content, give medical advice, or ask to meet outside this app. Report bad content and block people you don’t want to talk to.</p>" +
  "<p>Reviewers can turn down posts. Admins can pause accounts. You can ask for a second look in My space.</p>";
const caseName = (kind) =>
  ({
    appeal: "Second look request",
    entry: "Post report",
    message: "Message report",
  })[kind] || kind;
const caseStatus = (status) =>
  ({
    open: "Open",
    resolve: "Done",
    dismiss: "Closed",
    suspend: "Account paused",
    restore: "Account reopened",
  })[status] || status;
const metricName = (key) => {
  const [field, answer] = key.split(" / ");
  const totals = {
    onboarding: "Accounts made",
    submission: "Posts sent",
    request: "Chats asked for",
    accepted: "Chats accepted",
    helpful: "Students who found this helpful",
  };
  const questions = {
    vote: "Would use Waynexora",
    helpful: "Found Waynexora helpful",
    again: "Would come back",
    actions: "Things tried",
    followup: "Asked for a check-in",
  };
  if (!answer) return totals[field] || key;
  const value = field === "followup" ? (answer === "1" ? "Yes" : "No") : answer;
  return (questions[field] || field) + " · " + value;
};
const help = () =>
  '<aside aria-label="Urgent help">In danger right now in India? Call <a href="tel:112">112</a>.' +
  (S.line
    ? ' For mental health help, call Tele-MANAS at <a href="tel:14416">14416</a>.'
    : "") +
  " Outside India, call your local emergency number. No one watches this app live. You may not get a reply.</aside>";
function home() {
  return (
    '<section class="hero"><canvas aria-hidden="true"></canvas><div class="copy"><small>' +
    icon("spark") +
    ' STUDENT SUPPORT</small><h1>Real students.<br>Real stories.<br><em>A way forward.</em></h1><p>Talk to students who have gone through the same thing. Share when you’re ready using a nickname.</p><div class="actions">' +
    b("Get started " + icon("arrow"), "write", "primary") +
    b("How it works", "how", "outline") +
    '</div><div class="note">' +
    icon("lock") +
    ' Private unless you share · For students 18+</div></div></section><section class="cards">' +
    [
      [
        "write",
        "Write your thoughts",
        "Write down how you feel in a private space.",
      ],
      [
        "book",
        "Read student stories",
        "See what helped other students through hard times.",
      ],
      [
        "people",
        "Find a student",
        "Talk to a student who faced a similar problem.",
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
  boundaries: "What limits matter to you?",
};
function writer() {
  let e = edit,
    x = JSON.parse(e.extra || "{}"),
    story = e.kind === "story",
    reply = e.kind === "reply";
  return (
    title(
      story
        ? "Share a story"
        : reply
          ? "Reply to this post"
          : "Write your thoughts",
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
              "College or university (optional, hidden from other students)",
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
        '<div class="permissions"' +
        (reply || e.visibility === "community" ? "" : " hidden") +
        ">" +
        "<p>Reviewers check group posts before they show up. If you edit a post, it stays hidden until it’s checked again. Deleting a post also removes its replies.</p>" +
        check(
          "I’m OK sharing this with the group under my nickname.",
          "consent",
          reply || e.visibility === "community",
        ) +
        (story
          ? check(
              "If my story is approved, the guide may send a short part of my “What helped?” answer to OpenAI.",
              "ai",
            )
          : "") +
        "</div>",
      "Save " + (story ? "story" : reply ? "reply" : "note"),
      e.id,
    )
  );
}
function body(e) {
  return (
    "<small>" +
    esc(e.topic) +
    " · " +
    esc(
      {
        pending: "Waiting for check",
        private: "Private",
        approved: "Shared",
        rejected: "Not approved",
      }[e.status] ||
        e.status ||
        e.alias,
    ) +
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
  secret("New password (15–128 characters)", "password", "new-password") +
  secret("Type password again", "repeat", "new-password");
const otp = (required) =>
  "<label>6-digit login code" +
  (required ? "" : " (if turned on)") +
  '<input name="otp" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" ' +
  (required ? "required" : "") +
  "></label>";
const reauth = () =>
  secret(
    S.me.legacy ? "Old login key" : "Current password",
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
        " open login" +
        (me.sessions === 1 ? "" : "s") +
        ". Idle logins close after " +
        (me.role === "member" ? "30" : "15") +
        " minutes. Security changes sign you out on other devices." +
        (me.mfa ? " Use a new 6-digit code for each change." : ""),
    ) +
    (me.legacy
      ? empty(
          "Set a password to replace your old key and get a recovery code.",
        )
      : "") +
    control(
      me.legacy ? "Set a password" : "Change password",
      "change",
      newPass(),
      "Save password",
    ) +
    (me.legacy
      ? ""
      : (me.mfa
          ? empty(
              "2-step login is on. Keep a safe backup of your code app.",
            ) +
            (me.passkey
              ? empty("Review passkey saved.")
              : me.role !== "member"
                ? empty(
                    "Ask the site owner to reset your staff role before adding a passkey.",
                  )
                : control(
                    "Add a review passkey",
                    "register-begin",
                    "<p>For future reviewers and admins only. Enter a new 6-digit code, then confirm on your device.</p>",
                    "Save passkey",
                  ))
          : control(
              "Turn on 2-step login",
              "enroll",
              "<p>Use a code app that makes 6-digit codes. All reviewers and admins need one.</p>",
              "Set up code app",
            )) +
        control(
          "Replace recovery code",
          "rotate",
          "<p>Your old recovery code will stop working.</p>",
          "Make a new recovery code",
        )) +
    control(
      "Sign out on other devices",
      "revoke",
      "",
      "Sign out everywhere else",
    ) +
    "<article><h2>Recent account activity</h2>" +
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
      stream.readyState === 2 ? "Offline. Use Refresh." : "Trying to reconnect…",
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
    for (const tab of document.querySelectorAll('header [data-to="chat"]')) {
      tab.classList.add("updated");
      tab.title = "New chat activity";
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
        ? empty("This request is paused until the helper is approved.")
        : r.outgoing
          ? "<p>Waiting for the other student to say yes</p>"
          : b("Accept", "accepted", "primary", r.id) +
            b("Decline", "declined", "outline", r.id)
      : (r.more ? b("Earlier messages", "older", "outline", r.id) : "") +
        '<div class="log" role="log" aria-label="Messages with ' +
        esc(r.alias) +
        '" tabindex="0">' +
        r.messages.map(bubble).join("") +
        "</div>" +
        (r.paused
          ? empty("Messages are paused until the helper is approved.")
          : form(
              "message",
              field("Message", "body", "", 1000),
              "Send",
              r.id,
            ))) +
    (r.status === "pending" && !r.outgoing && !r.paused
      ? ""
      : b(
          r.status === "pending" ? "Cancel request" : "End chat",
          "closed",
          "quiet",
          r.id,
        )) +
    b("Block", "block", "quiet", r.id) +
    "</article>"
  );
}
function threads() {
  return (
    S.requests.map(thread).join("") ||
    empty(
      "No open chats. You can start talking once the other student says yes.",
    )
  );
}
function chat() {
  return (
    title(
      "My chats",
      "If you end a chat or block someone, you can’t chat with them again in this app. " +
        privacy,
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
          "We’ll give you a nickname to use with other students. You don’t need an email or your real name. Use fake details for now.",
        ) +
        form(
          "join",
          newPass() +
            check(
              "I’m 18 or older and agree to the group rules.",
              "adult",
              true,
            ) +
            "<details><summary>Read the group rules</summary>" +
            rulesText +
            "</details>",
          "Create my space",
        ) +
        b("Already joined? Sign in", "login")
      );
    case "login":
      return (
        title(
          "Welcome back",
          "Enter your nickname and password. If you turned on 2-step login, enter a new code from your code app.",
        ) +
        form(
          "login",
          '<label>Nickname<input name="alias" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="40"></label>' +
            secret("Password", "password") +
            otp(false),
          "Continue",
        ) +
        b("Recover account", "recover", "outline") +
        b("Use an old login key", "legacy")
      );
    case "legacy":
      return (
        title(
          "Sign in with an old key",
          "After signing in, set a password in Account security to get a recovery code.",
        ) + form("login", secret("Private login key", "key"), "Continue")
      );
    case "recover":
      return (
        title(
          "Recover your account",
          "Enter your latest recovery code. If you use 2-step login, you’ll also need a current 6-digit code. Resetting your password signs you out everywhere else and gives you a new recovery code.",
        ) +
        form(
          "recover",
          secret("One-time recovery code", "recovery", "off") +
            otp(false) +
            newPass(),
          "Reset password",
        ) +
        b("Return to sign-in", "login")
      );
    case "key":
      return (
        title(
          "Save your recovery code",
          "Save your nickname and password. Keep this one-time recovery code somewhere safe offline, separate from your password. You won’t see it again.",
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
          "Connect a code app",
          "Enter this setup key in your code app. Save a safe backup. Finish setup within 10 minutes. You’ll need the app to sign in or recover your account.",
        ) +
        "<code>" +
        esc(result.seed) +
        "</code>" +
        form("activate", otp(true), "Check and turn on")
      );
    case "security":
      return security();
    case "remove":
      return (
        title(
          "Delete this account",
          "This deletes your notes and chats for good. Other people’s replies to your posts will also be deleted.",
        ) +
        form(
          "delete-account",
          reauth() +
            check("I understand this can’t be undone.", "confirm", true),
          "Delete forever",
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
                "One week later, has anything you tried here helped?",
                "answer",
                ["Skip", "Yes", "No", "Not sure"],
              ),
              "Finish check-in",
            )
          : "") +
        '<div class="buttons">' +
        b("New note", "write", "primary") +
        b("Account security", "security", "outline") +
        "</div>" +
        (S.me.legacy
          ? empty(
              "Go to Account security and set a password to get a recovery code.",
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
          .join("") ||
          "<p>Your private notes and group posts will show up here.</p>") +
        account()
      );
    case "how":
      return (
        title(
          "How it works",
          "This app is for students 18 and older. Use fake details. It does not give medical care or emergency help.",
        ) +
        "<ol><li>Create a space. We’ll give you a nickname so your real name stays private.</li><li>Write a private note or send a group post to be checked.</li><li>Pick a topic and the kind of help you want. Ask a student to chat. You can start talking once they say yes.</li></ol>" +
        b("Get started", "write", "primary")
      );
    case "privacy":
      return (
        title(
          "Privacy",
          "Your nickname hides your real name from other students. The people who run this app can see saved data, and reviewers can check reported messages.",
        ) +
        "<h2>What stays private</h2><p>We keep your private notes and college name out of group posts and AI requests. We use a browser cookie and account activity to count visits and use.</p>" +
        "<h2>How long we keep data</h2><p>We clear messages 30 days after a chat closes. To delete your account, open My space and choose Account security. Backups can be kept for up to 30 days.</p>"
      );
    case "rules":
      return title("Group rules") + rulesText;
    default:
      return more();
  }
}
function render() {
  let u = S.me;
  $("header").innerHTML =
    b("<i></i>Waynexora", "home", "logo") +
    '<div class="account-links">' +
    (u
      ? '<button class="mobile-chat" data-to="chat" aria-label="Chat">' +
        icon("chat") +
        "</button>" +
        b("My space", "mine", "outline")
      : b("Sign in", "login") +
        b("Join", "join", "primary desktop-join")) +
    '<button id="menu-toggle" aria-label="Menu" aria-controls="navigation" aria-expanded="false">' +
    icon("menu") +
    "</button></div>" +
    '<nav aria-label="Main" id="navigation">' +
    (u ? link("Write", "write") : link("How it works", "how")) +
    link("Stories", "book") +
    link("Find a student", "people") +
    link("Groups", "groups") +
    (u
      ? link("Chat", "chat") + link("Guide", "guide")
      : b("Join", "join", "primary mobile-join")) +
    "</nav>";
  for (const button of document.querySelectorAll("header [data-to]")) {
    if (button.dataset.to === page) button.setAttribute("aria-current", "page");
  }
  $("footer").innerHTML =
    b("Privacy", "privacy") +
    b("Rules", "rules") +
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
      ? title("Account paused") + account()
      : page === "help"
        ? title("Urgent help") + help()
        : screen();
  document.title =
    page === "home"
      ? "Waynexora | Student support"
      : (main.querySelector("h1")?.textContent || "Urgent help") +
        " | Waynexora";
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
    ).catch(() => {
      throw Error(
        "We couldn’t connect to Waynexora. Check your internet and try again.",
      );
    }),
    out = await r.json().catch(() => {
      throw Error("We couldn’t load the reply. Please try again.");
    });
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
      "Check your login details. If you use a code app, wait for a new code and try again.",
    );
  if (!r.ok) throw Error(out.error || "Please try again.");
  return out;
}
let reviewTimer;
function lockReview() {
  if (page !== "review") return;
  S.me.staff_verified = false;
  go("mine");
  notice(
    "Your review login timed out. Open Review to check who you are again.",
  );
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
      throw Error("Ask the site owner to set up your passkey.");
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
      notice("Your message wasn’t sent. See Urgent help below.");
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
  } else if (r.held) notice("Your message wasn’t sent. See Urgent help below.");
  else if (!["join", "login", "logout", "guide", "delete-account"].includes(a))
    notice("Saved.");
}
function toggleMenu(open) {
  const button = $("#menu-toggle");
  if (!button) return;
  button.setAttribute("aria-expanded", String(open));
  button.innerHTML = icon(open ? "close" : "menu");
  $("#navigation").classList.toggle("open", open);
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && $("#navigation.open")) {
    toggleMenu(false);
    $("#menu-toggle").focus();
  }
});
matchMedia("(max-width: 700px)").addEventListener("change", () =>
  toggleMenu(false),
);
document.addEventListener("change", (event) => {
  if (!event.target.matches('[name="visibility"]')) return;
  const form = event.target.form;
  const shared = event.target.value === "community";
  form.querySelector(".permissions").hidden = !shared;
  form.elements.consent.required = shared;
  if (!shared)
    for (const box of form.querySelectorAll(".permissions input"))
      box.checked = false;
});
document.addEventListener("click", async (ev) => {
  if (ev.target.closest("#menu-toggle")) {
    toggleMenu(!$("#navigation.open"));
    return;
  }
  if ($("#navigation.open")) toggleMenu(false);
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
      if (
        confirm("Delete this note and all its replies? You can’t undo this.")
      )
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
    if (d.repeat !== d.password) return notice("The passwords don’t match.");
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
      "Pick Group to share this, or uncheck the sharing boxes to keep it private.",
    );
    return;
  }
  if (
    a === "entry" &&
    (d.visibility === "community" || edit.kind === "reply") &&
    !confirm(
      "Send this to the reviewers to check?\n\n" +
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
  .catch(() => notice("Couldn’t load the page. Refresh to try again."));
function account() {
  return (
    "<article>" +
    b("Share feedback", "feedback", "outline") +
    b("Sign out", "logout") +
    (S.me.suspended ? b("Account security", "security", "outline") : "") +
    (S.me.suspended || S.mine?.some((e) => e.status === "rejected")
      ? form(
          "appeal",
          field("Tell us why we should look again", "reason", "", 500),
          "Send request",
        )
      : "") +
    S.cases
      .map(
        (c) =>
          "<p>" +
          esc(caseName(c.kind)) +
          " · " +
          esc(caseStatus(c.status)) +
          "</p>",
      )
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
        empty(
          parent
            ? "There are no approved replies yet."
            : query
              ? "No approved posts match your search. Try another keyword."
              : "There are no approved posts on this topic yet.",
        ),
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
      ? "Fake example"
      : (e.parent ? "Reply #" : "Post #") +
        e.id +
        " · " +
        (e.hearts === 1
          ? "1 person showed support"
          : e.hearts + " people showed support")) +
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
          group ? "Groups" : "Stories",
          group
            ? "Look at chats by topic. Join a group to reply. Reviewers check posts and replies before they show up."
            : u
              ? "Students share their stories using nicknames. Examples are fake."
              : "Sign in to read approved stories. These examples are fake.",
        ) +
        search() +
        '<div class="buttons">' +
        (group
          ? b(
              (S.groups.includes(topic) ? "Leave " : "Join ") + esc(topic),
              "group",
              "outline",
            ) + b("Write a post", "post", "primary")
          : b("Share a story", "story", "primary")) +
        "</div>" +
        (u ? '<div id="posts" aria-live="polite">Loading posts…</div>' : "") +
        (list.map(post).join("") ||
          (!u ? empty("There’s no example for this topic yet.") : ""))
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
          "Find a student",
          "Pick a topic and the help you want. Matching students show up here for one hour. They can’t see your private notes and may not reply. Once a chat is closed or turned down, you can’t reopen it.",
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
              b("Ask to chat", "request", "primary", S.peers.indexOf(p)) +
              "</article>",
          )
          .join("") ||
          empty(
            "No matching students are online right now. You can read stories or check back later.",
          )) +
        b("My chats", "chat", "outline") +
        "<details><summary>Offer to help</summary><p>Listen without judging. Check that you understood, and ask before giving tips. Respect privacy and don’t give medical advice. If someone is in danger right now, tell them to call emergency help. End the chat and report bad messages.</p>" +
        (u.until_at > Date.now() / 1000
          ? b("Stop listing me", "stop", "outline")
          : "") +
        (!u.helper_approved
          ? empty(
              "The site owner must check your age and training before you can offer help. Ask for a check using your nickname. Don’t post ID cards here.",
            )
          : form(
              "helper",
              select("What have you dealt with?", "topic", S.topics, topic) +
                select("Help you can offer", "goal", S.goals, goal) +
                select(
                  "A student feels stressed out. What comes first?",
                  "answer",
                  [
                    "Choose one",
                    "Tell them exactly what to do",
                    "Ask what would help",
                  ],
                ) +
                check(
                  "I have faced this problem and agree to these limits.",
                  "training",
                  true,
                ) +
                check("Show my nickname for one hour.", "opt", true),
              "Offer help",
            )) +
        "</details>"
      );
    }
    case "chat":
      return chat();
    case "guide":
      return (
        title(
          "Help guide",
          "Write a short note to get a question to think about. This app checks your note on this device for signs you may be in danger. We only show approved stories that the authors agreed to share. This guide cannot give medical help or treatment.",
        ) +
        (result?.reply
          ? "<article><h2>" +
            (result.model ? "AI-picked question" : "Local guide · no AI") +
            "</h2><p>" +
            (result.unavailable ? "AI not available. " : "") +
            esc(result.reply) +
            "</p>" +
            result.stories
              .map(
                (s) =>
                  "<p>Student story #" +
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
            field("Private note", "body", "", 1000) +
            (S.ai
              ? check(
                  "Let OpenAI pick a question using my topic, the help I want, and short parts of stories other students agreed to share.",
                  "consent",
                )
              : "<p>Local guide only. External AI is off.</p>"),
          "Get a question",
        ) +
        "<p>Think about talking to a trained counsellor if you need more help.</p>" +
        help()
      );
    case "feedback":
      return (
        title(
          "Feedback",
          "You can update your feedback anytime. Saving again replaces your old answer. " +
            privacy,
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
            select("Was Waynexora helpful?", "helpful", opt, v.helpful) +
            select("Would you come back?", "again", opt, v.again) +
            select(
              "What have you tried so far?",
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
              "Ask me how things are going in My space after seven days.",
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
          "Turn down personal or harmful content. Check urgent reports first. Follow the safety steps before closing them.",
        ) +
        help() +
        (S.reports
          .map(
            (c) =>
              "<article><h2>" +
              (c.urgent ? "Urgent · " : "") +
              esc(caseName(c.kind)) +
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
                ? b("Send to an admin", "escalate", "outline", c.id)
                : "") +
              (!c.urgent || S.metrics
                ? b("Done", "resolve", "outline", c.id)
                : "An admin must check this case.") +
              (S.metrics
                ? c.kind === "appeal"
                  ? b("Reopen", "restore", "quiet", c.id)
                  : b("Pause account", "suspend", "quiet", c.id)
                : "") +
              "</article>",
          )
          .join("") +
          S.pending
            .map(
              (e) =>
                "<article>" +
                (e.urgent ? "Urgent · hold for safety check" : "") +
                body(e) +
                (e.urgent ? "" : b("Approve", "approve", "outline", e.id)) +
                b("Reject", "reject", "quiet", e.id) +
                "</article>",
            )
            .join("") || empty("There’s nothing to review on this page.")) +
        (S.review_page
          ? b("Previous review page", "review", "outline", S.review_page - 1)
          : "") +
        (S.review_more
          ? b("Next review page", "review", "outline", S.review_page + 1)
          : "") +
        (S.metrics
          ? "<h2>App activity</h2><p>Each number counts different accounts, except browser visits. We hide numbers under five. Students can do these steps in any order.</p>" +
            Object.entries(S.metrics)
              .map(
                ([k, n]) =>
                  "<p>" +
                  esc(metricName(k)) +
                  " — " +
                  esc(n === "Suppressed" ? "Hidden" : n) +
                  "</p>",
              )
              .join("") +
            b("Download totals", "export", "outline") +
            form(
              "resource",
              check("Show Tele-MANAS with 112", "show", false, S.line),
              "Save help numbers",
            ) +
            "<h2>Recent team activity</h2>" +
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
      return title("Page not found");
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
        "Share your nickname with " +
          peer.alias +
          " and ask to chat about “" +
          peer.topic +
          "”?\n\nYou chose “" +
          peer.goal +
          "”.",
      )
    )
      return true;
    return act(a, peer);
  }
  if (["accepted", "declined", "closed"].includes(a)) {
    if (
      a !== "accepted" &&
      !confirm(
        "End contact with this person? You won’t be able to chat again in this app.",
      )
    )
      return true;
    return act("respond", { id, status: a });
  }
  if (a === "flag" || a === "report") {
    const reason = prompt(
      "Why are you reporting this? If you’re in danger right now in India, call 112.",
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
    const prompts = {
      block: "Block this person and end contact for good?",
      suspend: "Pause this account and close its chats?",
      restore: "Turn this account back on?",
      resolve: "Mark this case as done?",
      escalate: "Send this case to an admin?",
    };
    if (prompts[a] && !confirm(prompts[a])) return true;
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
