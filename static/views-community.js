"use strict";

function exploreCommunitiesView() {
  const list = UI.communities || [];
  const f = UI.commFilter || { query: "", language: "", support: "", joined: false };
  return (
    '<div class="stack">' +
      '<div class="section-head"><small>Discover</small><h1>Explore groups</h1><p>Find calm spaces around student challenges and shared interests. Member counts are hidden for small or sensitive groups.</p></div>' +
      form("comm-filter",
        '<div class="row">' +
          field("Search groups", "query", f.query, 100, false, "e.g. exam, coding, hostel") +
          select("Language", "language", [{ value: "", label: "All languages" }, "English", "Hindi", "Hinglish"], f.language) +
          select("Support type", "support", [{ value: "", label: "All support types" }, "Just listen", "Shared experience", "Practical steps"], f.support) +
        '</div>' +
        check("Show only groups I joined", "joined", false, f.joined),
        "Filter groups"
      ) +
      '<div class="buttons">' +
        b("Open workspace", "groups", "outline") +
        (S.me ? b("Request a new group", "request-group-modal", "outline") : "") +
      '</div>' +
      (list.length ? '<div class="grid-3">' + list.map((c) =>
        '<article class="stack-sm">' +
          '<div class="inline-row between">' +
            '<span class="icon-box">' + icon(c.icon_key) + '</span>' +
            (c.joined ? '<span class="badge ok">Joined</span>' : c.sensitive ? '<span class="badge neutral">Private count</span>' : '') +
          '</div>' +
          '<h2>' + esc(c.name) + '</h2>' +
          '<p>' + esc(c.description) + '</p>' +
          '<div class="chip-row">' + c.tags.slice(0, 3).map((t) => '<span class="badge neutral">' + esc(t) + '</span>').join("") + '</div>' +
          '<small class="muted">' + esc(c.languages.join(" · ")) + (c.member_count ? ' · ' + c.member_count + ' members' : '') + '</small>' +
          '<div class="buttons">' +
            b("Preview", "community-open", "outline", c.id) +
            (S.me ? b(c.joined ? "Leave" : "Join", c.joined ? "community-leave" : "community-join", c.joined ? "quiet" : "primary", c.id) : b("Join", "join", "primary")) +
          '</div>' +
        '</article>'
      ).join("") + '</div>' : empty("No groups matched your filter. Try clearing your search or request a new group.")) +
    '</div>'
  );
}

