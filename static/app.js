"use strict";
const main = document.querySelector("main");
let S = null,
  page = "home",
  next = "dashboard",
  edit = {},
  topic = "College life",
  goal = "Just listen",
  query = "",
  result = null;

// Shared UI state (no secrets ever stored here or in localStorage).
const UI = {
  intakeArea: "",
  intakeText: "",
  intakeSupport: "both",
  intakeResults: null,
  recommendations: null,
  communities: [],
  commFilter: { query: "", language: "", support: "", joined: false },
  communityDetail: null,
  channelPosts: null,
  drawerOpen: false,
  stories: [],
  storiesMode: "all",
  storyTopic: "All",
  storyQuery: "",
  storyDraft: null,
  mentors: [],
  mentorTab: "browse",
  mentorTopic: "",
  mentorLang: "",
  mentorSupport: "",
  mentorAvail: false,
  myMentorApp: null,
  sessions: [],
  journeyData: null,
  notifications: [],
  searchQuery: "",
  searchType: "all",
  searchSort: "recent",
  searchResults: null,
  searchHistory: [],
  adminTab: "queue",
  adminOverview: null,
  replyTo: {},
  draftMessages: {},
  onboarding: {
    step: 0,
    intents: [],
    interests: [],
    challenges: [],
    support_pref: "A bit of both",
    participation: [],
    language: "English",
    availability: "Flexible",
    support_format: "Text chat",
    avoid_topics: [],
    interestFilter: "",
  },
};

const privacy = privacyNote;
const rulesText =
  "<p>" + privacy + " Listen first and ask before giving advice. Respect other people’s limits and keep their stories private.</p>" +
  "<p>Don’t bully others, share upsetting or violent content, give medical advice, or ask to meet outside this app. Report bad content and block people you don’t want to talk to.</p>" +
  "<p>Reviewers can turn down posts. Admins can pause accounts. You can ask for a second look in My space.</p>";
const caseName = (kind) => ({ appeal: "Second look request", entry: "Post report", message: "Message report" })[kind] || kind;
const caseStatus = (status) => ({ open: "Open", resolve: "Done", dismiss: "Closed", suspend: "Account paused", restore: "Account reopened" })[status] || status;
const helpAside = () =>
  '<div class="callout" role="note" aria-label="Urgent help">In danger right now in India? Call <a href="tel:112">112</a>.' +
  (S?.line ? ' For mental health help, call Tele-MANAS at <a href="tel:14416">14416</a>.' : "") +
  " Outside India, call your local emergency number. No one watches this app live. You may not get a reply.</div>";
const title = (t, p = "") => "<h1>" + t + "</h1>" + (p ? "<p>" + p + "</p>" : "");
const prefs = (t = topic, g = goal) =>
  '<div class="row">' + select("Topic", "topic", S.topics, t) + select("What kind of support would help?", "goal", S.goals, g) + "</div>";
const storyFields = { helped: "What helped?", unhelpful: "What didn’t help?", lesson: "What did you learn?", boundaries: "What limits matter to you?" };

function writer() {
  let e = edit, x = JSON.parse(e.extra || "{}"), story = e.kind === "story", reply = e.kind === "reply";
  return (
    title(story ? "Share a story" : reply ? "Reply to this post" : "Write your thoughts", privacy) +
    form("entry",
      (reply ? "" : prefs(e.topic, e.goal) + field("Title", "title", e.title)) +
      field(story ? "What happened?" : "What’s on your mind?", "body", e.body, 2000) +
      (story ? Object.entries(storyFields).map(([k, l]) => field(l, k, x[k], 600)).join("") : "") +
      (reply ? "" : field("College or university (optional, hidden from other students)", "campus", e.campus, 80, false) +
        select("Who can see this?", "visibility", [{ value: "private", label: "Private" }, { value: "community", label: "Group" }], e.visibility)) +
      '<div class="permissions"' + (reply || e.visibility === "community" ? "" : " hidden") + ">" +
      "<p>Reviewers check group posts before they show up. If you edit a post, it stays hidden until it’s checked again. Deleting a post also removes its replies.</p>" +
      check("I’m OK sharing this with the group under my nickname.", "consent", reply || e.visibility === "community") +
      (story ? check("If my story is approved, the guide may send a short part of my “What helped?” answer to OpenAI.", "ai") : "") +
      "</div>",
      "Save " + (story ? "story" : reply ? "reply" : "note"),
      e.id
    )
  );
}
function body(e) {
  return (
    "<small>" + esc(e.topic) + " · " +
    esc({ pending: "Waiting for check", private: "Private", approved: "Shared", rejected: "Not approved" }[e.status] || e.status || e.alias) +
    "</small><h2>" + esc(e.title) + "</h2><p>" + esc(e.body) + "</p>" +
    Object.entries(JSON.parse(e.extra || "{}")).filter(([, v]) => v).map(([k, v]) => "<strong>" + esc(storyFields[k] || k) + "</strong><p>" + esc(v) + "</p>").join("")
  );
}
const secret = (label, name, auto = "current-password") =>
  "<label>" + label + '<input required type="password" autocomplete="' + auto + '" maxlength="128" name="' + name + '"></label>';
const newPass = () => secret("New password (15–128 characters)", "password", "new-password") + secret("Type password again", "repeat", "new-password");
const otp = (required) =>
  "<label>6-digit login code" + (required ? "" : " (if turned on)") + '<input name="otp" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" ' + (required ? "required" : "") + "></label>";
const reauth = () => secret(S.me.legacy ? "Old login key" : "Current password", "current") + (S.me.mfa ? otp(true) : "");

