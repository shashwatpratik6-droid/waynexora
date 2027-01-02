"""Discord-style communities, channels, memberships, discussions, and requests."""

import json
import re
from identity import require
from matching import parse_list


def slugify(text):
    slug = re.sub(r"[^a-z0-9]+", "-", str(text).lower()).strip("-")
    return slug[:60] or "group"


def list_communities(app, payload=None):
    payload = payload or {}
    me = app.uid
    query = str(payload.get("query") or "").strip().lower()[:100]
    tag = str(payload.get("tag") or "").strip().lower()
    lang = str(payload.get("language") or "").strip().lower()
    support = str(payload.get("support") or "").strip().lower()
    only_joined = payload.get("joined") is True

    items = []
    for c in app.all("select * from communities where archived=0 order by name"):
        tags = parse_list(c["tags_json"])
        langs = parse_list(c["languages_json"])
        stypes = parse_list(c["support_types_json"])
        if query and query not in (c["name"] + " " + c["description"] + " " + " ".join(tags)).lower():
            continue
        if tag and not any(tag == t.lower() for t in tags):
            continue
        if lang and not any(lang == l.lower() for l in langs):
            continue
        if support and not any(support == s.lower() for s in stypes):
            continue
        member = app.one(
            "select role,muted,favourited from community_members where owner=? and community_id=?",
            me, c["id"],
        ) if me else None
        if only_joined and not member:
            continue
        count = app.one(
            "select count(*) from community_members where community_id=?", c["id"]
        )[0]
        # Suppress counts for sensitive or small communities (<5).
        safe_count = None if (c["sensitive"] or count < 5) else count
        channels = app.all(
            "select id,category,slug,name,description,channel_type,sort_order,read_only from community_channels where community_id=? and archived=0 order by sort_order,id",
            c["id"],
        )
        items.append({
            "id": c["id"],
            "slug": c["slug"],
            "name": c["name"],
            "description": c["description"],
            "icon_key": c["icon_key"],
            "tags": tags,
            "languages": langs,
            "support_types": stypes,
            "guidelines": c["guidelines"],
            "sensitive": bool(c["sensitive"]),
            "member_count": safe_count,
            "joined": bool(member),
            "muted": bool(member["muted"]) if member else False,
            "favourited": bool(member["favourited"]) if member else False,
            "role": member["role"] if member else None,
            "channels": channels,
        })
    return {"communities": items}


def community_detail(app, cid):
    c = app.one("select * from communities where id=? and archived=0", cid)
    require(c)
    me = app.uid
    member = app.one(
        "select role,muted,favourited from community_members where owner=? and community_id=?",
        me, cid,
    ) if me else None
    channels = app.all(
        "select id,category,slug,name,description,channel_type,sort_order,read_only from community_channels where community_id=? and archived=0 order by sort_order,id",
        cid,
    )
    # Unread indicators per channel for signed-in member.
    for ch in channels:
        if me:
            last_read = app.one(
                "select last_read_id from channel_reads where owner=? and channel_id=?",
                me, ch["id"],
            )
            lr = last_read[0] if last_read else 0
            ch["unread"] = app.one(
                """select count(*) from entries e join users u on u.id=e.owner
                where e.channel_id=? and e.status='approved' and e.visibility='community'
                and e.draft=0 and e.withdrawn=0 and u.suspended=0 and e.id>?""",
                ch["id"], lr,
            )[0]
        else:
            ch["unread"] = 0
    announcements = app.all(
        "select id,title,body,created_at from announcements where active=1 and (community_id=? or community_id is null) order by id desc limit 5",
        cid,
    )
    # Available approved helpers associated with community name/tags.
    tags_low = [t.lower() for t in parse_list(c["tags_json"])] + [c["name"].lower()]
    helpers = []
    for h in app.all(
        """select u.alias,u.topic,u.goal,mp.intro,mp.available,mp.experience_tags_json
        from users u join eligible_helpers eh on eh.owner=u.id
        left join mentor_profiles mp on mp.owner=u.id
        where u.suspended=0"""
    ):
        htags = [t.lower() for t in parse_list(h["experience_tags_json"])] + ([h["topic"].lower()] if h["topic"] else [])
        if any(any(t in ht or ht in t for ht in htags) for t in tags_low):
            helpers.append({
                "alias": h["alias"],
                "intro": h["intro"] or f"Approved helper · {h['topic'] or 'Student support'}",
                "available": bool(h["available"]),
            })
    count = app.one("select count(*) from community_members where community_id=?", cid)[0]
    return {
        "community": {
            "id": c["id"],
            "slug": c["slug"],
            "name": c["name"],
            "description": c["description"],
            "icon_key": c["icon_key"],
            "tags": parse_list(c["tags_json"]),
            "languages": parse_list(c["languages_json"]),
            "support_types": parse_list(c["support_types_json"]),
            "guidelines": c["guidelines"],
            "sensitive": bool(c["sensitive"]),
            "member_count": None if (c["sensitive"] or count < 5) else count,
            "joined": bool(member),
            "muted": bool(member["muted"]) if member else False,
            "favourited": bool(member["favourited"]) if member else False,
        },
        "channels": channels,
        "announcements": announcements,
        "helpers": helpers[:6],
    }


