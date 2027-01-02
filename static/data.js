"use strict";
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const paths = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  write: "M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4 M13 20h8",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  people: "M15 21v-2a6 6 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q6 3 0 7M18 15q4 1 4 6",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 15v2",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M5 19L19 5",
  chat: "M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-9l-6 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 9h8M8 13h5",
  spark: "M12 2Q13 11 22 12 13 13 12 22 11 13 2 12 11 11 12 2",
  search: "M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm10 2-4.35-4.35",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9zm-4 12a2 2 0 0 1-4 0",
  compass: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4 8-2.5 4.5L9 17l2.5-4.5z",
  heart: "M12 21s-7-4.4-9.2-9C1.1 8.4 3.5 5 7 5c2 0 3.5 1.1 5 2.7C13.5 6.1 15 5 17 5c3.5 0 5.9 3.4 4.2 7-2.2 4.6-9.2 9-9.2 9z",
  shield: "M12 3l8 4v5c0 5-3.4 8.5-8 9-4.6-.5-8-4-8-9V7z",
  bolt: "M13 2 3 14h7l-1 8 10-12h-7z",
  code: "M8 9l-4 3 4 3m8-6 4 3-4 3M14 5l-4 14",
  clock: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5v5l3 2",
  sun: "M12 4V2m0 20v-2m8-8h2M2 12h2m13.7-5.7 1.4-1.4M4.9 19.1l1.4-1.4m11.4 0 1.4 1.4M4.9 4.9l1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  moon: "M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z",
  bookmark: "M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z",
  check: "M5 13l4 4L19 7",
  rocket: "M5 19c1-4 4-7 8-8l5-5 1 6-6 6-4 1-4 0z",
  briefcase: "M4 8h16v11H4zM9 8V5h6v3",
  wallet: "M3 7h18v12H3zM16 13h2",
  mic: "M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zm-6 9a6 6 0 0 0 12 0m-6 6v3",
  hash: "M4 9h16M4 15h16M10 3 8 21M16 3l-2 18",
  plus: "M12 5v14M5 12h14",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8-3-2 1-1 3 1 2-2 2-2-1-3 1-1 2H9l-1-2-3-1-2 1-2-2 1-2-1-3-2-1V9l2-1 1-3-1-2 2-2 2 1 3-1 1-2h3l1 2 3 1 2-1 2 2-1 2 1 3 2 1z",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  (paths[k] || paths.spark) +
  '"/></svg>';
const b = (label, to, cls = "quiet", id = "", extra = "") =>
  '<button type="button" class="' + cls + '" data-to="' + esc(to) + '" data-id="' + esc(id) + '" ' + extra + ">" + label + "</button>";
const link = (label, to) => b(label, to, page === to ? "active" : "quiet");
const field = (label, name, value = "", max = 100, required = true, placeholder = "") =>
  "<label>" + label + (max > 100
    ? '<textarea name="' + name + '" maxlength="' + max + '" ' + (placeholder ? 'placeholder="' + esc(placeholder) + '" ' : "") + (required ? "required" : "") + ">" + esc(value) + "</textarea>"
    : '<input name="' + name + '" maxlength="' + max + '" value="' + esc(value) + '" ' + (placeholder ? 'placeholder="' + esc(placeholder) + '" ' : "") + (required ? "required" : "") + ">") + "</label>";
const check = (label, name, required = false, on = false) =>
  '<label class="check"><input type="checkbox" name="' + name + '" ' + (required ? "required " : "") + (on ? "checked" : "") + ">" + label + "</label>";
const select = (label, name, list, val = "") =>
  "<label>" + label + '<select name="' + name + '">' + list.map((x) => {
    const v = typeof x === "object" ? x.value : x;
    const t = typeof x === "object" ? x.label : x;
    return '<option value="' + esc(v) + '" ' + (v === val ? "selected" : "") + ">" + esc(t) + "</option>";
  }).join("") + "</select></label>";
const form = (a, html, label, id = "") =>
  '<form data-action="' + esc(a) + '" data-id="' + esc(id) + '">' + html + '<button class="primary" type="submit">' + label + "</button></form>";
const empty = (t) => '<article class="panel-soft"><p>' + t + "</p></article>";
const avatar = (initials, color = "violet") =>
  '<span class="avatar av-' + esc(color) + '" aria-hidden="true">' + esc(initials || "W") + "</span>";
const privacyNote = "Leave out names, phone numbers, links, and anything that shows who you or someone else is.";