function security() {
  let me = S.me;
  const control = (label, action, fields, button) => "<details><summary>" + label + "</summary>" + form(action, reauth() + fields, button) + "</details>";
  return (
    title("Account security", esc(me.alias) + " · " + me.sessions + " open login" + (me.sessions === 1 ? "" : "s") + ". Idle logins close after " + (me.role === "member" ? "30" : "15") + " minutes. Security changes sign you out on other devices." + (me.mfa ? " Use a new 6-digit code for each change." : "")) +
    (me.legacy ? empty("Set a password to replace your old key and get a recovery code.") : "") +
    control(me.legacy ? "Set a password" : "Change password", "change", newPass(), "Save password") +
    (me.legacy ? "" : (me.mfa
      ? empty("2-step login is on. Keep a safe backup of your code app.") +
        (me.passkey ? empty("Review passkey saved.") : me.role !== "member" ? empty("Ask the site owner to reset your staff role before adding a passkey.")
          : control("Add a review passkey", "register-begin", "<p>For future reviewers and admins only. Enter a new 6-digit code, then confirm on your device.</p>", "Save passkey"))
      : control("Turn on 2-step login", "enroll", "<p>Use a code app that makes 6-digit codes. All reviewers and admins need one.</p>", "Set up code app")) +
      control("Replace recovery code", "rotate", "<p>Your old recovery code will stop working.</p>", "Make a new recovery code")) +
    control("Sign out on other devices", "revoke", "", "Sign out everywhere else") +
    "<article><h2>Recent account activity</h2>" + (S.security || []).map((x) => "<p>" + esc(x.event) + " · " + esc(x.at) + " UTC</p>").join("") + "</article>" +
    b("Delete account", "remove", "outline")
  );
}

// Live Server-Sent Events with auto-reconnect and draft preservation
let events = null, connection = "Connecting…";
function closeEvents() { if (events) events.close(); events = null; connection = "Connecting…"; }
function setConnection(label) { connection = label; if ($("#connection")) $("#connection").textContent = label; }
function sync() {
  if (!S?.me) { closeEvents(); return; }
  if (events) return;
  if (!window.EventSource) { setConnection("Live updates unavailable. Use Refresh."); return; }
  const stream = (events = new EventSource("/api/live"));
  stream.onopen = () => setConnection("Live updates on");
  stream.onerror = () => setConnection(stream.readyState === 2 ? "Offline. Use Refresh." : "Trying to reconnect…");
  stream.onmessage = (event) => {
    if (stream !== events) return;
    let data = JSON.parse(event.data);
    if (data.expired || data.alias !== S.me.alias || data.suspended !== !!S.me.suspended || data.role !== S.me.role) {
      closeEvents(); location.reload(); return;
    }
    if (typeof data.unread_notifications === "number" && data.unread_notifications !== S.unread_notifications) {
      S.unread_notifications = data.unread_notifications;
      updateBell();
    }
    if (page === "review" && !data.staff_verified) lockReview();
    if (S.me.suspended || JSON.stringify(data.requests) === JSON.stringify(S.requests)) return;
    updateChats(data.requests);
  };
}
function updateBell() {
  const n = S?.unread_notifications || 0;
  document.querySelectorAll(".bell-badge").forEach((el) => { el.textContent = n > 0 ? String(n) : ""; el.hidden = n === 0; });
}
function updateChats(requests) {
  const previous = S.requests;
  S.requests = requests;
  if (page !== "chat") {
    for (const tab of document.querySelectorAll('[data-to="chat"]')) tab.classList.add("updated");
    return;
  }
  const section = $("#threads");
  if (!section) return;
  if (!requests.length) { section.innerHTML = threads(); return; }
  section.querySelectorAll(":scope > article").forEach((n) => { if (!requests.some((r) => "thread" + r.id === n.id)) n.remove(); });
  for (let r of requests) {
    let card = $("#thread" + r.id);
    let before = previous.find((x) => x.id === r.id);
    if (!card) section.insertAdjacentHTML("beforeend", thread(r));
    else if (before?.status !== r.status || before?.paused !== r.paused) card.outerHTML = thread(r);
    else if (r.status === "accepted") {
      let log = card.querySelector(".log"), near = log.scrollHeight - log.scrollTop - log.clientHeight < 70;
      let last = before?.messages?.at(-1)?.id || 0;
      if (r.more && r.messages[0]?.id > last) log.innerHTML = "";
      // Append only new messages; keep existing textarea draft intact.
      for (let m of r.messages) {
        if (m.id > last && !log.querySelector('[data-mid="' + m.id + '"]')) log.insertAdjacentHTML("beforeend", bubble(m, r.id));
      }
      if (near) log.scrollTop = log.scrollHeight;
    }
  }
}

function bubble(m, rid) {
  let mine = m.alias === S.me.alias;
  const rx = (m.reactions || []).length ? '<div class="chip-row">' + m.reactions.map((e) => '<span class="badge neutral">' + esc(e) + '</span>').join("") + '</div>' : "";
  return (
    '<div data-mid="' + m.id + '" class="bubble ' + (mine ? "own" : "") + '">' +
    (m.reply_to ? '<div class="reply-ref">Replying to #' + m.reply_to + '</div>' : "") +
    '<strong>' + esc(mine ? "You" : m.alias) + '</strong><p>' + esc(m.body) + '</p>' +
    rx +
    '<time>' + esc(m.created) + (m.edited_at ? " (edited)" : "") + ' UTC</time>' +
    (!m.deleted_at ? '<div class="bubble-actions">' +
      b("Reply", "msg-reply", "quiet", rid + ":" + m.id) +
      b("❤️", "msg-react", "quiet", rid + ":" + m.id) +
      (mine ? b("Edit", "msg-edit", "quiet", rid + ":" + m.id) + b("Delete", "msg-delete", "quiet", rid + ":" + m.id) : b("Report", "flag", "quiet", m.id)) +
    '</div>' : "") +
    '</div>'
  );
}
function thread(r) {
  const rep = UI.replyTo[r.id];
  const draft = UI.draftMessages[r.id] || "";
  return (
    '<article id="thread' + r.id + '"><h2>' + esc(r.alias) + '</h2><p>' + esc(r.topic) + ' · ' + esc(r.goal) + '</p>' +
    (r.status === "pending"
      ? (r.paused ? empty("This request is paused until the helper is approved.")
        : r.outgoing ? "<p>Waiting for the other student to say yes</p>"
        : '<div class="buttons">' + b("Accept", "accepted", "primary", r.id) + b("Decline", "declined", "outline", r.id) + '</div>')
      : (r.more ? b("Earlier messages", "older", "outline", r.id) : "") +
        '<div class="log" role="log" aria-label="Messages with ' + esc(r.alias) + '" tabindex="0">' +
        r.messages.map((m) => bubble(m, r.id)).join("") + '</div>' +
        (r.paused ? empty("Messages are paused until the helper is approved.")
          : (rep ? '<div class="inline-row"><span class="badge">Replying to message #' + rep + '</span>' + b("Cancel reply", "msg-reply-cancel", "quiet", r.id) + '</div>' : "") +
            form("message", '<label>Message<textarea name="body" maxlength="1000" data-draft-id="' + r.id + '" required>' + esc(draft) + '</textarea></label>', "Send", r.id))) +
    '<div class="buttons">' +
      (r.status === "pending" && !r.outgoing && !r.paused ? "" : b(r.status === "pending" ? "Cancel request" : "End chat", "closed", "quiet", r.id)) +
      b("Block", "block", "quiet", r.id) +
    '</div></article>'
  );
}
function threads() {
  return S.requests.map(thread).join("") || empty("No open chats. You can start talking once the other student says yes.");
}
function chat() {
  return (
    title("My chats", "If you end a chat or block someone, you can’t chat with them again in this app. " + privacy) +
    '<div class="inline-row between"><span id="connection" role="status">' + esc(connection) + '</span>' + b("Refresh", "refresh", "outline") + '</div>' +
    '<div id="threads">' + threads() + '</div>' + helpAside()
  );
}

