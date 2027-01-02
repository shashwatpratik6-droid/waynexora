"""Onboarding preferences, profile privacy, My Journey goals/logs, unified search, notifications."""

import json
from identity import require
from matching import parse_list, recommend, BROAD_AREAS

THEMES = ("dark", "light", "system")
AVATAR_COLORS = ("violet", "indigo", "teal", "rose", "amber", "slate")


def get_preferences(app):
    me = app.uid
    if not me:
        return None
    row = app.one("select * from user_preferences where owner=?", me)
    prof = app.one("select * from user_profiles where owner=?", me)
    npref = app.one("select * from notification_prefs where owner=?", me)
    prefs = {
        "intents": parse_list(row["intents_json"]) if row else [],
        "interests": parse_list(row["interests_json"]) if row else [],
        "challenges": parse_list(row["challenges_json"]) if row else [],
        "broad_area": row["broad_area"] if row else "",
        "support_pref": row["support_pref"] if row else "both",
        "participation": parse_list(row["participation_json"]) if row else [],
        "language": row["language"] if row else "English",
        "availability": row["availability"] if row else "Flexible",
        "support_format": row["support_format"] if row else "Text chat",
        "avoid_topics": parse_list(row["avoid_topics_json"]) if row else [],
        "theme": row["theme"] if row else "dark",
        "discoverable": bool(row["discoverable"]) if row else False,
        "allow_requests": True if not row else bool(row["allow_requests"]),
        "show_interests": bool(row["show_interests"]) if row else False,
        "show_communities": bool(row["show_communities"]) if row else False,
        "activity_visible": bool(row["activity_visible"]) if row else False,
        "typing_indicators": bool(row["typing_indicators"]) if row else False,
        "read_receipts": bool(row["read_receipts"]) if row else False,
        "onboarded_at": row["onboarded_at"] if row else None,
    }
    alias = app.u["alias"]
    default_initials = "".join(w[0] for w in alias.split()[:2]).upper()[:2]
    profile = {
        "avatar_color": prof["avatar_color"] if prof else "violet",
        "avatar_initials": (prof["avatar_initials"] if prof and prof["avatar_initials"] else default_initials),
        "bio": prof["bio"] if prof else "",
        "achievements": parse_list(prof["achievements_json"]) if prof else [],
    }
    notif_prefs = {
        "muted_kinds": parse_list(npref["muted_kinds_json"]) if npref else [],
        "quiet_start": npref["quiet_start"] if npref else "",
        "quiet_end": npref["quiet_end"] if npref else "",
        "allow_previews": bool(npref["allow_previews"]) if npref else False,
    }
    return {"preferences": prefs, "profile": profile, "notification_prefs": notif_prefs}