// Discord-style 3/4-pane Community Workspace
function groupsWorkspaceView() {
  const comms = UI.communities || [];
  const detail = UI.communityDetail;
  const activeComm = detail?.community;
  const channels = detail?.channels || [];
  const posts = UI.channelPosts?.items || [];
  const activeChan = UI.channelPosts?.channel;

  const grouped = {};
  for (const ch of channels) {
    (grouped[ch.category] ||= []).push(ch);
  }

  return (
    '<div class="stack">' +
      '<div class="inline-row between">' +
        '<div class="inline-row">' +
          '<button type="button" class="outline mobile-only" data-toggle-drawer>' + icon("menu") + ' Channels</button>' +
          '<h1>' + esc(activeComm ? activeComm.name : "Groups workspace") + '</h1>' +
        '</div>' +
        '<div class="buttons">' +
          b(icon("search") + " Search", "search", "outline") +
          b("Explore all", "explore", "outline") +
        '</div>' +
      '</div>' +
      '<div class="discord-shell ' + (activeComm ? "" : "no-info") + '">' +
        // Far-left community icon rail
        '<div class="rail" aria-label="Joined groups rail">' +
          b(icon("home"), S.me ? "dashboard" : "home", "rail-btn", "", 'title="Home" aria-label="Home"') +
          b(icon("compass"), "explore", "rail-btn", "", 'title="Explore groups" aria-label="Explore groups"') +
          comms.slice(0, 10).map((c) => {
            const initials = c.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
            return b(esc(initials), "community-open", "rail-btn " + (activeComm?.id === c.id ? "active" : ""), c.id, 'title="' + esc(c.name) + '" aria-label="' + esc(c.name) + '"');
          }).join("") +
          (S.me ? b(icon("plus"), "request-group-modal", "rail-btn", "", 'title="Request group" aria-label="Request a group"') : "") +
        '</div>' +

        // Channel sidebar
        '<div class="chan-sidebar ' + (UI.drawerOpen ? "" : "drawer-closed") + '" role="region" aria-label="Channels">' +
          (activeComm ? (
            '<div class="stack-sm">' +
              '<strong>' + esc(activeComm.name) + '</strong>' +
              '<small class="muted">' + (activeComm.member_count ? activeComm.member_count + ' members' : 'Private count') + '</small>' +
              (S.me ? '<div class="inline-row">' +
                b(activeComm.joined ? "Leave" : "Join", activeComm.joined ? "community-leave" : "community-join", activeComm.joined ? "outline" : "primary", activeComm.id) +
                (activeComm.joined ? b(activeComm.muted ? "Unmute" : "Mute", "community-mute", "quiet", activeComm.id) : "") +
              '</div>' : b("Sign in to join", "join", "primary")) +
            '</div>' +
            Object.entries(grouped).map(([cat, list]) =>
              '<div class="stack-sm"><div class="chan-cat">' + esc(cat) + '</div>' +
              list.map((ch) =>
                b('<span># ' + esc(ch.name) + '</span>' + (ch.unread ? '<span class="badge">' + ch.unread + '</span>' : ''), "channel-open", "chan-btn " + (activeChan?.id === ch.id ? "active" : ""), ch.id)
              ).join("") + '</div>'
            ).join("")
          ) : empty("Select a group from the left rail to view its channels.")) +
        '</div>' +

        // Main channel content
        '<section class="chan-main">' +
          (activeChan ? (
            '<div class="inline-row between">' +
              '<div><h2># ' + esc(activeChan.name) + '</h2><p class="muted">' + esc(activeChan.description || "") + '</p></div>' +
              (S.me && posts.length ? b("Mark read", "channel-mark-read", "outline", activeChan.id) : "") +
            '</div>' +
            (activeChan.slug === "community-guidelines" && activeComm?.guidelines
              ? '<div class="callout"><strong>Group rules:</strong> ' + esc(activeComm.guidelines) + '</div>' : "") +
            (activeChan.slug === "welcome" && detail?.announcements?.length
              ? detail.announcements.map((a) => '<article><h3>' + esc(a.title) + '</h3><p>' + esc(a.body) + '</p></article>').join("") : "") +
            (activeChan.slug === "mentor-support" && detail?.helpers?.length
              ? detail.helpers.map((h) => '<article class="inline-row between"><div><strong>' + esc(h.alias) + '</strong><p>' + esc(h.intro) + '</p></div>' + b("View Mentors", "mentors", "outline") + '</article>').join("") : "") +
            (S.me && !activeChan.read_only && activeComm?.joined ? form("channel-post",
              field("Title (short)", "title", "", 100, true, "e.g. How do you plan revision week?") +
              field("Message", "body", "", 2000, true, "Share only what feels safe. " + privacyNote) +
              check("I’m OK sharing this with the group after a reviewer checks it.", "consent", true),
              "Send for review", activeChan.id
            ) : (!S.me ? empty("Sign in and join this group to post.") : !activeComm?.joined && !activeChan.read_only ? '<div class="callout">Join <strong>' + esc(activeComm?.name) + '</strong> to share posts or replies in this channel.</div>' : "")) +
            '<div class="stack">' +
              (posts.length ? posts.map((p) =>
                '<article class="post-card ' + (p.pinned ? "pinned-banner" : "") + '">' +
                  '<div class="inline-row between">' +
                    '<strong>' + esc(p.alias) + (p.pinned ? ' <span class="badge">Pinned</span>' : '') + (p.status !== "approved" ? ' <span class="badge warn">' + esc(p.status === "pending" ? "Waiting for check" : "Not approved") + '</span>' : '') + '</strong>' +
                    '<small class="muted">' + esc(p.created || "") + '</small>' +
                  '</div>' +
                  '<h2>' + esc(p.title) + '</h2>' +
                  '<p>' + esc(p.body) + '</p>' +
                  '<div class="buttons">' +
                    (S.me && p.status === "approved" ? b((p.liked ? "Supported (" : "Support (") + p.hearts + ")", "react", "quiet", p.id) : "") +
                    (S.me && p.status === "approved" ? b(p.saved ? "Saved" : "Save", "bookmark-entry", "quiet", p.id) : "") +
                    (S.me && !p.mine && p.status === "approved" ? b("Report", "report", "quiet", p.id) : "") +
                    (S.me?.role !== "member" && S.me?.staff_verified && p.status === "approved" ? b(p.pinned ? "Unpin" : "Pin", "pin-toggle", "quiet", p.id, 'data-pinned="' + (p.pinned ? "0" : "1") + '"') : "") +
                    (p.reply_count ? '<span class="badge neutral">' + p.reply_count + ' replies</span>' : '') +
                  '</div>' +
                '</article>'
              ).join("") : empty("No approved posts in this channel yet. Start the conversation once joined!")) +
            '</div>'
          ) : empty("Pick a channel on the left to read posts.")) +
        '</section>' +

        // Right info sidebar (desktop)
        (activeComm ? (
          '<div class="info-sidebar" role="region" aria-label="Group info">' +
            '<h2>About this group</h2><p>' + esc(activeComm.description) + '</p>' +
            '<div class="chip-row">' + (activeComm.tags || []).map((t) => '<span class="badge neutral">' + esc(t) + '</span>').join("") + '</div>' +
            '<h2>Rules</h2><p class="muted">' + esc(activeComm.guidelines) + '</p>' +
            '<h2>Approved helpers</h2>' +
            (detail?.helpers?.length ? detail.helpers.map((h) => '<div class="panel-soft"><strong>' + esc(h.alias) + '</strong><p class="muted">' + esc(h.intro) + '</p></div>').join("") : '<p class="muted">No approved helpers listed yet.</p>') +
            b("Urgent help", "help", "outline") +
          '</div>'
        ) : "") +
      '</div>' +
    '</div>'
  );
}