// Activity heartbeat
let lastActivity = 0;
async function recordActivity(event) {
  if (!event.isTrusted || !S?.me || document.hidden || Date.now() - lastActivity < 60000) return;
  lastActivity = Date.now();
  const account = S;
  try { await api("activity", {}); }
  catch {
    if (S !== account) return;
    try { const current = await api("state"); if (S === account && current.binding !== account.binding) location.reload(); }
    catch { notice("Connection lost. Check your session before saving."); }
  }
}
for (const type of ["pointerdown", "keydown", "wheel"]) document.addEventListener(type, recordActivity, { passive: true });
document.addEventListener("input", (ev) => {
  const target = ev.target;
  if (target.dataset?.charCount) {
    const out = $(target.dataset.charCount);
    if (out) out.textContent = target.value.length + "/650 characters · " + privacyNote;
  }
  if (target.dataset?.draftId) {
    UI.draftMessages[target.dataset.draftId] = target.value;
  }
  if (target.dataset?.obFilter) {
    UI.onboarding[target.dataset.obFilter] = target.value;
    const pos = target.selectionStart;
    render();
    const nextInput = document.querySelector('[data-ob-filter="' + target.dataset.obFilter + '"]');
    if (nextInput) { nextInput.focus(); nextInput.setSelectionRange(pos, pos); }
  }
});

function account() {
  return (
    '<article class="stack-sm">' +
      '<div class="buttons">' + b("Profile & Privacy", "settings", "outline") + b("Share feedback", "feedback", "outline") + b("Sign out", "logout", "quiet") +
      (S.me.suspended ? b("Account security", "security", "outline") : "") + '</div>' +
      (S.me.suspended || S.mine?.some((e) => e.status === "rejected")
        ? form("appeal", field("Tell us why we should look again", "reason", "", 500), "Send request") : "") +
      (S.cases || []).map((c) => "<p>" + esc(caseName(c.kind)) + " · " + esc(caseStatus(c.status)) + "</p>").join("") +
    "</article>"
  );
}

function screen() {
  switch (page) {
    case "home": return homeView();
    case "dashboard": return dashboardView();
    case "onboarding": return onboardingView();
    case "support": return supportIntakeView();
    case "explore": return exploreCommunitiesView();
    case "groups": return groupsWorkspaceView();
    case "search": return searchView();
    case "book": return storiesLibraryView();
    case "story-new": return storyFormView();
    case "mentors": return mentorsView();
    case "journey": return journeyView();
    case "settings": return profileSettingsView();
    case "notifications": return notificationsView();
    case "feedback": return feedbackV2View();
    case "review": return adminDashboardView();
    case "chat": return chat();
    case "write": return writer();
    case "security": return security();
    case "people": return mentorsView();
    case "join":
      return (
        title("Your own space", "We’ll give you a nickname to use with other students. You don’t need an email or your real name. Use fake details for now.") +
        form("join", newPass() + check("I’m 18 or older and agree to the group rules.", "adult", true) +
          "<details><summary>Read the group rules</summary>" + rulesText + "</details>", "Create my space") +
        b("Already joined? Sign in", "login")
      );
    case "login":
      return (
        title("Welcome back", "Enter your nickname and password. If you turned on 2-step login, enter a new code from your code app.") +
        form("login", '<label>Nickname<input name="alias" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="40"></label>' +
          secret("Password", "password") + otp(false), "Continue") +
        '<div class="buttons">' + b("Recover account", "recover", "outline") + b("Use an old login key", "legacy") + '</div>'
      );
    case "legacy":
      return title("Sign in with an old key", "After signing in, set a password in Account security to get a recovery code.") + form("login", secret("Private login key", "key"), "Continue");
    case "recover":
      return (
        title("Recover your account", "Enter your latest recovery code. If you use 2-step login, you’ll also need a current 6-digit code.") +
        form("recover", secret("One-time recovery code", "recovery", "off") + otp(false) + newPass(), "Reset password") +
        b("Return to sign-in", "login")
      );
    case "key":
      return (
        title("Save your recovery code", "Keep this one-time recovery code somewhere safe offline, separate from your password. You won’t see it again.") +
        "<article><h2>" + esc(S.me.alias) + "</h2><code>" + esc(result.recovery) + "</code><p>Never send this code to anyone.</p></article>" +
        b("I saved it. Continue", "continue", "primary")
      );
    case "pair":
      return (
        title("Connect a code app", "Enter this setup key in your code app and finish within 10 minutes.") +
        "<code>" + esc(result.seed) + "</code>" + form("activate", otp(true), "Check and turn on")
      );
    case "remove":
      return (
        title("Delete this account", "This deletes your notes, journey, and chats for good.") +
        form("delete-account", reauth() + check("I understand this can’t be undone.", "confirm", true), "Delete forever")
      );
    case "mine":
      return (
        title("My space", esc(S.me.alias)) +
        '<div class="buttons">' +
          b("New note", "write", "primary") +
          b("Share a story", "story-new", "outline") +
          b("My Journey", "journey", "outline") +
          b("Account security", "security", "outline") +
        '</div>' +
        (S.mine?.map((e) =>
          "<article>" + body(e) + '<div class="buttons">' + b("Edit", "edit", "outline", e.id) + b("Delete", "delete-entry", "quiet", e.id) + '</div></article>'
        ).join("") || "<p>Your private notes and group posts will show up here.</p>") +
        account()
      );
    case "guide":
      return (
        title("Help guide", "Write a short note to get a question to think about. This app checks locally for signs of danger. External AI stays off unless enabled.") +
        (result?.reply ? "<article><h2>" + (result.model ? "AI-picked question" : "Local guide · no AI") + "</h2><p>" + esc(result.reply) + "</p>" +
          (result.stories || []).map((s) => "<p>Student story #" + s.id + "<br>" + esc(s.excerpt) + "</p>").join("") + "</article>" : "") +
        form("guide", prefs() + field("Private note", "body", "", 1000) +
          (S.ai ? check("Let OpenAI pick a question using my topic, help style, and approved story excerpts.", "consent") : "<p>Local guide only. External AI is off.</p>"),
          "Get a question") +
        "<p>Consider talking to a trained counsellor if you need more support.</p>" + helpAside()
      );
    case "how":
      return (
        title("How it works", "Waynexora is for students aged 18+. Use fake details in this pilot. It does not give medical care or emergency help.") +
        "<ol><li>Pick a problem or an interest—no real name needed.</li><li>Explore matching groups, approved student stories, and helpers.</li><li>Chat safely, save useful ideas, and track small steps privately in My Journey.</li></ol>" +
        '<div class="buttons">' + b("Start onboarding", "onboarding", "primary") + b("Explore groups", "explore", "outline") + '</div>'
      );
    case "privacy":
    case "safety":
      return (
        title("Privacy & Safety", "Your nickname hides your real name from other students. People who run this app can access stored data, and reviewers can check reported messages.") +
        "<h2>What stays private</h2><p>Private notes, My Journey entries, and college details stay out of groups, search for other users, and AI requests.</p>" +
        "<h2>Clear boundaries</h2><p>Helpers share personal experience only—no medical diagnoses, prescriptions, guaranteed financial advice, or off-app meetings.</p>" +
        "<h2>How long we keep data</h2><p>Messages clear 30 days after a chat closes. Delete your account anytime under My space → Account security.</p>" +
        helpAside()
      );
    case "rules": return title("Group rules") + "<article>" + (S?.guidelines_text ? "<p>" + esc(S.guidelines_text) + "</p>" : rulesText) + "</article>";
    case "help": return title("Urgent help") + helpAside();
    default: return title("Page not found");
  }
}