def channel_posts(app, channel_id, before=2**63 - 1):
    me = app.uid
    ch = app.one(
        "select cc.*,c.archived as c_arch,c.name as community_name from community_channels cc join communities c on c.id=cc.community_id where cc.id=? and cc.archived=0 and c.archived=0",
        channel_id,
    )
    require(ch)
    rows = app.all(
        """select e.id,e.owner,e.kind,e.topic,e.title,e.body,e.extra,e.goal,e.pinned,e.status,e.created,e.edited_at,e.reply_to,u.alias,
        (select count(*) from reactions where target=e.id) as hearts,
        exists(select 1 from reactions where target=e.id and owner=?) as liked,
        exists(select 1 from bookmarks where owner=? and item_type='entry' and item_id=e.id) as saved,
        (select count(*) from entries r join users ru on ru.id=r.owner where r.parent=e.id and r.status='approved' and r.visibility='community' and ru.suspended=0) as reply_count
        from entries e join users u on u.id=e.owner
        where e.channel_id=? and e.parent is null and e.draft=0 and e.withdrawn=0 and e.id<?
        and (
            (e.status='approved' and e.visibility='community' and u.suspended=0
             and u.id not in (select peer from blocks where owner=? union select owner from blocks where peer=?))
            or (e.owner=? and e.status in ('pending','rejected'))
        )
        order by e.pinned desc, e.id desc limit 21""",
        me or "", me or "", channel_id, before, me or "", me or "", me or "",
    )
    items = []
    for r in rows[:20]:
        try:
            extra = json.loads(r["extra"] or "{}")
        except Exception:
            extra = {}
        items.append({
            "id": r["id"],
            "mine": r["owner"] == me,
            "alias": r["alias"],
            "kind": r["kind"],
            "topic": r["topic"],
            "title": r["title"],
            "body": r["body"],
            "extra": extra,
            "goal": r["goal"],
            "pinned": bool(r["pinned"]),
            "status": r["status"],
            "created": r["created"],
            "edited_at": r["edited_at"],
            "reply_to": r["reply_to"],
            "hearts": r["hearts"],
            "liked": bool(r["liked"]),
            "saved": bool(r["saved"]),
            "reply_count": r["reply_count"],
        })
    return {"channel": dict(ch), "items": items, "more": len(rows) > 20}


