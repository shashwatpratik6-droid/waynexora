"""Mentor applications, profiles, availability slots, and free text-session booking."""

import json
from identity import require
from matching import parse_list

DAYS = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")


def _notify(app, owner, kind, title, preview="", link_type="mentors", link_id=0):
    app.run(
        "insert into notifications(owner,kind,title,preview,link_type,link_id) values(?,?,?,?,?,?)",
        owner, kind, title, preview, link_type, link_id,
    )


def list_mentors(app, payload=None):
    payload = payload or {}
    me = app.uid
    topic = str(payload.get("topic") or "").strip().lower()
    lang = str(payload.get("language") or "").strip().lower()
    support = str(payload.get("support") or "").strip().lower()
    only_avail = payload.get("available") is True

    excluded = set()
    if me:
        for r in app.run(
            "select peer from blocks where owner=? union select owner from blocks where peer=?",
            me, me,
        ):
            excluded.add(r[0])

    mentors = []
    for m in app.all(
        """select u.id,u.alias,u.topic,u.goal,u.helper,u.until_at,
        mp.intro,mp.experience_tags_json,mp.support_areas_json,mp.languages_json,
        mp.boundaries,mp.timezone,mp.available,
        up.avatar_color,up.avatar_initials,
        pref.discoverable,pref.allow_requests
        from users u
        join eligible_helpers eh on eh.owner=u.id
        left join mentor_profiles mp on mp.owner=u.id
        left join user_profiles up on up.owner=u.id
        left join user_preferences pref on pref.owner=u.id
        where u.suspended=0"""
    ):
        if m["id"] in excluded:
            continue
        avail = bool(m["available"] or (m["helper"] and m["until_at"]))
        if only_avail and not avail:
            continue
        tags = parse_list(m["experience_tags_json"]) or ([m["topic"]] if m["topic"] else [])
        areas = parse_list(m["support_areas_json"]) or ([m["goal"]] if m["goal"] else [])
        langs = parse_list(m["languages_json"]) or ["English"]
        if topic and not any(topic in t.lower() for t in tags):
            continue
        if lang and not any(lang == l.lower() for l in langs):
            continue
        if support and not any(support in a.lower() for a in areas):
            continue
        slots = app.all(
            "select id,day_of_week,start_time,end_time,timezone from mentor_slots where owner=? and active=1 order by id",
            m["id"],
        )
        mentors.append({
            "alias": m["alias"],
            "is_me": m["id"] == me,
            "intro": m["intro"] or f"Approved helper with lived experience in {m['topic'] or 'student life'}.",
            "tags": tags,
            "support_areas": areas,
            "languages": langs,
            "boundaries": m["boundaries"] or "Personal experience only. No medical, legal, or crisis advice.",
            "timezone": m["timezone"] or "Asia/Kolkata",
            "available": avail,
            "allow_requests": True if m["allow_requests"] is None else bool(m["allow_requests"]),
            "avatar_color": m["avatar_color"] or "violet",
            "avatar_initials": m["avatar_initials"] or "".join(w[0] for w in m["alias"].split()[:2]).upper(),
            "slots": slots,
        })
    mentors.sort(key=lambda x: (-int(x["available"]), x["alias"]))
    return {"mentors": mentors}


def my_sessions(app):
    me = app.uid
    rows = app.all(
        """select s.*,
        m.alias as mentor_alias, r.alias as requester_alias
        from sessions_booked s
        join users m on m.id=s.mentor_id
        join users r on r.id=s.requester_id
        where s.mentor_id=? or s.requester_id=?
        order by s.id desc limit 50""",
        me, me,
    )
    out = []
    for x in rows:
        out.append({
            "id": x["id"],
            "role": "mentor" if x["mentor_id"] == me else "requester",
            "peer_alias": x["requester_alias"] if x["mentor_id"] == me else x["mentor_alias"],
            "topic": x["topic"],
            "note": x["note"],
            "scheduled_start": x["scheduled_start"],
            "duration_min": x["duration_min"],
            "timezone": x["timezone"],
            "status": x["status"],
            "feedback_rating": x["feedback_rating"] if x["requester_id"] == me else None,
            "feedback_note": x["feedback_note"] if x["requester_id"] == me else None,
            "created_at": x["created_at"],
        })
    return {"sessions": out}


