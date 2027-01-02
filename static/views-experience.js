"use strict";

function storiesLibraryView() {
  const list = UI.stories || [];
  const mode = UI.storiesMode || "all";
  return (
    '<div class="stack">' +
      '<div class="inline-row between">' +
        '<div class="section-head"><small>Experience library</small><h1>Student stories</h1><p>Real student journeys shared using nicknames. Sample cards are clearly labeled as fake examples.</p></div>' +
        b("Share a story", "story-new", "primary") +
      '</div>' +
      '<div class="tabs">' +
        b("Approved stories", "stories-tab", mode === "all" ? "active" : "quiet", "all") +
        (S.me ? b("My stories & drafts", "stories-tab", mode === "mine" ? "active" : "quiet", "mine") + b("Saved stories", "stories-tab", mode === "saved" ? "active" : "quiet", "saved") : "") +
      '</div>' +
      form("stories-filter",
        '<div class="row">' +
          select("Topic", "topic", ["All", ...S.topics], UI.storyTopic || "All") +
          field("Search stories", "query", UI.storyQuery || "", 100, false, "Search keywords") +
        '</div>',
        "Apply filter"
      ) +
      (list.length ? '<div class="grid-2">' + list.map((s) =>
        '<article class="stack-sm">' +
          '<div class="inline-row between">' +
            '<div class="inline-row">' + avatar((s.alias || "S").slice(0, 2).toUpperCase(), "indigo") +
              '<div><strong>' + esc(s.alias) + '</strong><br><small class="muted">' + esc(s.topic) + '</small></div></div>' +
            (s.draft ? '<span class="badge warn">Draft</span>' : s.withdrawn ? '<span class="badge neutral">Withdrawn</span>' : s.status !== "approved" ? '<span class="badge warn">' + esc(s.status === "pending" ? "Waiting for check" : "Not approved") + '</span>' : (s.helper_approved ? '<span class="badge ok">Approved helper</span>' : '')) +
          '</div>' +
          '<h2>' + esc(s.title) + '</h2>' +
          '<p>' + esc(s.body.slice(0, 220)) + (s.body.length > 220 ? "…" : "") + '</p>' +
          '<div class="buttons">' +
            b("View journey " + icon("arrow"), "story-journey", "outline", s.id) +
            (S.me && s.status === "approved" && !s.mine ? b((s.liked ? "Supported (" : "Support (") + s.hearts + ")", "react", "quiet", s.id) : "") +
            (S.me ? b(s.saved ? "Saved" : "Save", "bookmark-entry", "quiet", s.id) : "") +
            (s.mine && !s.withdrawn && s.visibility === "community" ? b("Withdraw", "story-withdraw", "quiet", s.id) : "") +
          '</div>' +
        '</article>'
      ).join("") + '</div>' : empty("No matching stories here yet. You can explore the fake sample journeys below.")) +
      (mode === "all" ? '<h2>Example journeys (fake preview profiles)</h2><div class="grid-3">' + SAMPLE_MENTORS.map(sampleCardHtml).join("") + '</div>' : "") +
    '</div>'
  );
}