// Unified Search across communities, stories, discussions, mentors, resources, own DMs & bookmarks.
function searchView() {
  const res = UI.searchResults;
  const tab = UI.searchType || "all";
  return (
    '<div class="stack">' +
      '<div class="section-head"><small>Discovery</small><h1>Search Waynexora</h1><p>Only public approved content and your own private messages or bookmarks are searched.</p></div>' +
      form("unified-search",
        '<div class="row">' +
          field("Keyword", "query", UI.searchQuery || "", 100, false, "e.g. exams, hostel, coding, friendship") +
          select("Category", "type", [
            { value: "all", label: "Everything" },
            { value: "communities", label: "Groups" },
            { value: "experiences", label: "Stories" },
            { value: "discussions", label: "Discussions" },
            { value: "mentors", label: "Approved mentors" },
            { value: "resources", label: "Resources" },
            ...(S.me ? [{ value: "messages", label: "My messages" }, { value: "bookmarks", label: "My bookmarks" }] : []),
          ], tab) +
          select("Sort", "sort", [{ value: "recent", label: "Newest" }, { value: "helpful", label: "Most supported" }, { value: "oldest", label: "Oldest" }], UI.searchSort || "recent") +
        '</div>',
        "Search"
      ) +
      (S.me && UI.searchHistory?.length ? '<div class="inline-row"><small class="muted">Recent:</small>' + UI.searchHistory.slice(0, 6).map((h) => b(esc(h.query), "search-rerun", "chip", h.query)).join("") + b("Clear history", "search-clear", "quiet") + '</div>' : "") +
      (res ? (
        '<div class="stack">' +
          (res.communities?.length ? '<h2>Groups</h2><div class="grid-2">' + res.communities.map((c) => '<article><strong>' + esc(c.name) + '</strong><p>' + esc(c.description) + '</p>' + b("Open", "community-open", "outline", c.id) + '</article>').join("") + '</div>' : "") +
          (res.experiences?.length ? '<h2>Stories</h2><div class="grid-2">' + res.experiences.map((e) => '<article><strong>' + esc(e.title) + '</strong><p>' + esc(e.body) + '</p><small>' + esc(e.alias) + '</small></article>').join("") + '</div>' : "") +
          (res.discussions?.length ? '<h2>Discussions</h2><div class="stack-sm">' + res.discussions.map((d) => '<article><strong>' + esc(d.title) + '</strong><p>' + esc(d.body) + '</p></article>').join("") + '</div>' : "") +
          (res.mentors?.length ? '<h2>Approved mentors</h2><div class="grid-2">' + res.mentors.map((m) => '<article><strong>' + esc(m.alias) + '</strong><p>' + esc(m.intro) + '</p>' + b("Open Mentors", "mentors", "outline") + '</article>').join("") + '</div>' : "") +
          (res.resources?.length ? '<h2>Resources</h2><div class="stack-sm">' + res.resources.map((r) => '<article><strong>' + esc(r.title) + '</strong><p>' + esc(r.description) + '</p></article>').join("") + '</div>' : "") +
          (res.messages?.length ? '<h2>My messages</h2><div class="stack-sm">' + res.messages.map((m) => '<article><strong>' + esc(m.alias) + '</strong><p>' + esc(m.body) + '</p>' + b("Open Chat", "chat", "quiet") + '</article>').join("") + '</div>' : "") +
          (res.bookmarks?.length ? '<h2>Saved items</h2><div class="stack-sm">' + res.bookmarks.map((bm) => '<article><strong>' + esc(bm.title) + '</strong><small class="muted">' + esc(bm.meta) + '</small></article>').join("") + '</div>' : "") +
          (!Object.values(res).some((arr) => arr?.length) ? empty("No results found. Try a shorter keyword or browse Explore groups.") : "") +
        '</div>'
      ) : "") +
    '</div>'
  );
}