def handle_action(app, a, d, safe, urgent, pick):
    me = app.uid
    if a == "community-list":
        return list_communities(app, d)
    if a == "community-detail":
        cid = d.get("community_id")
        require(type(cid) is int and cid > 0)
        return community_detail(app, cid)
    if a == "channel-posts":
        chid = d.get("channel_id")
        before = d.get("before", 2**63 - 1)
        require(type(chid) is int and chid > 0 and type(before) is int and before > 0)
        return channel_posts(app, chid, before)
    if a == "community-join":
        cid = d.get("community_id")
        require(type(cid) is int and cid > 0)
        comm = app.one("select id,name from communities where id=? and archived=0", cid)
        require(comm)
        if d.get("join") is True:
            app.run("insert or ignore into community_members(owner,community_id) values(?,?)", me, cid)
        else:
            app.run("delete from community_members where owner=? and community_id=?", me, cid)
        return {"ok": True}
    if a == "community-pref":
        cid = d.get("community_id")
        require(type(cid) is int and cid > 0)
        require(app.one("select 1 from community_members where owner=? and community_id=?", me, cid))
        if "muted" in d:
            app.run("update community_members set muted=? where owner=? and community_id=?", int(d["muted"] is True), me, cid)
        if "favourited" in d:
            app.run("update community_members set favourited=? where owner=? and community_id=?", int(d["favourited"] is True), me, cid)
        return {"ok": True}
    if a == "channel-read":
        chid = d.get("channel_id")
        last_id = d.get("last_read_id", 0)
        require(type(chid) is int and chid > 0 and type(last_id) is int and last_id >= 0)
        app.run(
            "insert into channel_reads(owner,channel_id,last_read_id) values(?,?,?) on conflict(owner,channel_id) do update set last_read_id=max(last_read_id,excluded.last_read_id)",
            me, chid, last_id,
        )
        return {"ok": True}
    if a == "channel-post":
        chid = d.get("channel_id")
        require(type(chid) is int and chid > 0)
        ch = app.one(
            "select cc.*,c.name as cname from community_channels cc join communities c on c.id=cc.community_id where cc.id=? and cc.archived=0 and c.archived=0",
            chid,
        )
        require(ch and not ch["read_only"])
        require(app.one("select 1 from community_members where owner=? and community_id=?", me, ch["community_id"]))
        require(d.get("consent") is True)
        title = safe(d.get("title") or ch["name"], 100)
        body = safe(d.get("body"), 2000)
        parent = d.get("parent")
        if parent is not None:
            require(
                type(parent) is int and parent > 0 and app.one(
                    "select id from entries where id=? and channel_id=? and parent is null and status='approved' and visibility='community'",
                    parent, chid,
                )
            )
        flag = urgent(title + " " + body)
        cid_key = str(d.get("client_id") or "")[:64] or None
        if cid_key:
            existing = app.one("select id from entries where owner=? and client_id=?", me, cid_key)
            if existing:
                return {"id": existing[0], "duplicate": True, "urgent": flag}
        # Map topic cleanly to legacy list for backward compatibility.
        topic = d.get("topic") or "College life"
        if topic not in ("Self-doubt", "Relationships", "Loneliness", "College life", "Career", "Other"):
            topic = "Other"
        goal = d.get("goal") or "Just listen"
        if goal not in ("Just listen", "Shared experience", "Practical steps"):
            goal = "Just listen"
        cur = app.run(
            """insert into entries(kind,topic,title,body,visibility,status,goal,campus,extra,ai,parent,urgent,owner,community_id,channel_id,client_id)
            values(?,?,?,?,'community','pending',?,'','{}',0,?,?,?,?,?,?)""",
            "reply" if parent else "problem", topic, title, body, goal, parent, int(flag), me, ch["community_id"], chid, cid_key,
        )
        app.event("submission")
        return {"id": cur.lastrowid, "urgent": flag}
    if a == "community-request":
        name = safe(d.get("name"), 80)
        descr = safe(d.get("description"), 400)
        reason = safe(d["reason"], 400) if d.get("reason") else ""
        app.run(
            "insert into community_requests(owner,name,description,reason) values(?,?,?,?)",
            me, name, descr, reason,
        )
        return {"ok": True}
    if a == "pin-entry":
        require(app.staff)
        eid = d.get("entry_id")
        require(type(eid) is int and eid > 0)
        pinned = int(d.get("pinned") is True)
        app.run("update entries set pinned=? where id=? and status='approved'", pinned, eid)
        app.run("insert into audit(actor,action,target) values(?,?,?)", app.u["alias"], "pin" if pinned else "unpin", str(eid))
        return {"ok": True}
    raise ValueError("Unknown community action.")