// Clearly labeled fictional sample journeys adapted from the Problem Solver prototype.
const SAMPLE_MENTORS = [
  {
    id: "sample-samira",
    initials: "SM",
    color: "violet",
    name: "Samira M.",
    subtitle: "Family caregiving · University student",
    areas: ["Family and caregiving", "Education and examinations", "College life"],
    keywords: ["caregiving", "family", "college", "study", "time", "hospital", "parents", "pressure"],
    tags: ["Caregiving", "Student life", "Time management"],
    quote: "I thought I had to carry college and family responsibilities alone. Talking to someone who had been there helped me build a realistic plan.",
    story: "During my second year of university, I helped care for a family member while keeping up with exams and assignments. For months I felt guilty when I rested and behind when I studied. Breaking my week into honest blocks—and asking my faculty for one extension early—changed everything.",
    learned: ["Ask for flexibility before you fall behind", "Keep one non-negotiable rest window", "Separate urgent tasks from guilt", "Accept small help from classmates"],
    boundaries: "I can share how I talked with professors and balanced daily routines. I cannot give medical, legal, or family-counselling advice.",
    sample: true,
  },
  {
    id: "sample-aarav",
    initials: "AK",
    color: "teal",
    name: "Aarav K.",
    subtitle: "Exam preparation · Fitness habits",
    areas: ["Education and examinations", "Fitness and habits"],
    keywords: ["exam", "exams", "study", "fitness", "gym", "workout", "habit", "consistency", "routine", "competitive"],
    tags: ["Exam prep", "Fitness", "Consistency"],
    quote: "When exam pressure hit, I quit working out completely and felt worse. Shrinking my workout to 15 minutes kept both habits alive.",
    story: "While preparing for competitive exams, I believed I had to choose between studying all day or staying active. Dropping exercise left me tired and unfocused. Switching to a tiny 15-minute routine before study blocks helped me stay steady without losing revision time.",
    learned: ["Shrink habits instead of dropping them", "Plan tomorrow's 3 priorities at night", "Short walks beat scrolling during breaks", "Compare against yesterday, not toppers"],
    boundaries: "I can share study schedules and habit tips that worked for me. I am not a fitness coach, nutritionist, or medical professional.",
    sample: true,
  },
  {
    id: "sample-nisha",
    initials: "ND",
    color: "indigo",
    name: "Nisha D.",
    subtitle: "Career transition · First-generation graduate",
    areas: ["Career and work", "Money and financial challenges", "Personal growth and life changes"],
    keywords: ["career", "job", "startup", "money", "finance", "family", "degree", "placement", "internship", "confusion"],
    tags: ["Career change", "Family", "Planning"],
    quote: "Choosing between a safe job, higher studies, and a startup felt overwhelming until I wrote down my real risks and talked it through.",
    story: "Being the first in my family to finish college made every career decision feel permanent. I mapped my monthly expenses, spoke to three seniors across different paths, and gave myself a six-month trial goal instead of trying to pick a forever plan at 21.",
    learned: ["Test paths with small internships or projects", "Build a simple budget buffer first", "Ask seniors what they dislike about a role", "Decisions can be updated later"],
    boundaries: "I share personal career planning lessons only. I am not a financial advisor, recruiter, or legal specialist.",
    sample: true,
  },
  {
    id: "sample-dev",
    initials: "DP",
    color: "amber",
    name: "Dev P.",
    subtitle: "Family health journey · Care partner",
    areas: ["Family and caregiving", "Health experiences"],
    keywords: ["health", "hospital", "family", "illness", "care", "parents", "tired", "burnout"],
    tags: ["Health journey", "Care partner", "Support"],
    quote: "Hospital visits and waiting for news drained my energy. Writing simple checklists stopped me from forgetting important questions.",
    story: "When a parent spent weeks in and out of the hospital, I struggled to keep track of updates while studying. A shared notes checklist and leaning on one trusted friend made the hardest weeks feel less chaotic.",
    learned: ["Write questions down before appointments", "Lean on one trusted friend for check-ins", "Track sleep when days run together", "Feelings of fear are normal"],
    boundaries: "I cannot diagnose conditions or advise on treatments. Please speak with qualified doctors for any health decision.",
    sample: true,
  },
  {
    id: "sample-ria",
    initials: "RB",
    color: "rose",
    name: "Ria B.",
    subtitle: "Study pressure · Personal wellbeing",
    areas: ["Education and examinations", "Personal growth and life changes", "Emotional wellbeing", "Social difficulties"],
    keywords: ["lonely", "loneliness", "friends", "pressure", "overthinking", "self-doubt", "confidence", "college", "fresher"],
    tags: ["Study pressure", "Belonging", "Wellbeing"],
    quote: "First year felt lonely even in a crowded classroom. Going back to the same club three times made faces feel familiar.",
    story: "After moving to a new city for college, I ate alone for weeks and assumed everyone else already had close friends. Once I started showing up to the same small hobby club every week and messaging one classmate about notes, real friendships followed slowly.",
    learned: ["Familiarity grows across repeated visits", "Small conversations count as progress", "Name the feeling instead of judging it", "One real friend beats a big crowd"],
    boundaries: "I share student wellbeing and belonging reflections. I am not a therapist or emergency service.",
    sample: true,
  },
];

