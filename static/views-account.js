"use strict";

function profileSettingsView() {
  const pref = S.preferences || {};
  const prof = S.profile || {};
  const currentTheme = (() => { try { return localStorage.getItem("wn-theme") || pref.theme || "dark"; } catch { return "dark"; } })();
  return (
    '<div class="stack">' +
      '<div class="section-head"><small>Privacy &amp; preferences</small><h1>Profile &amp; settings</h1><p>Using a nickname hides your name from other students, but remember no online app can guarantee complete anonymity.</p></div>' +
      '<article class="stack-sm"><h3>Appearance</h3>' +
        '<div class="chip-row">' +
          [["dark", "Dark"], ["light", "Light"], ["system", "System default"]].map(([val, lbl]) =>
            b(lbl, "set-theme", "chip " + (currentTheme === val ? "selected" : ""), val)
          ).join("") +
        '</div>' +
      '</article>' +
      form("profile-save",
        '<h3>Non-identifying avatar &amp; bio</h3>' +
        '<div class="row">' +
          select("Avatar color", "avatar_color", ["violet", "indigo", "teal", "rose", "amber", "slate"], prof.avatar_color || "violet") +
          field("Avatar initials (1–3 letters)", "avatar_initials", prof.avatar_initials || "S", 3, true) +
        '</div>' +
        field("Optional short bio (no names, phone numbers, or links)", "bio", prof.bio || "", 300, false),
        "Save profile"
      ) +
      form("privacy-save",
        '<h3>Privacy controls</h3>' +
        check("Let matching students discover my profile", "discoverable", false, Boolean(pref.discoverable)) +
        check("Allow approved conversation requests", "allow_requests", false, pref.allow_requests !== false) +
        check("Show my selected interests on my profile", "show_interests", false, Boolean(pref.show_interests)) +
        check("Show my joined groups (never exposes sensitive groups publicly)", "show_communities", false, Boolean(pref.show_communities)) +
        check("Show optional activity status", "activity_visible", false, Boolean(pref.activity_visible)) +
        check("Share typing indicator in chat", "typing_indicators", false, Boolean(pref.typing_indicators)) +
        check("Share read receipts in chat", "read_receipts", false, Boolean(pref.read_receipts)),
        "Save privacy settings"
      ) +
      '<div class="buttons">' +
        b("Account security", "security", "outline") +
        b("Edit onboarding preferences", "onboarding", "outline") +
        b("Notification settings", "notifications", "outline") +
      '</div>' +
    '</div>'
  );
}

function notificationsView() {
  const list = UI.notifications || [];
  const np = S.notification_prefs || {};
  return (
    '<div class="stack">' +
      '<div class="inline-row between">' +
        '<div class="section-head"><small>In-app only</small><h1>Notifications</h1><p>Previews stay short and avoid sensitive details by default.</p></div>' +
        '<div class="buttons">' +
          b("Mark all read", "notif-read-all", "outline") +
          b("Clear all", "notif-clear", "quiet") +
        '</div>' +
      '</div>' +
      (list.length ? '<div class="stack-sm">' + list.map((n) =>
        '<article class="inline-row between ' + (n.read_at ? "" : "pinned-banner") + '">' +
          '<div><strong>' + esc(n.title) + '</strong>' + (n.preview && np.allow_previews ? '<p>' + esc(n.preview) + '</p>' : '') +
          '<br><small class="muted">' + esc(n.kind) + ' · ' + esc(n.created_at) + ' UTC</small></div>' +
          '<div class="buttons">' +
            (n.read_at ? "" : b("Mark read", "notif-read", "quiet", n.id)) +
            b("Open", n.link_type === "chat" ? "chat" : n.link_type === "mentors" ? "mentors" : "dashboard", "outline") +
          '</div>' +
        '</article>'
      ).join("") + '</div>' : empty("You’re all caught up! No notifications right now.")) +
      '<details><summary>Notification preferences &amp; quiet hours</summary>' +
        form("notifications-prefs",
          '<div class="row">' +
            field("Quiet hours start (e.g. 22:00)", "quiet_start", np.quiet_start || "", 10, false) +
            field("Quiet hours end (e.g. 07:00)", "quiet_end", np.quiet_end || "", 10, false) +
          '</div>' +
          check("Allow short previews in notifications", "allow_previews", false, Boolean(np.allow_previews)),
          "Save preferences"
        ) +
      '</details>' +
    '</div>'
  );
}

