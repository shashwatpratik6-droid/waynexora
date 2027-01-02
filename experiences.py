"""Structured human experience library, drafts, bookmarks, and journey modal data."""

import json
from identity import require

STORY_FIELDS = (
    "problem",
    "situation",
    "impact",
    "feelings",
    "tried",
    "mistakes",
    "helped",
    "unhelpful",
    "pros_cons",
    "differently",
    "lesson",
    "steps",
    "advice",
    "can_help_with",
    "boundaries",
)


def list_stories(app, payload=None):
    payload = payload or {}
    me = app.uid
    topic = str(payload.get("topic") or "").strip()
    query = str(payload.get("query") or "").strip().lower()[:100]
    only_saved = payload.get("saved") is True
    only_mine = payload.get("mine") is True
    before = payload.get("before", 2**63 - 1)
    require(type(before) is int and before > 0)

    if only_mine:
        require(me)
        rows = app.all(
            """select e.id,e.owner,e.topic,e.goal,e.title,e.body,e.extra,e.status,e.visibility,e.draft,e.withdrawn,e.ai,e.created,u.alias,
            (select count(*) from reactions where target=e.id) as hearts,
            0 as liked,
            exists(select 1 from bookmarks where owner=? and item_type='entry' and item_id=e.id) as saved
            from entries e join users u on u.id=e.owner
            where e.owner=? and e.kind='story' and e.id<?
            order by e.id desc limit 25""",
            me, me, before,
        )
    else:
        rows = app.all(
            """select e.id,e.owner,e.topic,e.goal,e.title,e.body,e.extra,e.status,e.visibility,e.draft,e.withdrawn,e.ai,e.created,u.alias,
            (select count(*) from reactions where target=e.id) as hearts,
            exists(select 1 from reactions where target=e.id and owner=?) as liked,
            exists(select 1 from bookmarks where owner=? and item_type='entry' and item_id=e.id) as saved
            from entries e join users u on u.id=e.owner
            where e.kind='story' and e.status='approved' and e.visibility='community'
            and e.draft=0 and e.withdrawn=0 and e.parent is null and u.suspended=0 and e.id<?
            and u.id not in (select peer from blocks where owner=? union select owner from blocks where peer=?)
            order by e.id desc limit 60""",
            me or "", me or "", before, me or "", me or "",
        )
    items = []
    for r in rows:
        if topic and topic != "All" and r["topic"].lower() != topic.lower():
            continue
        if only_saved and not r["saved"]:
            continue
        try:
            extra = json.loads(r["extra"] or "{}")
        except Exception:
            extra = {}
        haystack = " ".join([r["title"], r["body"], r["topic"], " ".join(str(v) for v in extra.values())]).lower()
        if query and query not in haystack:
            continue
        helper_ok = bool(app.one("select 1 from eligible_helpers where owner=?", r["owner"]))
        items.append({
            "id": r["id"],
            "mine": r["owner"] == me,
            "alias": r["alias"],
            "topic": r["topic"],
            "goal": r["goal"],
            "title": r["title"],
            "body": r["body"],
            "extra": extra,
            "status": r["status"],
            "visibility": r["visibility"],
            "draft": bool(r["draft"]),
            "withdrawn": bool(r["withdrawn"]),
            "ai": bool(r["ai"]),
            "created": r["created"],
            "hearts": r["hearts"],
            "liked": bool(r["liked"]),
            "saved": bool(r["saved"]),
            "helper_approved": helper_ok,
        })
        if len(items) >= 20:
            break
    return {"items": items, "more": len(items) == 20}


def handle_action(app, a, d, safe, urgent, pick, topics, goals):
    me = app.uid
    if a == "stories-list":
        return list_stories(app, d)
    if a == "story-save":
        draft = d.get("draft") is True
        vis = pick(d.get("visibility", "private"), ["private", "community"])
        if draft:
            vis = "private"
        public = vis == "community"
        if public and d.get("consent") is not True:
            raise ValueError("Please confirm that you want to send this story for review.")
        topic = pick(d.get("topic") or "College life", topics)
        goal = pick(d.get("goal") or "Shared experience", goals)
        title = safe(d.get("title"), 100)
        body = safe(d.get("body"), 2000)
        extra = {}
        for k in STORY_FIELDS:
            val = d.get(k)
            if isinstance(val, str) and val.strip():
                extra[k] = safe(val, 600)
        ai = int(public and d.get("ai") is True)
        flag = urgent(" ".join([title, body, *extra.values()]))
        eid = d.get("id")
        status = "pending" if public else "private"
        comm_row = app.one(
            "select id from communities where slug = ?",
            ({
                "College life": "college-life",
                "Self-doubt": "self-doubt-confidence",
                "Relationships": "relationships",
                "Loneliness": "loneliness-belonging",
                "Career": "career-confusion",
            }.get(topic, "personal-growth"),),
        )
        comm_id = comm_row[0] if comm_row else None
        chan_row = app.one(
            "select id from community_channels where community_id=? and slug='shared-experiences'",
            comm_id,
        ) if comm_id else None
        chan_id = chan_row[0] if chan_row else None
        if eid:
            require(type(eid) is int and eid > 0)
            require(app.one("select id from entries where id=? and owner=? and kind='story'", eid, me))
            app.run(
                """update entries set topic=?,goal=?,title=?,body=?,visibility=?,status=?,extra=?,ai=?,draft=?,withdrawn=0,urgent=?,community_id=?,channel_id=?,edited_at=CURRENT_TIMESTAMP
                where id=? and owner=?""",
                topic, goal, title, body, vis, status, json.dumps(extra), ai, int(draft), int(flag), comm_id, chan_id, eid, me,
            )
        else:
            cur = app.run(
                """insert into entries(kind,topic,goal,title,body,visibility,status,campus,extra,ai,draft,withdrawn,urgent,owner,community_id,channel_id)
                values('story',?,?,?,?,?,?,'',?,?,?,0,?,?,?,?)""",
                topic, goal, title, body, vis, status, json.dumps(extra), ai, int(draft), int(flag), me, comm_id, chan_id,
            )
            eid = cur.lastrowid
        if not draft:
            app.event("submission")
        return {"id": eid, "urgent": flag, "status": status, "draft": draft}
    if a == "story-withdraw":
        eid = d.get("id")
        require(type(eid) is int and eid > 0)
        require(app.run("update entries set withdrawn=1,visibility='private',status='private',ai=0 where id=? and owner=? and kind='story'", eid, me).rowcount)
        return {"ok": True}
    if a == "bookmark":
        item_type = pick(d.get("item_type"), ["entry", "community", "resource"])
        item_id = d.get("item_id")
        require(type(item_id) is int and item_id > 0)
        # Ensure user cannot bookmark someone else's private entry.
        if item_type == "entry":
            require(app.one(
                "select id from entries where id=? and ((status='approved' and visibility='community' and withdrawn=0 and draft=0) or owner=?)",
                item_id, me,
            ))
        deleted = app.run(
            "delete from bookmarks where owner=? and item_type=? and item_id=?",
            me, item_type, item_id,
        ).rowcount
        if not deleted:
            app.run(
                "insert into bookmarks(owner,item_type,item_id) values(?,?,?)",
                me, item_type, item_id,
            )
        return {"saved": not bool(deleted)}
    raise ValueError("Unknown story action.")