function render() {
  let u = S?.me;
  const unread = S?.unread_notifications || 0;
  $("header").innerHTML =
    b("<i></i>Waynexora", u ? "dashboard" : "home", "logo") +
    '<nav aria-label="Main" id="navigation">' +
      link("Home", u ? "dashboard" : "home") +
      link("Find support", "support") +
      link("Groups", "explore") +
      link("Stories", "book") +
      link("Mentors", "mentors") +
      (u ? link("Chat", "chat") + link("My Journey", "journey") : link("How it works", "how") + link("Safety", "safety")) +
    '</nav>' +
    '<div class="account-links">' +
      b(icon("search"), "search", "icon-btn quiet", "", 'aria-label="Search"') +
      (u ? b(icon("bell") + '<span class="dot-count bell-badge"' + (unread ? "" : " hidden") + ">" + (unread || "") + "</span>", "notifications", "icon-btn quiet", "", 'aria-label="Notifications"') +
           b("My space", "mine", "outline")
         : b("Sign in", "login", "quiet") + b("Get started", "onboarding", "primary desktop-join")) +
      '<button id="menu-toggle" class="icon-btn" aria-label="Menu" aria-controls="navigation" aria-expanded="false">' + icon("menu") + '</button>' +
    '</div>';

  // Mobile bottom navigation bar (5 primary targets)
  const mb = $("#mobile-bottom");
  if (mb) {
    mb.innerHTML = [
      [u ? "dashboard" : "home", "home", "Home"],
      ["groups", "people", "Groups"],
      ["chat", "chat", "Chat"],
      ["explore", "compass", "Explore"],
      [u ? "mine" : "join", "user", u ? "My space" : "Join"],
    ].map(([to, ic, lbl]) =>
      b(icon(ic) + '<span>' + lbl + '</span>', to, "", "", page === to ? 'aria-current="page"' : "")
    ).join("");
  }

  for (const button of document.querySelectorAll("header [data-to]")) {
    if (button.dataset.to === page) button.setAttribute("aria-current", "page");
  }

  $("footer").innerHTML =
    b("Privacy & Safety", "safety") +
    b("Rules", "rules") +
    b("Urgent help", "help") +
    b("Guide", "guide") +
    (u ? b("Feedback", "feedback") + b("Settings", "settings") + b("Sign out", "logout") + (u.role !== "member" && u.mfa ? b("Review", "review") : "") : b("How it works", "how"));

  const wide = ["home", "groups", "explore", "review"].includes(page);
  main.className = page === "home" ? "" : (wide ? "wide" : "inner");
  main.innerHTML = u?.suspended && !["security", "key", "remove", "pair", "help"].includes(page)
    ? title("Account paused") + account()
    : screen();
  document.title = page === "home" ? "Waynexora | Someone has been where you are" : (main.querySelector("h1")?.textContent || "Waynexora") + " | Waynexora";
  if ($("canvas") && typeof orbit === "function") orbit($("canvas"));
  document.querySelectorAll(".log").forEach((n) => (n.scrollTop = n.scrollHeight));
  sync();
}

function notice(msg = "") { $("#notice").textContent = msg; }
async function api(a, d) {
  let r = await fetch("/api/" + a, d ? {
    method: "POST",
    headers: { "X-Waynexora": "1", "X-Session": S?.binding || "", "Content-Type": "application/json" },
    body: JSON.stringify(d),
  } : {}).catch(() => { throw Error("We couldn’t connect to Waynexora. Check your internet and try again."); });
  let out = await r.json().catch(() => { throw Error("We couldn’t load the reply. Please try again."); });
  if (!r.ok && ["login", "recover", "enroll", "change", "activate", "revoke", "rotate", "delete-account"].includes(a) && r.status === 403)
    throw Error("Check your login details. If you use a code app, wait for a new code and try again.");
  if (!r.ok) throw Error(out.error || "Please try again.");
  return out;
}