const INTEREST_OPTIONS = [
  "Technology", "Artificial intelligence", "Coding", "Entrepreneurship", "Business", "Startups",
  "Finance", "Investing", "Fitness", "Sports", "Music", "Gaming", "Photography", "Content creation",
  "Reading", "Writing", "Art and design", "Travel", "Personal development", "Psychology",
  "Public speaking", "Leadership", "Education", "Competitive exams", "Career development",
  "Social connections", "Relationships", "Spirituality", "Health and wellbeing", "Other interests",
];

const CHALLENGE_OPTIONS = [
  "Self-doubt", "Low confidence", "Loneliness", "Making friends", "Social anxiety",
  "Academic pressure", "Examination stress", "Career confusion", "Internship difficulties",
  "Placement preparation", "Family expectations", "Financial difficulties", "Relationship problems",
  "Breakups", "Communication difficulties", "Procrastination", "Lack of motivation", "Overthinking",
  "Time management", "Fitness consistency", "Body image concerns", "Bullying", "Adjusting to college",
  "Moving away from home", "Hostel life", "Personal identity", "Fear of failure",
  "Uncertainty about the future", "Something else", "Prefer not to say",
];

const BROAD_AREAS = [
  "Family and caregiving", "Health experiences", "Education and examinations", "Career and work",
  "Fitness and habits", "Personal growth and life changes", "Money and financial challenges",
  "Relationships", "Emotional wellbeing", "College life", "Social difficulties", "Something else",
];

const FAQS = [
  ["Is Waynexora free to use?", "Yes. Waynexora is a free local student pilot. There are no paid features or subscriptions."],
  ["Do I need to use my real name?", "No. You get a random nickname when you join. Please leave out names, phone numbers, emails, and links in posts."],
  ["Is my private writing visible to other students?", "No. Private notes and My Journey entries stay private to your account. Reviewers only see posts you choose to share with a group."],
  ["Is this therapy or emergency help?", "No. Waynexora connects students around shared life experience. In danger right now in India, call 112. For mental health help, call Tele-MANAS at 14416."],
  ["How does matching work?", "Matching uses local rules based on your topics, interests, support preference, language, and availability. No paid AI or fake profiles are used."],
  ["How do I become an approved helper?", "Submit an application under Mentors, complete the short safety checklist, and wait for human approval from a reviewer or admin."],
];

// Theme manager (Dark / Light / System)
function applyTheme(mode) {
  const m = ["dark", "light", "system"].includes(mode) ? mode : "dark";
  let resolved = m;
  if (m === "system") {
    resolved = window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  document.documentElement.setAttribute("data-theme", resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = resolved === "light" ? "#f6f4fb" : "#0b0911";
  try { localStorage.setItem("wn-theme", m); } catch {}
}
applyTheme((() => { try { return localStorage.getItem("wn-theme") || "dark"; } catch { return "dark"; } })());
window.matchMedia?.("(prefers-color-scheme: light)").addEventListener("change", () => {
  try { if (localStorage.getItem("wn-theme") === "system") applyTheme("system"); } catch {}
});

// Accessible modal manager
let modalLastFocus = null;
function openModal(html, ariaLabel = "Details") {
  const root = $("#modal-root");
  if (!root) return;
  modalLastFocus = document.activeElement;
  root.innerHTML =
    '<div class="modal-card" role="dialog" aria-modal="true" aria-label="' + esc(ariaLabel) + '">' +
    '<div class="inline-row between"><span class="badge neutral">' + esc(ariaLabel) + "</span>" +
    '<button type="button" class="icon-btn outline" data-close-modal aria-label="Close">' + icon("close") + "</button></div>" +
    html + "</div>";
  root.hidden = false;
  root.querySelector("button")?.focus();
}
function closeModal() {
  const root = $("#modal-root");
  if (!root || root.hidden) return;
  root.hidden = true;
  root.innerHTML = "";
  modalLastFocus?.focus?.();
}

function sampleJourneyHtml(id) {
  const m = SAMPLE_MENTORS.find((x) => x.id === id);
  if (!m) return "<p>Sample profile not found.</p>";
  return (
    '<div class="inline-row">' + avatar(m.initials, m.color) +
    '<div class="stack-sm"><h2>' + esc(m.name) + ' <span class="badge warn">Fake sample</span></h2><p class="muted">' + esc(m.subtitle) + "</p></div></div>" +
    '<h3>A journey, in their words.</h3><p>' + esc(m.story) + "</p>" +
    '<h3>What helped along the way</h3><div class="chip-row">' +
    m.learned.map((l) => '<span class="badge">' + esc(l) + "</span>").join("") + "</div>" +
    '<h3>What I can—and cannot—help with</h3><p>' + esc(m.boundaries) + "</p>" +
    '<div class="callout">This is a fake example profile so you can preview how mentor journeys look. No real person is represented or contacted here.</div>' +
    '<div class="buttons">' + b("Find real approved mentors", "mentors", "primary", "", 'data-close-modal') +
    '<button type="button" class="outline" data-close-modal>Close</button></div>'
  );
}