function feedbackV2View() {
  const v = S.vote || {};
  const choices = ["Yes", "No", "Not sure"];
  const opt = ["Skip", ...choices];
  return (
    '<div class="stack">' +
      '<div class="section-head"><small>Help validate Waynexora</small><h1>Feedback</h1><p>Saving again updates your answer. Free-text reasons stay out of shared totals. ' + privacyNote + '</p></div>' +
      form("feedback-v2",
        select("1. Would you use a platform like Waynexora?", "vote", ["Choose one", ...choices], v.vote || "") +
        select("2. Did you find someone who understood your situation?", "understood", opt, v.understood || "Skip") +
        select("3. Was a shared experience helpful?", "helpful", opt, v.helpful || "Skip") +
        select("4. Did you discover a practical next step?", "next_step", opt, v.next_step || "Skip") +
        select("5. Would you come back to Waynexora?", "again", opt, v.again || "Skip") +
        select("6. Would you recommend Waynexora to another student?", "recommend", opt, v.recommend || "Skip") +
        select("What have you tried so far?", "actions", ["Skip", "Wrote privately", "Reached out", "Tried a suggestion", "None yet"], v.actions || "Skip") +
        field("7. What should we improve? (optional)", "improve", v.improve || "", 500, false) +
        field("8. What stopped you from using it further? (optional)", "stopped", v.stopped || "", 500, false) +
        select("9. Would you like to become a helper?", "want_helper", opt, v.want_helper || "Skip") +
        field("10. What new groups would you like to see? (optional)", "want_communities", v.want_communities || "", 300, false) +
        field("Any other thoughts? (optional)", "reason", v.reason || "", 500, false) +
        check("Ask me how things are going in My space after seven days.", "followup", false, Boolean(v.followup)),
        "Save feedback"
      ) +
    '</div>'
  );
}