let reviewTimer;
function lockReview() { if (page !== "review") return; S.me.staff_verified = false; go("mine"); notice("Your review login timed out. Open Review to check again."); }

function go(to, pushHistory = true) {
  clearTimeout(reviewTimer);
  if (to === "review" && S.review_seconds) reviewTimer = setTimeout(lockReview, S.review_seconds * 1000);
  notice();
  if (to !== "review") { for (const f of ["pending", "reports", "metrics", "audit"]) delete S[f]; UI.adminOverview = null; }
  const publicPages = ["home", "onboarding", "support", "explore", "groups", "search", "book", "mentors", "join", "login", "recover", "legacy", "how", "rules", "privacy", "safety", "help"];
  if (!S.me && !publicPages.includes(to)) { next = to; to = "join"; }
  if (!["key", "pair"].includes(to) && (result?.recovery || result?.seed)) result = null;
  page = to;
  if (pushHistory && location.hash !== "#" + to) history.pushState({ page: to }, "", "#" + to);
  render();
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
window.addEventListener("popstate", (e) => {
  const target = e.state?.page || location.hash.slice(1) || "home";
  go(target, false);
});

async function passkey(action, data) {
  const create = action === "register-begin";
  const parse = create ? "parseCreationOptionsFromJSON" : "parseRequestOptionsFromJSON";
  if (!window.PublicKeyCredential?.[parse] || !PublicKeyCredential.prototype.toJSON)
    throw Error("Use an up-to-date browser with passkey support.");
  const options = await api(action, data);
  const publicKey = PublicKeyCredential[parse](options.publicKey);
  const cred = await navigator.credentials[create ? "create" : "get"]({ publicKey });
  closeEvents();
  try { await api(create ? "register-finish" : "verify-finish", { credential: cred.toJSON() }); }
  catch (err) { sync(); throw err; }
}

async function load(to, reviewPage = 0) {
  const updated = await api("state");
  S = updated;
  if (updated.preferences?.theme) applyTheme(updated.preferences.theme);
  if (to === "review" && updated.me?.mfa && !updated.me.suspended && updated.me.role !== "member") {
    if (!updated.me.passkey) throw Error("Ask the site owner to set up your passkey.");
    if (!updated.me.staff_verified) { await passkey("verify-begin", {}); return load("review", reviewPage); }
    const review = await api("review", { page: reviewPage });
    Object.assign(updated, review);
    if (updated.me.role === "admin") UI.adminOverview = await api("admin-overview", {});
  } else if (to === "review") to = "mine";
  if (["explore", "groups"].includes(to)) {
    const res = await api("community-list", UI.commFilter);
    UI.communities = res.communities;
    if (to === "groups" && !UI.communityDetail && res.communities.length) {
      await openCommunity(res.communities[0].id, false);
    }
  }
  if (to === "book") {
    const res = await api("stories-list", { topic: UI.storyTopic, query: UI.storyQuery, mine: UI.storiesMode === "mine", saved: UI.storiesMode === "saved" });
    UI.stories = res.items;
  }
  if (to === "mentors" || to === "people") {
    const res = await api("mentor-list", { topic: UI.mentorTopic, language: UI.mentorLang, support: UI.mentorSupport, available: UI.mentorAvail });
    UI.mentors = res.mentors;
    if (updated.me) {
      UI.myMentorApp = await api("mentor-my-application", {});
      UI.sessions = (await api("session-list", {})).sessions;
    }
  }
  if (to === "journey" && updated.me) UI.journeyData = await api("journey-load", {});
  if (to === "notifications" && updated.me) {
    const nres = await api("notifications-list", {});
    UI.notifications = nres.notifications;
    S.unread_notifications = nres.unread;
  }
  if (to === "search" && updated.me) UI.searchHistory = (await api("search-history", {})).history;
  if (to === "dashboard" && updated.me && !UI.recommendations) UI.recommendations = await api("recommend", {});
  go(to);
}

async function openCommunity(cid, switchPage = true) {
  const detail = await api("community-detail", { community_id: cid });
  UI.communityDetail = detail;
  const firstChan = detail.channels.find((c) => c.slug === "general-discussion") || detail.channels[0];
  if (firstChan) UI.channelPosts = await api("channel-posts", { channel_id: firstChan.id });
  if (switchPage) go("groups");
}

async function send(a, d) {
  const rotates = ["change", "recover", "rotate", "revoke", "activate", "logout", "delete-account"].includes(a);
  if (rotates) closeEvents();
  let r;
  try { r = await api(a, d); } catch (err) { if (rotates) sync(); throw err; }
  if (a === "message") {
    if (r.held) { notice("Your message wasn’t sent. See Urgent help below."); return; }
    delete UI.draftMessages[d.id];
    delete UI.replyTo[d.id];
    const area = $("#thread" + d.id + " textarea");
    if (area) { area.value = ""; area.focus(); }
    notice();
    if (!events || events.readyState !== 1) updateChats((await api("state")).requests || []);
    return;
  }
  if (["change", "recover", "rotate"].includes(a)) next = "security";
  if (["logout", "delete-account"].includes(a)) {
    query = ""; edit = {}; next = "dashboard"; UI.recommendations = null; UI.communityDetail = null;
  }
  result = r;
  await load({ join: "key", recover: "key", change: "key", rotate: "key", enroll: "pair", activate: "security", login: "dashboard", entry: "mine", logout: "home", "delete-account": "home", request: "chat", guide: "guide" }[a] || page);
  if (r.urgent && a !== "guide" && a !== "message" && a !== "flag") { main.insertAdjacentHTML("afterbegin", helpAside()); }
  else if (!["join", "login", "logout", "guide", "delete-account"].includes(a)) notice("Saved.");
}

function toggleMenu(open) {
  const button = $("#menu-toggle");
  if (!button) return;
  button.setAttribute("aria-expanded", String(open));
  button.innerHTML = icon(open ? "close" : "menu");
  $("#navigation").classList.toggle("open", open);
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!$("#modal-root").hidden) closeModal();
    else if ($("#navigation.open")) { toggleMenu(false); $("#menu-toggle").focus(); }
  }
});