def search_all(app, payload):
    me = app.uid
    q = str(payload.get("query") or "").strip()[:100]
    kind = str(payload.get("type") or "all").lower()
    sort = str(payload.get("sort") or "recent").lower()
    if q and me and payload.get("save_history", True) is not False:
        app.run("insert into search_history(owner,query) values(?,?)", me, q)
    ql = q.lower()
    results = {"communities": [], "experiences": [], "discussions": [], "mentors": [], "resources": [], "messages": [], "bookmarks": []}

    if kind in ("all", "communities"):
        for c in app.all("select id,slug,name,description,tags_json,sensitive from communities where archived=0"):
            tags = parse_list(c["tags_json"])
            if not ql or ql in (c["name"] + " " + c["description"] + " " + " ".join(tags)).lower():
                results["communities"].append({"id": c["id"], "slug": c["slug"], "name": c["name"], "description": c["description"], "tags": tags})
        results["communities"] = results["communities"][:12]

    if kind in ("all", "experiences", "discussions"):
        order = "e.id asc" if sort == "oldest" else "hearts desc, e.id desc" if sort == "helpful" else "e.id desc"
        rows = app.all(
            f"""select e.id,e.kind,e.topic,e.title,e.body,e.community_id,e.channel_id,u.alias,
            (select count(*) from reactions where target=e.id) as hearts
            from entries e join users u on u.id=e.owner
            where e.status='approved' and e.visibility='community' and e.draft=0 and e.withdrawn=0
            and e.parent is null and u.suspended=0
            and u.id not in (select peer from blocks where owner=? union select owner from blocks where peer=?)
            order by {order} limit 80""",
            me or "", me or "",
        )
        for r in rows:
            if ql and ql not in (r["title"] + " " + r["body"] + " " + r["topic"]).lower():
                continue
            item = {"id": r["id"], "topic": r["topic"], "title": r["title"], "body": r["body"][:220], "alias": r["alias"], "hearts": r["hearts"], "community_id": r["community_id"], "channel_id": r["channel_id"]}
            if r["kind"] == "story" and kind in ("all", "experiences"):
                results["experiences"].append(item)
            elif r["kind"] != "story" and kind in ("all", "discussions"):
                results["discussions"].append(item)
        results["experiences"] = results["experiences"][:12]
        results["discussions"] = results["discussions"][:12]

    if kind in ("all", "mentors"):
        for m in app.all(
            """select u.alias,u.topic,mp.intro,mp.experience_tags_json,mp.available
            from users u join eligible_helpers eh on eh.owner=u.id
            left join mentor_profiles mp on mp.owner=u.id
            where u.suspended=0"""
        ):
            tags = parse_list(m["experience_tags_json"]) or ([m["topic"]] if m["topic"] else [])
            if not ql or ql in (m["alias"] + " " + (m["intro"] or "") + " " + " ".join(tags)).lower():
                results["mentors"].append({"alias": m["alias"], "intro": m["intro"] or "", "tags": tags, "available": bool(m["available"])})
        results["mentors"] = results["mentors"][:12]

    if kind in ("all", "resources"):
        for res in app.all("select id,area,title,description,url,region from resources where active=1"):
            if not ql or ql in (res["area"] + " " + res["title"] + " " + res["description"]).lower():
                results["resources"].append(res)

    if me and kind in ("all", "messages"):
        # Only search messages in requests where caller is sender or recipient.
        for msg in app.all(
            """select m.id,m.request_id,m.body,m.created,u.alias
            from messages m
            join requests r on r.id=m.request_id
            join users u on u.id=m.owner
            where (r.sender=? or r.recipient=?) and m.deleted_at is null
            order by m.id desc limit 60""",
            me, me,
        ):
            if not ql or ql in msg["body"].lower():
                results["messages"].append(msg)
        results["messages"] = results["messages"][:10]

    if me and kind in ("all", "bookmarks"):
        for bm in app.all(
            "select item_type,item_id,created_at from bookmarks where owner=? order by created_at desc limit 30",
            me,
        ):
            if bm["item_type"] == "entry":
                e = app.one("select id,title,topic,kind from entries where id=? and ((status='approved' and visibility='community' and withdrawn=0 and draft=0) or owner=?)", bm["item_id"], me)
                if e and (not ql or ql in e["title"].lower()):
                    results["bookmarks"].append({"item_type": "entry", "item_id": e["id"], "title": e["title"], "meta": e["topic"]})
            elif bm["item_type"] == "community":
                c = app.one("select id,name from communities where id=?", bm["item_id"])
                if c and (not ql or ql in c["name"].lower()):
                    results["bookmarks"].append({"item_type": "community", "item_id": c["id"], "title": c["name"], "meta": "Group"})

    return results