function storyFormView() {
  const e = UI.storyDraft || {};
  const x = typeof e.extra === "string" ? JSON.parse(e.extra || "{}") : (e.extra || {});
  return (
    '<div class="stack">' +
      '<div class="section-head"><small>Structured story</small><h1>Share your experience</h1><p>Most fields are optional. Share only what feels safe. ' + privacyNote + '</p></div>' +
      form("story-save",
        '<div class="row">' +
          select("Topic", "topic", S.topics, e.topic || "College life") +
          select("Kind of help this offers", "goal", S.goals, e.goal || "Shared experience") +
        '</div>' +
        field("Story title", "title", e.title || "", 100, true, "e.g. How I handled my first exam backlog") +
        field("What happened? (your story)", "body", e.body || "", 2000, true, "Write in your own words.") +
        '<details><summary>Add structured details (optional — helps others learn faster)</summary>' +
          field("What problem did you face?", "problem", x.problem || "", 600, false) +
          field("What was your situation?", "situation", x.situation || "", 600, false) +
          field("How did it affect you / how did you feel?", "feelings", x.feelings || "", 600, false) +
          field("What did you try?", "tried", x.tried || "", 600, false) +
          field("What mistakes did you make?", "mistakes", x.mistakes || "", 600, false) +
          field("What worked for you?", "helped", x.helped || "", 600, false) +
          field("What did NOT help?", "unhelpful", x.unhelpful || "", 600, false) +
          field("What were the pros and cons?", "pros_cons", x.pros_cons || "", 600, false) +
          field("What would you do differently?", "differently", x.differently || "", 600, false) +
          field("What did you learn?", "lesson", x.lesson || "", 600, false) +
          field("What practical steps helped?", "steps", x.steps || "", 600, false) +
          field("What would you tell someone facing the same problem?", "advice", x.advice || "", 600, false) +
          field("What are you comfortable helping others with?", "can_help_with", x.can_help_with || "", 600, false) +
          field("What are your limits / boundaries?", "boundaries", x.boundaries || "", 600, false) +
        '</details>' +
        select("Who can see this story?", "visibility", [
          { value: "private", label: "Keep private (or save draft)" },
          { value: "community", label: "Send to reviewers for the Stories library" },
        ], e.visibility || "private") +
        check("Save as private draft (do not submit yet)", "draft", false, Boolean(e.draft)) +
        check("I’m OK sharing this story under my nickname after review.", "consent", false, false) +
        check("If approved, allow the local guide to quote a short part of “What worked for you?”.", "ai", false, Boolean(e.ai)),
        "Save story", e.id || ""
      ) +
    '</div>'
  );
}

function storyJourneyModal(story) {
  const x = story.extra || {};
  const pairs = [
    ["Problem faced", x.problem], ["Situation", x.situation], ["Feelings", x.feelings],
    ["What I tried", x.tried], ["Mistakes made", x.mistakes], ["What helped", x.helped],
    ["What didn’t help", x.unhelpful], ["Pros & cons", x.pros_cons], ["What I’d do differently", x.differently],
    ["Lessons learned", x.lesson], ["Practical steps", x.steps], ["Advice to others", x.advice],
    ["Can help with", x.can_help_with], ["My limits", x.boundaries],
  ].filter(([, v]) => v);
  return (
    '<div class="stack">' +
      '<div class="inline-row">' + avatar((story.alias || "S").slice(0, 2).toUpperCase(), "indigo") +
      '<div><h2>' + esc(story.title) + '</h2><small class="muted">' + esc(story.alias) + ' · ' + esc(story.topic) + '</small></div></div>' +
      '<p>' + esc(story.body) + '</p>' +
      pairs.map(([k, v]) => '<div><strong>' + esc(k) + '</strong><p>' + esc(v) + '</p></div>').join("") +
      '<div class="buttons">' +
        (S.me && !story.mine ? b("Save story", "bookmark-entry", "outline", story.id) + b("Report", "report", "quiet", story.id) : "") +
        '<button type="button" class="outline" data-close-modal>Close</button>' +
      '</div>' +
    '</div>'
  );
}