def handle_action(app, a, d, safe, pick):
    me = app.uid
    if a == "mentor-list":
        return list_mentors(app, d)
    if a == "mentor-apply":
        topics = [safe(str(t), 60) for t in (d.get("topics") or [])[:8] if str(t).strip()]
        if not topics:
            raise ValueError("Choose at least one topic you have experience with.")
        journey = safe(d.get("journey"), 1500)
        boundaries = safe(d.get("boundaries"), 500)
        challenges = safe(d["challenges"], 600) if d.get("challenges") else ""
        lessons = safe(d["lessons"], 600) if d.get("lessons") else ""
        support_areas = safe(d["support_areas"], 400) if d.get("support_areas") else ""
        langs = [safe(str(l), 40) for l in (d.get("languages") or ["English"])[:5] if str(l).strip()]
        avail = safe(d["availability_text"], 200) if d.get("availability_text") else "Flexible"
        mode = pick(d.get("communication_mode") or "Text chat", ["Text chat", "Scheduled text session"])
        checklist = [str(x)[:80] for x in (d.get("checklist") or [])[:10]]
        if len(checklist) < 4:
            raise ValueError("Please confirm all orientation and safety checklist items.")
        quiz_ans = str(d.get("quiz_answer") or "")
        passed = int(quiz_ans == "Ask what would help and respect their limits")
        if not passed:
            raise ValueError("Check your answer on the safety question and try again.")
        existing = app.one("select id from mentor_applications where owner=? and status='pending'", me)
        if existing:
            app.run(
                """update mentor_applications set topics_json=?,journey=?,challenges=?,lessons=?,support_areas=?,
                boundaries=?,languages_json=?,availability_text=?,communication_mode=?,checklist_json=?,
                quiz_answer=?,quiz_passed=?,updated_at=CURRENT_TIMESTAMP where id=?""",
                json.dumps(topics), journey, challenges, lessons, support_areas,
                boundaries, json.dumps(langs), avail, mode, json.dumps(checklist),
                quiz_ans, passed, existing[0],
            )
            return {"id": existing[0], "status": "pending"}
        cur = app.run(
            """insert into mentor_applications(owner,topics_json,journey,challenges,lessons,support_areas,
            boundaries,languages_json,availability_text,communication_mode,checklist_json,quiz_answer,quiz_passed,status)
            values(?,?,?,?,?,?,?,?,?,?,?,?,?,'pending')""",
            me, json.dumps(topics), journey, challenges, lessons, support_areas,
            boundaries, json.dumps(langs), avail, mode, json.dumps(checklist), quiz_ans, passed,
        )
        return {"id": cur.lastrowid, "status": "pending"}
    if a == "mentor-my-application":
        row = app.one(
            "select id,topics_json,journey,boundaries,status,review_note,created_at,updated_at from mentor_applications where owner=? order by id desc limit 1",
            me,
        )
        prof = app.one("select * from mentor_profiles where owner=?", me)
        slots = app.all("select id,day_of_week,start_time,end_time,timezone from mentor_slots where owner=? and active=1 order by id", me)
        approved = bool(app.one("select 1 from eligible_helpers where owner=?", me))
        return {
            "application": dict(row) if row else None,
            "approved": approved,
            "profile": dict(prof) if prof else None,
            "slots": slots,
        }
    if a == "mentor-profile-save":
        require(app.one("select 1 from eligible_helpers where owner=?", me))
        intro = safe(d.get("intro"), 400)
        tags = [safe(str(x), 50) for x in (d.get("experience_tags") or [])[:8] if str(x).strip()]
        areas = [safe(str(x), 50) for x in (d.get("support_areas") or [])[:5] if str(x).strip()]
        langs = [safe(str(x), 40) for x in (d.get("languages") or ["English"])[:5] if str(x).strip()]
        bounds = safe(d.get("boundaries"), 400)
        tz = safe(d.get("timezone") or "Asia/Kolkata", 60)
        avail = int(d.get("available") is True)
        app.run(
            """insert into mentor_profiles(owner,intro,experience_tags_json,support_areas_json,languages_json,boundaries,timezone,available,updated_at)
            values(?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
            on conflict(owner) do update set intro=excluded.intro,experience_tags_json=excluded.experience_tags_json,
            support_areas_json=excluded.support_areas_json,languages_json=excluded.languages_json,
            boundaries=excluded.boundaries,timezone=excluded.timezone,available=excluded.available,updated_at=CURRENT_TIMESTAMP""",
            me, intro, json.dumps(tags), json.dumps(areas), json.dumps(langs), bounds, tz, avail,
        )
        return {"ok": True}
    if a == "mentor-slot-add":
        require(app.one("select 1 from eligible_helpers where owner=?", me))
        day = pick(d.get("day_of_week"), DAYS)
        start = safe(d.get("start_time"), 10)
        end = safe(d.get("end_time"), 10)
        tz = safe(d.get("timezone") or "Asia/Kolkata", 60)
        cur = app.run(
            "insert into mentor_slots(owner,day_of_week,start_time,end_time,timezone) values(?,?,?,?,?)",
            me, day, start, end, tz,
        )
        return {"id": cur.lastrowid}
    if a == "mentor-slot-delete":
        sid = d.get("id")
        require(type(sid) is int and sid > 0)
        app.run("delete from mentor_slots where id=? and owner=?", sid, me)
        return {"ok": True}
    if a == "session-list":
        return my_sessions(app)
    if a == "session-book":
        mentor_alias = safe(d.get("alias"), 40)
        target = app.one(
            "select u.id from users u join eligible_helpers eh on eh.owner=u.id where u.alias=? and u.suspended=0",
            mentor_alias,
        )
        require(target and app.available(target[0]))
        topic = safe(d.get("topic") or "Student support", 80)
        note = safe(d["note"], 400) if d.get("note") else ""
        when = str(d.get("scheduled_start") or "").strip()[:40]
        if not when or not __import__("re").fullmatch(r"\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}", when):
            raise ValueError("Enter a date and time like 2027-01-10 18:00.")
        tz = safe(d.get("timezone") or "Asia/Kolkata", 60)
        dur = d.get("duration_min", 30)
        if dur not in (15, 30, 45, 60):
            dur = 30
        cur = app.run(
            "insert into sessions_booked(mentor_id,requester_id,topic,note,scheduled_start,duration_min,timezone,status) values(?,?,?,?,?,?,?,'requested')",
            target[0], me, topic, note, when, dur, tz,
        )
        _notify(app, target[0], "session", "New session request", "", "mentors", cur.lastrowid)
        app.audience = (me, target[0])
        return {"id": cur.lastrowid, "status": "requested"}
    if a == "session-update":
        sid = d.get("id")
        status = pick(d.get("status"), ["accepted", "declined", "cancelled", "rescheduled", "completed"])
        require(type(sid) is int and sid > 0)
        s = app.one("select * from sessions_booked where id=? and (mentor_id=? or requester_id=?)", sid, me, me)
        require(s)
        if status in ("accepted", "declined"):
            require(s["mentor_id"] == me and s["status"] == "requested")
        if status == "completed":
            require(s["status"] == "accepted")
        new_time = str(d["scheduled_start"]).strip()[:40] if status == "rescheduled" else s["scheduled_start"]
        if status == "rescheduled" and not __import__("re").fullmatch(r"\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}", new_time):
            raise ValueError("Enter a date and time like 2027-01-10 18:00.")
        app.run(
            "update sessions_booked set status=?,scheduled_start=?,updated_at=CURRENT_TIMESTAMP where id=?",
            status, new_time, sid,
        )
        other = s["requester_id"] if s["mentor_id"] == me else s["mentor_id"]
        _notify(app, other, "session", f"Session {status}", "", "mentors", sid)
        app.audience = (me, other)
        return {"ok": True, "status": status}
    if a == "session-feedback":
        sid = d.get("id")
        require(type(sid) is int and sid > 0)
        rating = pick(d.get("rating"), ["Helpful", "Somewhat helpful", "Not helpful"])
        note = safe(d["note"], 400) if d.get("note") else ""
        require(
            app.run(
                "update sessions_booked set feedback_rating=?,feedback_note=?,updated_at=CURRENT_TIMESTAMP where id=? and requester_id=?",
                rating, note, sid, me,
            ).rowcount
        )
        return {"ok": True}
    raise ValueError("Unknown mentor action.")