def handle_action(app, a, d, safe, pick):
    me = app.uid
    if a == "recommend":
        return recommend(app, d)
    if a == "search":
        return search_all(app, d)
    require(me)

    if a == "preferences-save":
        intents = [safe(str(x), 80) for x in (d.get("intents") or [])[:10] if str(x).strip()]
        interests = [safe(str(x), 60) for x in (d.get("interests") or [])[:30] if str(x).strip()]
        challenges = [safe(str(x), 80) for x in (d.get("challenges") or [])[:25] if str(x).strip()]
        area = str(d.get("broad_area") or "").strip()
        if area and area not in BROAD_AREAS:
            area = "Something else"
        support_pref = pick(d.get("support_pref") or "both", ["listen", "practical", "both", "Just listen", "Practical steps", "A bit of both"])
        participation = [safe(str(x), 80) for x in (d.get("participation") or [])[:10] if str(x).strip()]
        language = safe(d.get("language") or "English", 40)
        availability = safe(d.get("availability") or "Flexible", 80)
        support_format = safe(d.get("support_format") or "Text chat", 60)
        avoid = [safe(str(x), 60) for x in (d.get("avoid_topics") or [])[:15] if str(x).strip()]
        theme = pick(d.get("theme") or "dark", THEMES)
        mark_onboarded = d.get("complete_onboarding") is True

        app.run(
            """insert into user_preferences(owner,intents_json,interests_json,challenges_json,broad_area,support_pref,
            participation_json,language,availability,support_format,avoid_topics_json,theme,
            discoverable,allow_requests,show_interests,show_communities,activity_visible,typing_indicators,read_receipts,onboarded_at,updated_at)
            values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,CASE WHEN ? THEN unixepoch() ELSE NULL END,CURRENT_TIMESTAMP)
            on conflict(owner) do update set
            intents_json=excluded.intents_json,interests_json=excluded.interests_json,challenges_json=excluded.challenges_json,
            broad_area=excluded.broad_area,support_pref=excluded.support_pref,participation_json=excluded.participation_json,
            language=excluded.language,availability=excluded.availability,support_format=excluded.support_format,
            avoid_topics_json=excluded.avoid_topics_json,theme=excluded.theme,
            discoverable=excluded.discoverable,allow_requests=excluded.allow_requests,
            show_interests=excluded.show_interests,show_communities=excluded.show_communities,
            activity_visible=excluded.activity_visible,typing_indicators=excluded.typing_indicators,
            read_receipts=excluded.read_receipts,
            onboarded_at=COALESCE(user_preferences.onboarded_at, excluded.onboarded_at),
            updated_at=CURRENT_TIMESTAMP""",
            me, json.dumps(intents), json.dumps(interests), json.dumps(challenges),
            area, support_pref, json.dumps(participation), language, availability, support_format,
            json.dumps(avoid), theme,
            int(d.get("discoverable") is True), int(d.get("allow_requests", True) is True),
            int(d.get("show_interests") is True), int(d.get("show_communities") is True),
            int(d.get("activity_visible") is True), int(d.get("typing_indicators") is True),
            int(d.get("read_receipts") is True), int(mark_onboarded),
        )
        if mark_onboarded:
            app.event("onboarding_complete")
        return {"ok": True, "recommendations": recommend(app, d)}

    if a == "theme-save":
        theme = pick(d.get("theme"), THEMES)
        app.run(
            "insert into user_preferences(owner,theme) values(?,?) on conflict(owner) do update set theme=excluded.theme,updated_at=CURRENT_TIMESTAMP",
            me, theme,
        )
        return {"ok": True, "theme": theme}

    if a == "interest-suggest":
        name = safe(d.get("name"), 60)
        app.run("insert into interest_suggestions(owner,name) values(?,?)", me, name)
        return {"ok": True}

    if a == "profile-save":
        color = pick(d.get("avatar_color") or "violet", AVATAR_COLORS)
        initials = safe(d.get("avatar_initials") or "S", 3).upper()
        bio = safe(d["bio"], 300) if d.get("bio") else ""
        app.run(
            """insert into user_profiles(owner,avatar_color,avatar_initials,bio,updated_at)
            values(?,?,?,?,CURRENT_TIMESTAMP)
            on conflict(owner) do update set avatar_color=excluded.avatar_color,avatar_initials=excluded.avatar_initials,bio=excluded.bio,updated_at=CURRENT_TIMESTAMP""",
            me, color, initials, bio,
        )
        return {"ok": True}

    if a == "problem-intake":
        area = pick(d.get("area"), BROAD_AREAS)
        descr = safe(d["description"], 650) if d.get("description") else ""
        pref = pick(d.get("support_pref") or "both", ["listen", "practical", "both"])
        vis = pick(d.get("visibility") or "match_only", ["private", "match_only", "community", "mentor"])
        save = d.get("save_private") is not False and vis != "match_only"
        if save:
            app.run(
                "insert into problem_intakes(owner,area,description,support_pref,visibility,consent_match) values(?,?,?,?,?,1)",
                me, area, descr, pref, vis,
            )
        recs = recommend(app, {"area": area, "description": descr, "support_pref": pref})
        return {"ok": True, "recommendations": recs}

    if a == "journey-load":
        goals = app.all("select * from journey_goals where owner=? order by id desc", me)
        logs = app.all("select * from journey_logs where owner=? order by id desc limit 100", me)
        return {"goals": goals, "logs": logs}

    if a == "journey-goal-save":
        gid = d.get("id")
        title = safe(d.get("title"), 100)
        cat = safe(d.get("category") or "Personal growth", 60)
        target = int(d.get("target_value") or 1)
        current = int(d.get("current_value") or 0)
        require(1 <= target <= 365 and 0 <= current <= target)
        unit = safe(d.get("unit") or "step", 24)
        status = "completed" if current >= target else pick(d.get("status") or "active", ["active", "paused", "completed"])
        if gid:
            require(type(gid) is int and gid > 0)
            require(app.run(
                "update journey_goals set title=?,category=?,target_value=?,current_value=?,unit=?,status=?,updated_at=CURRENT_TIMESTAMP where id=? and owner=?",
                title, cat, target, current, unit, status, gid, me,
            ).rowcount)
        else:
            gid = app.run(
                "insert into journey_goals(owner,title,category,target_value,current_value,unit,status) values(?,?,?,?,?,?,?)",
                me, title, cat, target, current, unit, status,
            ).lastrowid
        return {"id": gid, "status": status}

    if a == "journey-goal-delete":
        gid = d.get("id")
        require(type(gid) is int and gid > 0)
        app.run("delete from journey_goals where id=? and owner=?", gid, me)
        return {"ok": True}

    if a == "journey-log-save":
        etype = pick(d.get("entry_type") or "reflection", ["reflection", "checkin", "milestone", "step"])
        mood = safe(d["mood"], 30) if d.get("mood") else ""
        title = safe(d.get("title"), 100)
        body = safe(d["body"], 1200) if d.get("body") else ""
        tried = safe(d["tried"], 400) if d.get("tried") else ""
        worked = safe(d["worked"], 400) if d.get("worked") else ""
        didnt = safe(d["didnt_work"], 400) if d.get("didnt_work") else ""
        nxt = safe(d["next_step"], 300) if d.get("next_step") else ""
        lid = app.run(
            "insert into journey_logs(owner,entry_type,mood,title,body,tried,worked,didnt_work,next_step) values(?,?,?,?,?,?,?,?,?)",
            me, etype, mood, title, body, tried, worked, didnt, nxt,
        ).lastrowid
        return {"id": lid}

    if a == "journey-log-delete":
        lid = d.get("id")
        require(type(lid) is int and lid > 0)
        app.run("delete from journey_logs where id=? and owner=?", lid, me)
        return {"ok": True}

    if a == "journey-export":
        return {
            "exported_at": "local",
            "goals": app.all("select title,category,target_value,current_value,unit,status,created_at from journey_goals where owner=? order by id", me),
            "logs": app.all("select entry_type,mood,title,body,tried,worked,didnt_work,next_step,created_at from journey_logs where owner=? order by id", me),
        }

    if a == "notifications-list":
        rows = app.all("select * from notifications where owner=? order by id desc limit 50", me)
        unread = app.one("select count(*) from notifications where owner=? and read_at is null", me)[0]
        return {"notifications": rows, "unread": unread}

    if a == "notifications-read":
        nid = d.get("id")
        if nid == "all":
            app.run("update notifications set read_at=CURRENT_TIMESTAMP where owner=? and read_at is null", me)
        else:
            require(type(nid) is int and nid > 0)
            app.run("update notifications set read_at=CURRENT_TIMESTAMP where id=? and owner=?", nid, me)
        return {"ok": True}

    if a == "notifications-clear":
        app.run("delete from notifications where owner=?", me)
        return {"ok": True}

    if a == "notifications-prefs":
        muted = [safe(str(x), 40) for x in (d.get("muted_kinds") or [])[:15]]
        qs = safe(d["quiet_start"], 10) if d.get("quiet_start") else ""
        qe = safe(d["quiet_end"], 10) if d.get("quiet_end") else ""
        allow = int(d.get("allow_previews") is True)
        app.run(
            """insert into notification_prefs(owner,muted_kinds_json,quiet_start,quiet_end,allow_previews)
            values(?,?,?,?,?) on conflict(owner) do update set muted_kinds_json=excluded.muted_kinds_json,
            quiet_start=excluded.quiet_start,quiet_end=excluded.quiet_end,allow_previews=excluded.allow_previews""",
            me, json.dumps(muted), qs, qe, allow,
        )
        return {"ok": True}

    if a == "search-history":
        return {"history": app.all("select id,query,created_at from search_history where owner=? order by id desc limit 15", me)}

    if a == "search-history-clear":
        app.run("delete from search_history where owner=?", me)
        return {"ok": True}

    if a == "mute-user":
        alias = safe(d.get("alias"), 40)
        target = app.one("select id from users where alias=?", alias)
        require(target and target[0] != me)
        if d.get("mute", True):
            app.run("insert or ignore into user_mutes(owner,muted_user) values(?,?)", me, target[0])
        else:
            app.run("delete from user_mutes where owner=? and muted_user=?", me, target[0])
        return {"ok": True}

    if a == "feedback-v2":
        choices = ["Yes", "No", "Not sure"]
        vote = pick(d.get("vote"), choices)
        helpful = pick(d.get("helpful") or "Skip", choices + ["Skip"])
        again = pick(d.get("again") or "Skip", choices + ["Skip"])
        actions = pick(
            d.get("actions") or "Skip",
            ["Skip", "Wrote privately", "Reached out", "Tried a suggestion", "None yet"],
        )
        reason = safe(d["reason"], 500) if d.get("reason") else ""
        understood = pick(d.get("understood") or "Skip", choices + ["Skip"])
        next_step = pick(d.get("next_step") or "Skip", choices + ["Skip"])
        recommend_ans = pick(d.get("recommend") or "Skip", choices + ["Skip"])
        improve = safe(d["improve"], 500) if d.get("improve") else ""
        stopped = safe(d["stopped"], 500) if d.get("stopped") else ""
        want_helper = pick(d.get("want_helper") or "Skip", choices + ["Skip"])
        want_comm = safe(d["want_communities"], 300) if d.get("want_communities") else ""
        followup = int(d.get("followup") is True)
        app.run(
            """insert or replace into votes(owner,vote,reason,helpful,again,actions,followup,understood,next_step,recommend,improve,stopped,want_helper,want_communities)
            values(?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            me, vote, reason, helpful, again, actions, followup,
            understood, next_step, recommend_ans, improve, stopped, want_helper, want_comm,
        )
        if followup:
            app.run("insert or ignore into checkins(owner,due) values(?,unixepoch()+604800)", me)
        else:
            app.run("delete from checkins where owner=?", me)
        if helpful == "Yes":
            app.event("helpful")
        return {"ok": True}

    raise ValueError("Unknown journey action.")