function mentorsView() {
  const tab = UI.mentorTab || "browse";
  const mentors = UI.mentors || [];
  const sessions = UI.sessions || [];
  const myApp = UI.myMentorApp;

  let content = "";
  if (tab === "browse") {
    content =
      form("mentor-filter",
        '<div class="row">' +
          field("Topic / experience", "topic", UI.mentorTopic || "", 60, false, "e.g. exam, coding, hostel") +
          select("Language", "language", [{ value: "", label: "All languages" }, "English", "Hindi", "Hinglish"], UI.mentorLang || "") +
          select("Support style", "support", [{ value: "", label: "All styles" }, "Just listen", "Shared experience", "Practical steps"], UI.mentorSupport || "") +
        '</div>' + check("Only show available helpers right now", "available", false, Boolean(UI.mentorAvail)),
        "Filter mentors"
      ) +
      (mentors.length ? '<div class="grid-2">' + mentors.map((m) =>
        '<article class="stack-sm">' +
          '<div class="inline-row between">' +
            '<div class="inline-row">' + avatar(m.avatar_initials, m.avatar_color) +
            '<div><h2>' + esc(m.alias) + '</h2><small class="muted">' + esc(m.timezone) + '</small></div></div>' +
            '<span class="badge ok">Approved helper</span>' +
          '</div>' +
          '<p>' + esc(m.intro) + '</p>' +
          '<div class="chip-row">' + m.tags.map((t) => '<span class="badge neutral">' + esc(t) + '</span>').join("") + '</div>' +
          '<small class="muted">Languages: ' + esc(m.languages.join(", ")) + '</small>' +
          '<p class="muted"><strong>Limits:</strong> ' + esc(m.boundaries) + '</p>' +
          (m.slots?.length ? '<div class="stack-sm"><small>Open slots:</small><div class="chip-row">' + m.slots.map((sl) => '<span class="badge">' + esc(sl.day_of_week + " " + sl.start_time + "–" + sl.end_time) + '</span>').join("") + '</div></div>' : "") +
          (S.me && !m.is_me ? '<div class="buttons">' +
            b("Book free text session", "session-book-modal", "primary", m.alias) +
          '</div>' : "") +
        '</article>'
      ).join("") + '</div>' : empty("No real approved helpers match right now. Every helper must pass human review before appearing here.")) +
      '<h2>Example profiles (fake preview cards)</h2><div class="grid-3">' + SAMPLE_MENTORS.slice(0, 3).map(sampleCardHtml).join("") + '</div>';
  } else if (tab === "apply") {
    if (!S.me) {
      content = empty("Sign in or create an account to apply as a helper.") + b("Create account", "join", "primary");
    } else {
      content =
        (myApp?.approved ? '<div class="callout badge ok">You are an approved helper! Manage your profile and slots below.</div>' : myApp?.application ? '<div class="callout">Your latest helper application is <strong>' + esc(myApp.application.status) + '</strong>. Human approval is required before any badge appears.</div>' : "") +
        (myApp?.approved ? (
          form("mentor-profile-save",
            field("Short intro", "intro", myApp.profile?.intro || "", 400, true) +
            field("Experience tags (comma-separated)", "experience_tags", (myApp.profile?.experience_tags_json ? JSON.parse(myApp.profile.experience_tags_json) : []).join(", "), 200, true) +
            field("Languages (comma-separated)", "languages", (myApp.profile?.languages_json ? JSON.parse(myApp.profile.languages_json) : ["English"]).join(", "), 120, true) +
            field("Your limits / boundaries", "boundaries", myApp.profile?.boundaries || "", 400, true) +
            field("Time zone", "timezone", myApp.profile?.timezone || "Asia/Kolkata", 60, true) +
            check("List me as available for discovery", "available", false, Boolean(myApp.profile?.available)),
            "Save helper profile"
          ) +
          form("mentor-slot-add",
            '<div class="row">' +
              select("Day", "day_of_week", ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], "Sat") +
              field("Start (e.g. 18:00)", "start_time", "18:00", 10, true) +
              field("End (e.g. 19:00)", "end_time", "19:00", 10, true) +
            '</div>',
            "Add availability slot"
          ) +
          (myApp.slots?.length ? '<div class="stack-sm">' + myApp.slots.map((sl) => '<div class="inline-row between panel-soft"><span>' + esc(sl.day_of_week + " " + sl.start_time + "–" + sl.end_time + " (" + sl.timezone + ")") + '</span>' + b("Remove", "mentor-slot-delete", "quiet", sl.id) + '</div>').join("") + '</div>' : "")
        ) : (
          form("mentor-apply",
            field("Topics you have lived experience with (comma-separated)", "topics", "", 200, true, "e.g. Exam stress, Hostel life") +
            field("Your journey (how you faced it)", "journey", "", 1500, true) +
            field("Challenges faced (optional)", "challenges", "", 600, false) +
            field("What you learned (optional)", "lessons", "", 600, false) +
            field("Support you can provide (optional)", "support_areas", "", 400, false) +
            field("Your boundaries (what you cannot help with)", "boundaries", "", 500, true, "e.g. I share study habits, not medical advice.") +
            field("Languages (comma-separated)", "languages", "English", 120, true) +
            field("General availability", "availability_text", "Weekends evening", 200, false) +
            select("Preferred mode", "communication_mode", ["Text chat", "Scheduled text session"], "Text chat") +
            '<div class="stack-sm"><strong>Orientation & safety checklist (check all 4)</strong>' +
              check("I am 18 or older and will share only personal experience, not professional or medical advice.", "ck1", true) +
              check("I will listen first and ask before offering suggestions.", "ck2", true) +
              check("I will protect privacy and never ask to meet outside Waynexora.", "ck3", true) +
              check("If someone seems in danger right now, I will point them to Urgent help (112 / Tele-MANAS) and report serious safety concerns.", "ck4", true) +
            '</div>' +
            select("Quick check: A student feels overwhelmed and unsure what to do. What comes first?", "quiz_answer", [
              "Choose one",
              "Tell them exactly what to do",
              "Ask what would help and respect their limits",
              "Ask for their phone number to call them",
            ], "Choose one"),
            "Submit helper application"
          )
        ));
    }
  } else {
    content = !S.me ? empty("Sign in to view your booked text sessions.") : (
      sessions.length ? '<div class="stack">' + sessions.map((s) =>
        '<article class="stack-sm">' +
          '<div class="inline-row between"><strong>' + esc(s.topic) + ' with ' + esc(s.peer_alias) + '</strong><span class="badge">' + esc(s.status) + '</span></div>' +
          '<p>' + esc(s.scheduled_start) + ' · ' + s.duration_min + ' min (' + esc(s.timezone) + ')</p>' +
          (s.note ? '<p class="muted">' + esc(s.note) + '</p>' : "") +
          '<div class="buttons">' +
            (s.role === "mentor" && s.status === "requested" ? b("Accept", "session-accept", "primary", s.id) + b("Decline", "session-decline", "outline", s.id) : "") +
            (s.status === "accepted" ? b("Mark complete", "session-complete", "outline", s.id) : "") +
            (["requested", "accepted"].includes(s.status) ? b("Cancel", "session-cancel", "quiet", s.id) : "") +
            (s.role === "requester" && s.status === "completed" && !s.feedback_rating ? b("Leave private feedback", "session-feedback-modal", "outline", s.id) : "") +
          '</div>' +
        '</article>'
      ).join("") + '</div>' : empty("No booked text sessions yet.")
    );
  }

  return (
    '<div class="stack">' +
      '<div class="section-head"><small>Human support</small><h1>Mentors &amp; experienced helpers</h1><p>Choose to find support or apply to help someone else. Applications require human approval.</p></div>' +
      '<div class="tabs">' +
        b("Find a mentor", "mentor-tab", tab === "browse" ? "active" : "quiet", "browse") +
        b("I want to help", "mentor-tab", tab === "apply" ? "active" : "quiet", "apply") +
        b("My sessions", "mentor-tab", tab === "sessions" ? "active" : "quiet", "sessions") +
      '</div>' +
      content +
    '</div>'
  );
}