document.addEventListener("change", (event) => {
  if (!event.target.matches('[name="visibility"]')) return;
  const f = event.target.form;
  const perm = f?.querySelector(".permissions");
  if (!perm) return;
  const shared = event.target.value === "community";
  perm.hidden = !shared;
  if (f.elements.consent) f.elements.consent.required = shared;
  if (!shared) for (const box of perm.querySelectorAll("input")) box.checked = false;
});

document.addEventListener("click", async (ev) => {
  if (ev.target.closest("[data-close-modal]") || ev.target === $("#modal-root")) { closeModal(); return; }
  if (ev.target.closest("#menu-toggle")) { toggleMenu(!$("#navigation.open")); return; }
  if (ev.target.closest("[data-toggle-drawer]")) { UI.drawerOpen = !UI.drawerOpen; render(); return; }
  const supBtn = ev.target.closest("[data-pick-support]");
  if (supBtn) { UI.intakeSupport = supBtn.dataset.pickSupport; render(); return; }
  const obT = ev.target.closest("[data-ob-toggle]");
  if (obT) {
    const k = obT.dataset.obToggle, v = obT.dataset.val;
    const arr = UI.onboarding[k];
    UI.onboarding[k] = arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
    render(); return;
  }
  const obS = ev.target.closest("[data-ob-set]");
  if (obS) { UI.onboarding[obS.dataset.obSet] = obS.dataset.val; render(); return; }

  if ($("#navigation.open")) toggleMenu(false);
  let el = ev.target.closest("[data-to]");
  if (!el) return;
  let a = el.dataset.to, rawId = el.dataset.id, id = Number(rawId);
  try {
    if (a === "sample-journey") return openModal(sampleJourneyHtml(rawId), "Sample journey");
    if (a === "intent-problem") return go("support");
    if (a === "intent-interest") return load("explore");
    if (a === "intent-help") return (UI.mentorTab = "apply", load("mentors"));
    if (a === "intent-explore") return load("book");
    if (a === "ob-prev") { UI.onboarding.step = Math.max(0, UI.onboarding.step - 1); return render(); }
    if (a === "ob-next") {
      if (UI.onboarding.step === 5) {
        UI.onboarding.language = document.querySelector('[name="ob_language"]')?.value || UI.onboarding.language;
        UI.onboarding.availability = document.querySelector('[name="ob_availability"]')?.value || UI.onboarding.availability;
        UI.onboarding.support_format = document.querySelector('[name="ob_format"]')?.value || UI.onboarding.support_format;
        const av = document.querySelector('[name="ob_avoid"]')?.value || "";
        UI.onboarding.avoid_topics = av.split(",").map((x) => x.trim()).filter(Boolean);
        UI.recommendations = await api("recommend", UI.onboarding);
      }
      UI.onboarding.step = Math.min(6, UI.onboarding.step + 1);
      return render();
    }
    if (a === "onboarding-finish") {
      const res = await api("preferences-save", { ...UI.onboarding, complete_onboarding: true });
      UI.recommendations = res.recommendations;
      notice("Preferences saved.");
      return load("dashboard");
    }
    if (a === "suggest-interest") {
      const v = $("#suggest-interest-input")?.value?.trim();
      if (v) { await api("interest-suggest", { name: v }); notice("Thanks! Suggested interest sent."); }
      return;
    }
    if (a === "set-theme") {
      applyTheme(rawId);
      if (S?.me) await api("theme-save", { theme: rawId });
      return render();
    }
    if (a === "community-open") { await openCommunity(id, true); UI.drawerOpen = false; return render(); }
    if (a === "channel-open") {
      UI.channelPosts = await api("channel-posts", { channel_id: id });
      UI.drawerOpen = false;
      return render();
    }
    if (a === "channel-mark-read") {
      const top = UI.channelPosts?.items?.[0]?.id || 0;
      await api("channel-read", { channel_id: id, last_read_id: top });
      await openCommunity(UI.communityDetail.community.id, false);
      notice("Marked as read."); return render();
    }
    if (a === "community-join" || a === "community-leave") {
      await api("community-join", { community_id: id, join: a === "community-join" });
      notice(a === "community-join" ? "Joined group." : "Left group.");
      if (page === "groups") await openCommunity(id, false);
      return load(page);
    }
    if (a === "community-mute") {
      await api("community-pref", { community_id: id, muted: !UI.communityDetail.community.muted });
      await openCommunity(id, false); return render();
    }
    if (a === "request-group-modal") {
      return openModal(form("community-request", field("Group name", "name", "", 80, true) + field("What is this group for?", "description", "", 400, true) + field("Why is it needed? (optional)", "reason", "", 400, false), "Send request"), "Request a new group");
    }
    if (a === "pin-toggle") {
      await api("pin-entry", { entry_id: id, pinned: el.dataset.pinned === "1" });
      if (UI.channelPosts?.channel?.id) UI.channelPosts = await api("channel-posts", { channel_id: UI.channelPosts.channel.id });
      return render();
    }
    if (a === "stories-tab") { UI.storiesMode = rawId; return load("book"); }
    if (a === "story-journey") {
      const s = UI.stories.find((x) => x.id === id);
      if (s) openModal(storyJourneyModal(s), "Student journey");
      return;
    }
    if (a === "story-withdraw") { await api("story-withdraw", { id }); notice("Story withdrawn."); return load("book"); }
    if (a === "bookmark-entry") {
      const res = await api("bookmark", { item_type: "entry", item_id: id });
      notice(res.saved ? "Saved to bookmarks." : "Removed from bookmarks.");
      if (page === "book") return load("book");
      if (UI.channelPosts?.channel?.id) UI.channelPosts = await api("channel-posts", { channel_id: UI.channelPosts.channel.id });
      return render();
    }
    if (a === "mentor-tab") { UI.mentorTab = rawId; return load("mentors"); }
    if (a === "mentor-slot-delete") { await api("mentor-slot-delete", { id }); return load("mentors"); }
    if (a === "session-book-modal") {
      return openModal(form("session-book", '<input type="hidden" name="alias" value="' + esc(rawId) + '">' +
        field("Topic", "topic", "Student support", 80, true) +
        field("Preferred date & time (e.g. 2027-01-05 18:00)", "scheduled_start", "2027-01-05 18:00", 40, true) +
        select("Duration", "duration_min", ["15", "30", "45", "60"], "30") +
        field("Short note (optional)", "note", "", 400, false), "Request free session"), "Book text session with " + rawId);
    }
    if (["session-accept", "session-decline", "session-cancel", "session-complete"].includes(a)) {
      await api("session-update", { id, status: { "session-accept": "accepted", "session-decline": "declined", "session-cancel": "cancelled", "session-complete": "completed" }[a] });
      notice("Session updated."); return load("mentors");
    }
    if (a === "session-feedback-modal") {
      return openModal(form("session-feedback", '<input type="hidden" name="id" value="' + id + '">' +
        select("Was the session helpful?", "rating", ["Helpful", "Somewhat helpful", "Not helpful"], "Helpful") +
        field("Private note (optional)", "note", "", 400, false), "Send feedback"), "Session feedback");
    }
    if (a === "quick-mood") {
      await api("journey-log-save", { entry_type: "checkin", mood: rawId, title: "Daily check-in: " + rawId });
      notice("Logged privately in My Journey."); return;
    }
    if (a === "goal-step") {
      const g = UI.journeyData.goals.find((x) => x.id === id);
      if (g) { await api("journey-goal-save", { ...g, current_value: Math.min(g.target_value, g.current_value + 1) }); return load("journey"); }
      return;
    }
    if (a === "goal-delete") { await api("journey-goal-delete", { id }); return load("journey"); }
    if (a === "log-delete") { await api("journey-log-delete", { id }); return load("journey"); }
    if (a === "journey-export") {
      const data = await api("journey-export", {});
      const l = document.createElement("a");
      l.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      l.download = "waynexora-my-journey.json"; l.click();
      setTimeout(() => URL.revokeObjectURL(l.href), 1000); return;
    }
    if (a === "notif-read") { await api("notifications-read", { id }); return load("notifications"); }
    if (a === "notif-read-all") { await api("notifications-read", { id: "all" }); return load("notifications"); }
    if (a === "notif-clear") { await api("notifications-clear", {}); return load("notifications"); }
    if (a === "search-rerun") { UI.searchQuery = rawId; UI.searchResults = await api("search", { query: rawId, type: UI.searchType, sort: UI.searchSort }); return render(); }
    if (a === "search-clear") { await api("search-history-clear", {}); UI.searchHistory = []; return render(); }
    if (a === "admin-tab") { UI.adminTab = rawId; return render(); }
    if (a === "admin-mentor-approve" || a === "admin-mentor-reject") {
      await api("admin-mentor-review", { id, decision: a === "admin-mentor-approve" ? "approved" : "rejected" });
      notice("Decision saved."); return load("review");
    }
    if (a === "admin-comm-req-approve" || a === "admin-comm-req-reject") {
      await api("admin-community-request-review", { id, status: a === "admin-comm-req-approve" ? "approved" : "rejected" });
      notice("Request updated."); return load("review");
    }
    if (a === "mod-note-modal") {
      return openModal(form("mod-note", '<input type="hidden" name="case_id" value="' + id + '">' + field("Reviewer note", "note", "", 400, true), "Save note"), "Add reviewer note");
    }
    if (a === "msg-reply") { const [rid, mid] = rawId.split(":").map(Number); UI.replyTo[rid] = mid; return render(); }
    if (a === "msg-reply-cancel") { delete UI.replyTo[id]; return render(); }
    if (a === "msg-react") { const [rid, mid] = rawId.split(":").map(Number); await api("message-react", { id: rid, message_id: mid, emoji: "❤️" }); return updateChats((await api("state")).requests || []); }
    if (a === "msg-edit") {
      const [rid, mid] = rawId.split(":").map(Number);
      const nextText = prompt("Edit your message:");
      if (nextText) { await api("message-edit", { id: rid, message_id: mid, body: nextText }); return updateChats((await api("state")).requests || []); }
      return;
    }
    if (a === "msg-delete") {
      const [rid, mid] = rawId.split(":").map(Number);
      if (confirm("Delete this message?")) { await api("message-delete", { id: rid, message_id: mid }); return updateChats((await api("state")).requests || []); }
      return;
    }
    if (a === "continue") { result = null; return await load(next); }
    if (a === "edit") { edit = S.mine.find((x) => x.id === id); return go("write"); }
    if (a === "write") { edit = {}; if (!S.me) next = "write"; }
    if (a === "logout") return await send(a, {});
    if (a.startsWith("delete-")) { if (confirm("Delete this note and all its replies? You can’t undo this.")) await send(a, { id, confirm: true }); return; }
    if (["explore", "groups", "book", "mentors", "people", "journey", "notifications", "search", "dashboard", "review"].includes(a)) return await load(a, id || 0);
    if (a === "older") {
      const log = $("#thread" + id + " .log"), btn = $("#thread" + id + " [data-to=older]");
      btn.disabled = true;
      try {
        const earlier = await api("history", { id, before: Number(log.firstElementChild.dataset.mid) });
        log.insertAdjacentHTML("afterbegin", earlier.messages.map((m) => bubble(m, id)).join(""));
        if (!earlier.more) btn.remove();
      } finally { btn.disabled = false; }
      return;
    }
    if (a === "refresh") {
      if (events?.readyState === 2) closeEvents();
      let latest = await api("state");
      if (latest.me?.alias !== S.me.alias || latest.me.suspended) return location.reload();
      updateChats(latest.requests); sync(); return;
    }
    if (["accepted", "declined", "closed"].includes(a)) {
      if (a !== "accepted" && !confirm("End contact with this person? You won’t be able to chat again in this app.")) return;
      return await send("respond", { id, status: a });
    }
    if (a === "flag" || a === "report") {
      const reason = prompt("Why are you reporting this? If you’re in danger right now in India, call 112.");
      if (!reason) return;
      return await send(a, a === "flag" ? { reason, id: Number($('[data-mid="' + id + '"]').closest("article").id.slice(6)), message: id } : { reason, id });
    }
    if (["approve", "reject"].includes(a)) return await send(a, { id, revision: S.pending.find((e) => e.id === id).revision });
    if (["block", "suspend", "restore", "resolve", "react", "escalate"].includes(a)) {
      const prompts = { block: "Block this person and end contact for good?", suspend: "Pause this account and close its chats?", restore: "Turn this account back on?", resolve: "Mark this case as done?", escalate: "Send this case to an admin?" };
      if (prompts[a] && !confirm(prompts[a])) return;
      await send(a, { id });
      if (a === "react" && UI.channelPosts?.channel?.id) { UI.channelPosts = await api("channel-posts", { channel_id: UI.channelPosts.channel.id }); render(); }
      return;
    }
    if (a === "export") {
      const l = document.createElement("a");
      l.href = URL.createObjectURL(new Blob([JSON.stringify(S.metrics || UI.adminOverview?.analytics, null, 2)], { type: "application/json" }));
      l.download = "aggregate.json"; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 1000); return;
    }
    go(a);
  } catch (e) { notice(e.message); }
});