// Enhanced Admin & Moderator Dashboard (requires MFA + WebAuthn passkey)
function adminDashboardView() {
  const tab = UI.adminTab || "queue";
  const ov = UI.adminOverview;
  const isAdmin = Boolean(S.metrics || ov);
  let content = "";

  if (tab === "queue") {
    content =
      helpAside() +
      (S.reports?.map((c) =>
        '<article class="stack-sm"><h2>' + (c.urgent ? "Urgent · " : "") + esc(caseName(c.kind)) + " #" + c.id + '</h2>' +
        '<p><strong>' + esc(c.alias) + '</strong><br>' + esc(c.reason) + '<br><span class="muted">' + esc(c.evidence || "") + '</span></p>' +
        '<div class="buttons">' +
          (!c.urgent ? b("Send to an admin", "escalate", "outline", c.id) : "") +
          (!c.urgent || S.metrics ? b("Done", "resolve", "outline", c.id) : '<span class="badge warn">Admin must check</span>') +
          (S.metrics ? (c.kind === "appeal" ? b("Reopen", "restore", "quiet", c.id) : b("Pause account", "suspend", "quiet", c.id)) : "") +
          b("Add note", "mod-note-modal", "quiet", c.id) +
        '</div></article>'
      ).join("") || "") +
      (S.pending?.map((e) =>
        '<article class="stack-sm">' + (e.urgent ? '<span class="badge bad">Urgent · safety hold</span>' : "") +
        '<small>' + esc(e.topic) + ' · ' + esc(e.alias) + '</small><h3>' + esc(e.title) + '</h3><p>' + esc(e.body) + '</p>' +
        '<div class="buttons">' +
          (e.urgent ? "" : b("Approve", "approve", "outline", e.id)) +
          b("Reject", "reject", "quiet", e.id) +
        '</div></article>'
      ).join("") || (!S.reports?.length ? empty("There’s nothing to review on this page.") : "")) +
      '<div class="buttons">' +
        (S.review_page ? b("Previous review page", "review", "outline", S.review_page - 1) : "") +
        (S.review_more ? b("Next review page", "review", "outline", S.review_page + 1) : "") +
      '</div>';
  } else if (tab === "mentors" && ov) {
    content = (ov.mentor_applications || []).length
      ? ov.mentor_applications.map((m) =>
        '<article class="stack-sm">' +
          '<div class="inline-row between"><strong>' + esc(m.alias) + '</strong><span class="badge ' + (m.status === "approved" ? "ok" : m.status === "pending" ? "warn" : "neutral") + '">' + esc(m.status) + '</span></div>' +
          '<p>' + esc(m.journey) + '</p>' +
          '<small class="muted">Boundaries: ' + esc(m.boundaries) + '</small>' +
          (m.status === "pending" ? '<div class="buttons">' +
            b("Approve (90 days)", "admin-mentor-approve", "primary", m.id) +
            b("Reject", "admin-mentor-reject", "quiet", m.id) +
          '</div>' : "") +
        '</article>'
      ).join("") : empty("No helper applications yet.");
  } else if (tab === "communities" && ov) {
    content =
      form("admin-community-save",
        '<h3>Create a new group</h3>' +
        field("Group name", "name", "", 80, true) +
        field("Description", "description", "", 300, true) +
        field("Tags (comma-separated)", "tags", "", 160, false) +
        field("Rules", "guidelines", "Be kind. Leave out personal info. No medical advice.", 600, false) +
        check("Sensitive group (always hide member count)", "sensitive", false, false),
        "Create group"
      ) +
      '<h3>Community requests</h3>' +
      ((ov.community_requests || []).map((r) =>
        '<article class="inline-row between"><div><strong>' + esc(r.name) + '</strong><p>' + esc(r.description) + '</p><small>' + esc(r.status) + '</small></div>' +
        (r.status === "open" ? '<div class="buttons">' + b("Approve & create", "admin-comm-req-approve", "primary", r.id) + b("Reject", "admin-comm-req-reject", "quiet", r.id) + '</div>' : "") +
        '</article>'
      ).join("") || empty("No pending group requests.")) +
      '<h3>Existing groups (' + (ov.communities?.length || 0) + ')</h3>' +
      '<div class="grid-2">' + (ov.communities || []).slice(0, 30).map((c) => '<div class="panel-soft"><strong>' + esc(c.name) + '</strong><p class="muted">' + esc(c.description) + '</p></div>').join("") + '</div>';
  } else if (tab === "analytics" && ov) {
    const an = ov.analytics || {};
    const vb = an.vote_breakdown || {};
    const bar = (label, pct) => '<div class="bar-row"><span>' + esc(label) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + (pct || 0) + '%"></div></div><span>' + (pct === null || pct === undefined ? "Hidden" : pct + "%") + '</span></div>';
    content =
      '<div class="grid-3">' +
        Object.entries({
          "Browser visits": an.visits,
          "Accounts": an.accounts,
          "Onboarding done": an.onboarding_completed,
          "Group joins": an.community_joins,
          "Posts sent": an.submissions,
          "Chats asked": an.chat_requests,
          "Chats accepted": an.accepted_chats,
          "Found helpful": an.helpful_students,
          "Returned 7+ days": an.returned_7d,
        }).map(([k, v]) => '<article><small>' + esc(k) + '</small><h2>' + esc(v === "Suppressed" ? "Hidden (<5)" : v) + '</h2></article>').join("") +
      '</div>' +
      '<article class="stack-sm"><h3>Would you use Waynexora? (n = ' + esc(vb.total) + ')</h3>' +
        bar("Yes", vb.Yes) + bar("No", vb.No) + bar("Not sure", vb["Not sure"]) +
        '<small class="muted">Counts below 5 are hidden to protect small groups. No fake data is shown.</small>' +
      '</article>' +
      '<article class="stack-sm"><h3>Health &amp; Backups</h3><p>Schema version: <strong>' + ov.schema + '</strong> · Local snapshots: <strong>' + ov.local_backups + '</strong> · Portable backups: <strong>' + ov.portable_backups + '</strong></p>' +
      b("Download totals JSON", "export", "outline") + '</article>' +
      form("resource", check("Show Tele-MANAS (14416) with 112", "show", false, S.line), "Save help numbers");
  } else if (tab === "content" && ov) {
    content =
      form("admin-announcement-save",
        '<h3>Post global announcement</h3>' +
        field("Title", "title", "", 100, true) +
        field("Message", "body", "", 600, true),
        "Publish announcement"
      ) +
      form("admin-resource-save",
        '<h3>Add verified resource</h3>' +
        '<div class="row">' + field("Area", "area", "Education and examinations", 80, true) + field("Region", "region", "India", 50, true) + '</div>' +
        field("Title", "title", "", 100, true) +
        field("Description", "description", "", 500, true) +
        field("Link (optional, tel: or https://)", "url", "", 200, false),
        "Add resource"
      ) +
      form("admin-guidelines-save",
        '<h3>Update platform rules</h3>' +
        field("Rules text", "body", ov.guidelines?.body || "", 2000, true),
        "Save new rules version"
      );
  } else if (tab === "audit" && ov) {
    content =
      '<h3>Recent team audit log (append-only)</h3>' +
      (ov.audit?.map((x) => '<p>' + esc([x.at, x.actor, x.action, x.target].join(" · ")) + '</p>').join("") || empty("No audit events yet.")) +
      '<h3>Security counters (last 30 days)</h3>' +
      (ov.security?.map((x) => '<p>' + esc([x.day, x.category, x.total].join(" · ")) + '</p>').join("") || empty("No security counters yet."));
  } else if (tab === "users" && ov) {
    content = '<div class="stack-sm">' + (ov.users || []).map((u) =>
      '<article class="inline-row between"><div><strong>' + esc(u.alias) + '</strong><br><small class="muted">Role: ' + esc(u.role) + (u.helper_approved ? ' · Approved helper' : '') + (u.suspended ? ' · Paused' : '') + '</small></div></article>'
    ).join("") + '</div>';
  }

  return (
    '<div class="stack">' +
      '<div class="section-head"><small>Staff only · Passkey protected</small><h1>Review queue &amp; admin</h1><p>You cannot approve your own content or helper application.</p></div>' +
      '<div class="tabs">' +
        b("Queue", "admin-tab", tab === "queue" ? "active" : "quiet", "queue") +
        (isAdmin ? (
          b("Helper apps", "admin-tab", tab === "mentors" ? "active" : "quiet", "mentors") +
          b("Groups", "admin-tab", tab === "communities" ? "active" : "quiet", "communities") +
          b("Analytics & Health", "admin-tab", tab === "analytics" ? "active" : "quiet", "analytics") +
          b("Content & Rules", "admin-tab", tab === "content" ? "active" : "quiet", "content") +
          b("Users", "admin-tab", tab === "users" ? "active" : "quiet", "users") +
          b("Audit & Security", "admin-tab", tab === "audit" ? "active" : "quiet", "audit")
        ) : "") +
      '</div>' +
      content +
    '</div>'
  );
}
