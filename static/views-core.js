"use strict";

function sampleCardHtml(m) {
  return (
    "<article>" +
    '<div class="inline-row between">' +
    '<div class="inline-row">' + avatar(m.initials, m.color) +
    "<div><h3>" + esc(m.name) + '</h3><small class="muted">' + esc(m.subtitle) + "</small></div></div>" +
    '<span class="badge warn">Sample</span></div>' +
    "<p>“" + esc(m.quote) + "”</p>" +
    '<div class="chip-row">' + m.tags.map((t) => '<span class="badge neutral">' + esc(t) + "</span>").join("") + "</div>" +
    b("View journey " + icon("arrow"), "sample-journey", "outline", m.id) +
    "</article>"
  );
}

function matchSampleMentors(area, text) {
  const q = (text || "").toLowerCase();
  const scored = SAMPLE_MENTORS.map((m) => {
    let score = 0;
    if (area && m.areas.includes(area)) score += 3;
    for (const k of m.keywords) if (q.includes(k)) score += 1;
    return { m, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const hits = scored.filter((x) => x.score > 0).map((x) => x.m);
  return hits.length ? hits : SAMPLE_MENTORS.slice(0, 3);
}

function homeView() {
  const intakeMatches = UI.intakeResults;
  const samplePreview = SAMPLE_MENTORS.slice(0, 3);
  return (
    '<section class="hero">' +
      '<canvas aria-hidden="true"></canvas>' +
      '<div>' +
        '<small>' + icon("spark") + ' REAL PEOPLE. REAL JOURNEYS.</small>' +
        '<h1>Someone has been <em>where you are.</em></h1>' +
        '<p>Talk to students who have faced similar challenges. Learn from their experiences, share what you’re going through, and find a way forward that works for you.</p>' +
        '<div class="actions">' +
          b("Find someone who understands " + icon("arrow"), "support", "primary") +
          b("Share your experience", "story-new", "outline") +
        '</div>' +
        '<div class="note">' + icon("lock") + ' Private unless you share · No real name needed · For students aged 18+</div>' +
      '</div>' +
      '<div class="hero-quote" aria-label="Sample shared experience card">' +
        '<div class="inline-row between"><small>A shared experience</small><span class="badge warn">Fake example</span></div>' +
        '<blockquote>“I thought I had to figure it all out alone. Hearing how another student got through it made the next step feel possible.”</blockquote>' +
        '<div class="inline-row">' + avatar("SM", "violet") +
          '<div><strong>Samira M. · Sample mentor</strong><br><small class="muted">Balanced family caregiving and college exams</small></div>' +
        '</div>' +
        '<div class="chip-row"><span class="badge">Related journey</span><span class="badge ok">Practical next step</span></div>' +
      '</div>' +
    '</section>' +

    '<section class="home-section">' +
      '<div class="section-head"><small>Start your way</small><h2>What brings you here today?</h2><p>Pick what fits right now. You can change your mind anytime.</p></div>' +
      '<div class="grid-4">' +
        [
          ["heart", "I’m facing a problem", "Describe what’s on your mind and see related stories, groups, and mentors.", "intent-problem"],
          ["compass", "I’m interested in something", "Explore coding, startups, fitness, creative clubs, and more.", "intent-interest"],
          ["people", "I want to help others", "Share what you learned and apply to become an approved helper.", "intent-help"],
          ["book", "I’m just exploring", "Read student stories and browse groups at your own pace.", "intent-explore"],
        ].map(([ic, t, p, to]) =>
          b('<span class="icon-box">' + icon(ic) + "</span><h3>" + t + "</h3><p>" + p + "</p>", to, "intent-card")
        ).join("") +
      '</div>' +
    '</section>' +

    '<section class="home-section" id="quick-match">' +
      '<div class="grid-2">' +
        '<div class="stack">' +
          '<small>Start with your situation</small>' +
          '<h2>What’s on your mind?</h2>' +
          '<p>Choose a broad area and share only what feels comfortable. We’ll show relevant groups, stories, and clearly labeled sample examples.</p>' +
          form("quick-intake",
            select("Choose a broad area", "area", [{ value: "", label: "Select a category" }, ...BROAD_AREAS.map((x) => ({ value: x, label: x }))], UI.intakeArea || "") +
            '<label>Tell us a little about your situation (optional)' +
              '<textarea name="description" maxlength="650" data-char-count="#quick-count" placeholder="Example: I am balancing exam prep with family responsibilities and want practical tips.">' + esc(UI.intakeText || "") + '</textarea>' +
              '<span class="char-hint" id="quick-count">' + (UI.intakeText || "").length + '/650 characters · ' + privacyNote + '</span>' +
            '</label>' +
            '<div class="stack-sm"><strong>What kind of support would help most?</strong>' +
              '<div class="chip-row">' +
                [["listen", "Talk to someone"], ["practical", "Practical steps"], ["both", "A bit of both"]].map(([val, lbl]) =>
                  '<button type="button" class="chip ' + ((UI.intakeSupport || "both") === val ? "selected" : "") + '" data-pick-support="' + val + '">' + lbl + "</button>"
                ).join("") +
              '</div>' +
            '</div>' +
            '<div class="callout">Private by default. On this homepage preview, your note is used only to match results. Sign in to save or join groups.</div>',
            "Find relevant experiences"
          ) +
        '</div>' +
        '<div class="stack">' +
          '<div class="inline-row between"><h3>People with related journeys</h3><span class="badge warn">Sample examples</span></div>' +
          (intakeMatches ? '<p class="muted">Showing ' + intakeMatches.length + ' sample profile(s) matching your choices. Real approved helpers appear inside Mentors once cleared by a reviewer.</p>' : '<p class="muted">These are fake example profiles to show how Waynexora works. No fake online counts or ratings are shown.</p>') +
          (intakeMatches || samplePreview).map(sampleCardHtml).join("") +
          (S?.me ? b("Open full matching & recommendations", "support", "primary") : b("Personalise my experience (7 quick steps)", "onboarding", "outline")) +
        '</div>' +
      '</div>' +
    '</section>' +

    '<section class="home-section">' +
      '<div class="section-head"><small>Topic groups</small><h2>Explore popular topics</h2><p>Join calm, moderated spaces built around student life, problems, and shared interests.</p></div>' +
      '<div class="chip-row">' +
        ["Exam Stress and Preparation", "Self-Doubt and Confidence", "Career Confusion", "College Life", "Hostel Life", "Making Friends", "Loneliness and Belonging", "Fitness and Healthy Habits", "Technology and Coding", "Startups", "Financial Challenges", "Personal Growth"].map((t) =>
          b(icon("hash") + " " + esc(t), "explore", "chip")
        ).join("") +
      '</div>' +
      '<div class="buttons">' + b("Explore all 27 groups " + icon("arrow"), "explore", "outline") + b("Open groups workspace", "groups", "primary") + "</div>" +
    '</section>' +

    '<section class="home-section">' +
      '<div class="section-head"><small>How it works</small><h2>From feeling stuck to finding a next step.</h2></div>' +
      '<div class="grid-3">' +
        [
          ["01", "Tell us what matters", "Pick a challenge, an interest, or both. You can explore before creating an account."],
          ["02", "See real experiences", "Discover matching groups, approved stories, and helpers who have walked a similar path."],
          ["03", "Connect & track progress", "Have supportive chats, save helpful tips, and track small wins privately in My Journey."],
        ].map(([n, t, p]) => '<article><span class="step-num">' + n + '</span><h3>' + t + '</h3><p>' + p + "</p></article>").join("") +
      '</div>' +
      '<div class="banner"><small>Why human experience matters</small><h2>Not “I know everything.” Just “I’ve been there, too.”</h2><p>One honest story cannot replace professional care—but it helps you feel understood, see real options, and prepare better questions.</p></div>' +
    '</section>' +

    '<section class="home-section">' +
      '<div class="grid-2">' +
        '<article class="stack"><small>Give back</small><h2>Become a helper or mentor</h2><p>Already handled exam pressure, moving away from home, or career confusion? Share your story and apply to listen to other students. Every helper is checked by a human before receiving a badge.</p>' + b("Learn about becoming a helper", "mentors", "primary") + '</article>' +
        '<article class="stack"><small>Trust & safety</small><h2>Human support, with clear boundaries.</h2><p>No real names required. No medical diagnoses or guaranteed advice. Report harmful messages, block unwanted contact, and review Urgent help anytime.</p><div class="buttons">' + b("Read group rules", "rules", "outline") + b("Privacy & safety", "safety", "outline") + '</div></article>' +
      '</div>' +
    '</section>' +

    '<section class="home-section">' +
      '<div class="section-head"><small>Questions</small><h2>Frequently asked questions</h2></div>' +
      '<div class="stack-sm">' + FAQS.map(([q, a]) => "<details><summary>" + esc(q) + "</summary><p>" + esc(a) + "</p></details>").join("") + "</div>" +
    '</section>' +

    '<section class="home-section">' +
      '<div class="banner"><div class="inline-row between"><div><h2>Help shape Waynexora</h2><p>This platform is being tested with students. Tell us what helped and what should improve.</p></div>' + b("Share feedback", "feedback", "primary") + '</div></div>' +
    '</section>'
  );
}

// 7-step conversational onboarding (works for guests & signed-in members).
function onboardingView() {
  const ob = UI.onboarding;
  const step = ob.step;
  const pct = Math.round(((step + 1) / 7) * 100);
  const toggleChip = (listName, value) => {
    const active = ob[listName].includes(value);
    return '<button type="button" class="chip ' + (active ? "selected" : "") + '" data-ob-toggle="' + listName + '" data-val="' + esc(value) + '">' + esc(value) + "</button>";
  };
  let bodyHtml = "";
  if (step === 0) {
    bodyHtml =
      '<h2>What brings you to Waynexora?</h2><p>Pick as many as you like. You can change these later.</p><div class="chip-row">' +
      [
        "I need someone to talk to",
        "I need practical guidance",
        "I want to learn from others",
        "I want to find like-minded people",
        "I want to share my experience",
        "I want to help someone",
        "I’m just exploring",
      ].map((x) => toggleChip("intents", x)).join("") + "</div>";
  } else if (step === 1) {
    const q = (ob.interestFilter || "").toLowerCase();
    const list = (S.interests?.length ? S.interests : INTEREST_OPTIONS).filter((x) => !q || x.toLowerCase().includes(q));
    bodyHtml =
      '<h2>What are you interested in?</h2><p>Choose topics you enjoy or want to explore.</p>' +
      '<input type="search" placeholder="Search interests…" value="' + esc(ob.interestFilter || "") + '" data-ob-filter="interestFilter">' +
      '<div class="chip-row">' + list.map((x) => toggleChip("interests", x)).join("") + "</div>" +
      (S.me ? '<div class="inline-row"><input id="suggest-interest-input" placeholder="Suggest another interest (optional)" maxlength="60"><button type="button" class="outline" data-to="suggest-interest">Suggest</button></div>' : "");
  } else if (step === 2) {
    bodyHtml =
      '<h2>Is there anything you’re currently struggling with?</h2><p>Optional — you never have to share sensitive problems to use Waynexora.</p><div class="chip-row">' +
      (S.challenges?.length ? S.challenges : CHALLENGE_OPTIONS).map((x) => toggleChip("challenges", x)).join("") + "</div>";
  } else if (step === 3) {
    bodyHtml =
      '<h2>What kind of support would help you most?</h2><div class="chip-row">' +
      [
        "Someone who will listen",
        "Someone who has experienced the same problem",
        "Practical steps and suggestions",
        "Emotional support",
        "A bit of both",
        "A community where I can belong",
        "A mentor who can guide me",
        "I am not sure yet",
      ].map((x) => '<button type="button" class="chip ' + (ob.support_pref === x ? "selected" : "") + '" data-ob-set="support_pref" data-val="' + esc(x) + '">' + esc(x) + "</button>").join("") + "</div>";
  } else if (step === 4) {
    bodyHtml =
      '<h2>How would you like to participate?</h2><p>Pick everything that feels comfortable.</p><div class="chip-row">' +
      [
        "Read experiences privately",
        "Ask questions using my nickname",
        "Join group discussions",
        "Have a one-to-one chat",
        "Join a small support group",
        "Share my own experience",
        "Become a helper",
      ].map((x) => toggleChip("participation", x)).join("") + "</div>";
  } else if (step === 5) {
    bodyHtml =
      '<h2>Optional preferences</h2>' +
      select("Preferred language", "ob_language", ["English", "Hindi", "Hinglish", "Other"], ob.language) +
      select("Preferred time to connect", "ob_availability", ["Flexible", "Morning", "Afternoon", "Evening", "Weekends"], ob.availability) +
      select("Preferred support format", "ob_format", ["Text chat", "Read stories", "Group discussions", "Scheduled text session"], ob.support_format) +
      '<label>Topics you want to avoid (comma-separated, optional)<input name="ob_avoid" value="' + esc(ob.avoid_topics.join(", ")) + '" placeholder="e.g. relationships, finance"></label>';
  } else {
    const rec = UI.recommendations;
    bodyHtml =
      '<h2>Your personalised Waynexora plan</h2><p>Here is what matches your choices. Nothing is joined automatically.</p>' +
      (rec ? (
        '<h3>Recommended groups</h3><div class="grid-2">' + rec.communities.slice(0, 4).map((c) =>
          '<article><h4>' + esc(c.name) + '</h4><p>' + esc(c.description) + '</p>' +
          (c.reasons.length ? '<small>' + esc(c.reasons[0]) + '</small>' : '') +
          b("Preview", "community-open", "outline", c.id) + "</article>"
        ).join("") + "</div>" +
        '<h3>Matching approved mentors</h3>' + (rec.mentors.length ? rec.mentors.slice(0, 3).map((m) =>
          '<article><h4>' + esc(m.alias) + '</h4><p>' + esc(m.intro) + '</p></article>'
        ).join("") : empty("No real approved mentors match right now. Sample examples are available on the homepage."))
      ) : empty("Loading your recommendations…")) +
      '<div class="buttons">' +
        (S.me ? b("Save & go to my dashboard", "onboarding-finish", "primary") : b("Create my account to save", "join", "primary") + b("Explore groups as guest", "explore", "outline")) +
      "</div>";
  }

  return (
    '<div class="stack">' +
      '<div class="inline-row between"><small>Step ' + (step + 1) + ' of 7</small><span class="badge neutral">' + pct + '% complete</span></div>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
      '<article class="stack">' + bodyHtml + "</article>" +
      '<div class="inline-row between">' +
        (step > 0 ? b("Back", "ob-prev", "outline") : b("Skip to home", "home", "quiet")) +
        (step < 6 ? '<div class="inline-row">' + b("Skip step", "ob-next", "quiet") + b("Continue " + icon("arrow"), "ob-next", "primary") + "</div>" : "") +
      "</div>" +
    "</div>"
  );
}

// Dedicated "What's on your mind?" page
function supportIntakeView() {
  const rec = UI.recommendations;
  return (
    '<div class="stack">' +
      '<div class="section-head"><small>Express your problem</small><h1>What’s on your mind?</h1><p>Take your time. Share only what you’re comfortable sharing. You can also skip the description and pick a broad area.</p></div>' +
      form("problem-intake",
        select("Choose a broad area", "area", BROAD_AREAS, UI.intakeArea || BROAD_AREAS[2]) +
        '<label>Describe your situation (optional)' +
          '<textarea name="description" maxlength="650" data-char-count="#intake-count" placeholder="What has been difficult, and what kind of help would feel useful?">' + esc(UI.intakeText || "") + '</textarea>' +
          '<span class="char-hint" id="intake-count">' + (UI.intakeText || "").length + '/650 characters · ' + privacyNote + '</span>' +
        '</label>' +
        select("What kind of support would help most?", "support_pref", [
          { value: "listen", label: "Talk to someone (listen first)" },
          { value: "practical", label: "Practical steps and tips" },
          { value: "both", label: "A bit of both" },
        ], UI.intakeSupport || "both") +
        select("Who can see this description?", "visibility", [
          { value: "match_only", label: "Use only to find matches (do not save)" },
          { value: "private", label: "Keep private in my account" },
          { value: "community", label: "I will choose a group to share with later" },
          { value: "mentor", label: "I will share with an accepted mentor later" },
        ], "match_only") +
        '<div class="callout">Your note is never automatically published or sent to an external AI. ' + (S.me ? "" : "Sign in if you want to save it privately.") + "</div>",
        "Find relevant experiences"
      ) +
      (rec ? (
        '<div class="stack"><h2>Recommended for you</h2><p class="muted">' + esc(rec.notice) + '</p>' +
          '<h3>Groups</h3><div class="grid-2">' + rec.communities.map((c) =>
            '<article class="stack-sm"><div class="inline-row between"><strong>' + esc(c.name) + '</strong>' + (c.joined ? '<span class="badge ok">Joined</span>' : '') + '</div>' +
            '<p>' + esc(c.description) + '</p>' +
            c.reasons.map((r) => '<small class="muted">' + esc(r) + '</small>').join("") +
            '<div class="buttons">' + b("Open group", "community-open", "outline", c.id) + (S.me && !c.joined ? b("Join", "community-join", "primary", c.id) : "") + '</div></article>'
          ).join("") + '</div>' +
          '<h3>Approved student stories</h3>' + (rec.experiences.length ? '<div class="grid-2">' + rec.experiences.map((e) =>
            '<article class="stack-sm"><strong>' + esc(e.title) + '</strong><p>' + esc(e.body) + '</p><small>' + esc(e.alias) + ' · ' + esc(e.topic) + '</small></article>'
          ).join("") + '</div>' : empty("No approved stories match yet. Explore the fake sample journeys below or share yours.")) +
          '<h3>Approved mentors</h3>' + (rec.mentors.length ? '<div class="grid-2">' + rec.mentors.map((m) =>
            '<article class="stack-sm"><strong>' + esc(m.alias) + '</strong><p>' + esc(m.intro) + '</p>' + b("View mentors", "mentors", "outline") + '</article>'
          ).join("") + '</div>' : empty("No approved real mentors match right now. You can browse fake examples below.")) +
          '<h3>Practical resources</h3><div class="stack-sm">' + rec.resources.map((r) =>
            '<article><strong>' + esc(r.title) + '</strong><p>' + esc(r.description) + '</p><small>' + esc(r.region) + ' · ' + esc(r.verified_note) + '</small></article>'
          ).join("") + '</div>' +
        '</div>'
      ) : "") +
      '<h2>Example journeys (fake preview profiles)</h2><div class="grid-3">' + matchSampleMentors(UI.intakeArea, UI.intakeText).map(sampleCardHtml).join("") + "</div>" +
    "</div>"
  );
}

// Personalised Dashboard for returning signed-in users.
function dashboardView() {
  const me = S.me;
  const prof = S.profile || {};
  const unread = S.unread_notifications || 0;
  return (
    '<div class="stack">' +
      '<div class="inline-row between">' +
        '<div class="inline-row">' + avatar(prof.avatar_initials, prof.avatar_color) +
        '<div><small>Welcome back</small><h1>' + esc(me.alias) + '</h1></div></div>' +
        '<div class="buttons">' +
          b(icon("bell") + (unread ? " (" + unread + ")" : ""), "notifications", "outline", "", 'aria-label="Notifications"') +
          b("Edit preferences", "onboarding", "outline") +
        '</div>' +
      '</div>' +
      '<div class="grid-3">' +
        b('<span class="icon-box">' + icon("heart") + '</span><strong>What’s on your mind?</strong><p>Find matching groups, stories, and mentors.</p>', "support", "card-link") +
        b('<span class="icon-box">' + icon("write") + '</span><strong>Share a story</strong><p>Help another student with what worked for you.</p>', "story-new", "card-link") +
        b('<span class="icon-box">' + icon("compass") + '</span><strong>My Journey</strong><p>Track private goals, wins, and check-ins.</p>', "journey", "card-link") +
      '</div>' +
      (S.checkin ? form("checkin", select("One week later, has anything you tried here helped?", "answer", ["Skip", "Yes", "No", "Not sure"]), "Finish check-in") : "") +
      '<details open><summary>Quick check-in (private)</summary>' +
        '<p class="muted">How are you feeling today? Only you can see this in My Journey.</p>' +
        '<div class="chip-row">' + ["Steady", "Hopeful", "Tired", "Stressed", "Lonely", "Motivated"].map((m) =>
          b(m, "quick-mood", "chip", m)
        ).join("") + '</div>' +
      '</details>' +
      '<div class="grid-2">' +
        '<article class="stack-sm"><h2>My chats</h2><p>' + (S.requests?.length || 0) + ' open chat(s) or request(s).</p>' + b("Open chat " + icon("arrow"), "chat", "outline") + '</article>' +
        '<article class="stack-sm"><h2>My groups</h2><p>You joined ' + (S.joined_communities?.length || 0) + ' group(s).</p><div class="buttons">' + b("Open workspace", "groups", "primary") + b("Explore more", "explore", "outline") + '</div></article>' +
      '</div>' +
      '<div class="grid-2">' +
        '<article class="stack-sm"><h2>My notes & stories</h2><p>' + (S.mine?.length || 0) + ' note(s) and story draft(s).</p>' + b("Open My space", "mine", "outline") + '</article>' +
        '<article class="stack-sm"><h2>Mentors & sessions</h2><p>Browse approved helpers or manage free text sessions.</p>' + b("Open Mentors", "mentors", "outline") + '</article>' +
      '</div>' +
      (UI.recommendations ? '<details open><summary>Recommended for you</summary><div class="grid-2">' +
        UI.recommendations.communities.slice(0, 4).map((c) =>
          '<div class="panel-soft stack-sm"><strong>' + esc(c.name) + '</strong><p>' + esc(c.description) + '</p>' + b("Open", "community-open", "outline", c.id) + '</div>'
        ).join("") + '</div></details>' : "") +
    '</div>'
  );
}