// Private My Journey workspace (PatientsLikeMe-inspired, non-clinical)
function journeyView() {
  const data = UI.journeyData || { goals: [], logs: [] };
  return (
    '<div class="stack">' +
      '<div class="inline-row between">' +
        '<div class="section-head"><small>Private to you</small><h1>My Journey</h1><p>Track personal goals, what worked, what didn’t, and small steps over time. This is not medical scoring.</p></div>' +
        b("Export my journey (JSON)", "journey-export", "outline") +
      '</div>' +
      '<div class="grid-2">' +
        form("journey-goal-save",
          '<h2>Add a personal goal</h2>' +
          field("Goal title", "title", "", 100, true, "e.g. Follow study schedule 5 days") +
          '<div class="row">' +
            field("Category", "category", "Personal growth", 60, true) +
            '<label>Target count<input type="number" name="target_value" min="1" max="365" value="5" required></label>' +
            field("Unit", "unit", "days", 24, true) +
          '</div>',
          "Save goal"
        ) +
        form("journey-log-save",
          '<h2>Log a step, win, or check-in</h2>' +
          '<div class="row">' +
            select("Type", "entry_type", ["reflection", "checkin", "milestone", "step"], "reflection") +
            select("Mood (optional)", "mood", ["", "Steady", "Hopeful", "Tired", "Stressed", "Lonely", "Motivated"], "") +
          '</div>' +
          field("Short title", "title", "", 100, true, "e.g. Finished 2 chapters today") +
          field("Notes (optional)", "body", "", 1200, false) +
          '<details><summary>Add what worked & next step</summary>' +
            field("What I tried", "tried", "", 400, false) +
            field("What helped", "worked", "", 400, false) +
            field("What didn’t help", "didnt_work", "", 400, false) +
            field("Next small step", "next_step", "", 300, false) +
          '</details>',
          "Add to timeline"
        ) +
      '</div>' +
      '<h2>Active goals</h2>' +
      (data.goals.length ? '<div class="grid-2">' + data.goals.map((g) => {
        const pct = Math.min(100, Math.round((g.current_value / Math.max(1, g.target_value)) * 100));
        return '<article class="stack-sm">' +
          '<div class="inline-row between"><strong>' + esc(g.title) + '</strong><span class="badge ' + (g.status === "completed" ? "ok" : "neutral") + '">' + esc(g.status) + '</span></div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
          '<small class="muted">' + g.current_value + ' / ' + g.target_value + ' ' + esc(g.unit) + ' (' + pct + '%)</small>' +
          '<div class="buttons">' +
            (g.current_value < g.target_value ? b("+1 progress", "goal-step", "outline", g.id) : "") +
            b("Delete", "goal-delete", "quiet", g.id) +
          '</div></article>';
      }).join("") + '</div>' : empty("Add a small goal above to track progress privately.")) +
      '<h2>Personal timeline</h2>' +
      (data.logs.length ? '<div class="stack-sm">' + data.logs.map((l) =>
        '<article class="stack-sm">' +
          '<div class="inline-row between"><strong>' + esc(l.title) + '</strong><span class="badge neutral">' + esc(l.entry_type) + (l.mood ? " · " + esc(l.mood) : "") + '</span></div>' +
          (l.body ? '<p>' + esc(l.body) + '</p>' : "") +
          (l.worked ? '<p><strong>What helped:</strong> ' + esc(l.worked) + '</p>' : "") +
          (l.didnt_work ? '<p><strong>Didn’t help:</strong> ' + esc(l.didnt_work) + '</p>' : "") +
          (l.next_step ? '<p><strong>Next step:</strong> ' + esc(l.next_step) + '</p>' : "") +
          '<div class="inline-row between"><small class="muted">' + esc(l.created_at) + ' UTC</small>' + b("Delete", "log-delete", "quiet", l.id) + '</div>' +
        '</article>'
      ).join("") + '</div>' : empty("Your private timeline is empty. Write your first note or check-in above.")) +
    '</div>'
  );
}