document.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  let f = ev.target, a = f.dataset.action, d = Object.fromEntries(new FormData(f));
  for (let c of f.querySelectorAll("[type=checkbox]")) d[c.name] = c.checked;
  if ("repeat" in d) { if (d.repeat !== d.password) return notice("The passwords don’t match."); delete d.repeat; }
  if (f.dataset.id) d.id = Number(f.dataset.id);
  let submit = f.querySelector("button.primary, button[type=submit]");
  if (submit) submit.disabled = true;
  notice("Working…");
  try {
    if (a === "quick-intake") {
      UI.intakeArea = d.area; UI.intakeText = d.description || "";
      UI.intakeResults = matchSampleMentors(d.area, d.description);
      notice("Updated sample examples below."); return render();
    }
    if (a === "problem-intake") {
      UI.intakeArea = d.area; UI.intakeText = d.description || ""; UI.intakeSupport = d.support_pref;
      if (S.me) { const res = await api("problem-intake", d); UI.recommendations = res.recommendations; }
      else UI.recommendations = await api("recommend", d);
      notice("Matches updated."); return render();
    }
    if (a === "comm-filter") { UI.commFilter = d; return await load("explore"); }
    if (a === "channel-post") {
      await api("channel-post", { channel_id: d.id, title: d.title, body: d.body, consent: d.consent, client_id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) });
      UI.channelPosts = await api("channel-posts", { channel_id: d.id });
      notice("Sent for review."); return render();
    }
    if (a === "community-request") { await api("community-request", d); closeModal(); notice("Group request sent."); return; }
    if (a === "unified-search") {
      UI.searchQuery = d.query || ""; UI.searchType = d.type; UI.searchSort = d.sort;
      UI.searchResults = await api("search", d);
      if (S.me) UI.searchHistory = (await api("search-history", {})).history;
      return render();
    }
    if (a === "stories-filter") { UI.storyTopic = d.topic; UI.storyQuery = d.query || ""; return await load("book"); }
    if (a === "story-save") {
      await api("story-save", d);
      notice("Story saved."); return await load("book");
    }
    if (a === "mentor-filter") {
      UI.mentorTopic = d.topic || ""; UI.mentorLang = d.language || ""; UI.mentorSupport = d.support || ""; UI.mentorAvail = Boolean(d.available);
      return await load("mentors");
    }
    if (a === "mentor-apply") {
      d.topics = (d.topics || "").split(",").map((x) => x.trim()).filter(Boolean);
      d.languages = (d.languages || "").split(",").map((x) => x.trim()).filter(Boolean);
      d.checklist = [d.ck1, d.ck2, d.ck3, d.ck4].filter(Boolean).map((_, idx) => "item-" + idx);
      await api("mentor-apply", d);
      notice("Application submitted for human review."); return await load("mentors");
    }
    if (a === "mentor-profile-save") {
      d.experience_tags = (d.experience_tags || "").split(",").map((x) => x.trim()).filter(Boolean);
      d.languages = (d.languages || "").split(",").map((x) => x.trim()).filter(Boolean);
      await api("mentor-profile-save", d);
      notice("Profile updated."); return await load("mentors");
    }
    if (a === "mentor-slot-add") { await api("mentor-slot-add", d); notice("Slot added."); return await load("mentors"); }
    if (a === "session-book") {
      d.duration_min = Number(d.duration_min);
      await api("session-book", d);
      closeModal(); notice("Session request sent."); return await load("mentors");
    }
    if (a === "session-feedback") { d.id = Number(d.id); await api("session-feedback", d); closeModal(); notice("Feedback saved."); return await load("mentors"); }
    if (a === "journey-goal-save") { d.target_value = Number(d.target_value); await api("journey-goal-save", d); notice("Goal added."); return await load("journey"); }
    if (a === "journey-log-save") { await api("journey-log-save", d); notice("Added to timeline."); return await load("journey"); }
    if (a === "profile-save") { await api("profile-save", d); notice("Profile saved."); return await load("settings"); }
    if (a === "privacy-save") { await api("preferences-save", { ...(S.preferences || {}), ...d }); notice("Privacy settings saved."); return await load("settings"); }
    if (a === "notifications-prefs") { await api("notifications-prefs", d); notice("Preferences saved."); return await load("notifications"); }
    if (a === "feedback-v2") { await api("feedback-v2", d); notice("Thanks! Feedback saved."); return await load("feedback"); }
    if (a === "admin-community-save") { d.tags = (d.tags || "").split(",").map((x) => x.trim()).filter(Boolean); await api("admin-community-save", d); notice("Group created."); return await load("review"); }
    if (a === "admin-announcement-save" || a === "admin-resource-save" || a === "admin-guidelines-save" || a === "mod-note") {
      if (d.case_id) d.case_id = Number(d.case_id);
      await api(a, d); closeModal(); notice("Saved."); return await load("review");
    }
    if (a === "message") {
      d.client_id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
      if (UI.replyTo[d.id]) d.reply_to = UI.replyTo[d.id];
    }
    if (a === "entry") {
      d.kind = edit.kind || "problem";
      if (d.kind === "reply") Object.assign(d, { parent: edit.parent, visibility: "community", title: "Reply", topic: edit.topic, goal });
    }
    if (a === "register-begin") { await passkey(a, d); return await load("security"); }
    await send(a, d);
  } catch (e) { notice(e.message); }
  finally { if (submit) submit.disabled = false; }
});

api("state").then(async (s) => {
  S = s;
  if (s.preferences?.theme) applyTheme(s.preferences.theme);
  const start = location.hash.slice(1) || (s.me ? "dashboard" : "home");
  await load(start);
}).catch(() => notice("Couldn’t load Waynexora. Refresh to try again."));
