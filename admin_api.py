"""Passkey-protected administrator and moderator operations."""

import json
from pathlib import Path
from identity import require, Denied
from communities import slugify


def analytics(c):
    """Privacy-preserving aggregate analytics with <5 small-cell suppression."""
    def cell(n):
        return n if n >= 5 else "Suppressed"

    out = {
        "visits": cell(c.execute("select count(*) from visits").fetchone()[0]),
        "accounts": cell(c.execute("select count(*) from users").fetchone()[0]),
        "onboarding_completed": cell(c.execute("select count(*) from user_preferences where onboarded_at is not null").fetchone()[0]),
        "community_joins": cell(c.execute("select count(distinct owner) from community_members").fetchone()[0]),
        "submissions": cell(c.execute("select count(distinct owner) from events where event='submission'").fetchone()[0]),
        "chat_requests": cell(c.execute("select count(distinct owner) from events where event='request'").fetchone()[0]),
        "accepted_chats": cell(c.execute("select count(distinct owner) from events where event='accepted'").fetchone()[0]),
        "helpful_students": cell(c.execute("select count(distinct owner) from events where event='helpful'").fetchone()[0]),
        "returned_7d": cell(c.execute(
            """select count(distinct a.owner) from events a join events b on a.owner=b.owner
            where a.event='onboarding' and b.event='active' and julianday(b.day)-julianday(a.day)>=7"""
        ).fetchone()[0]),
    }

    # Vote percentages (Yes / No / Not sure) — only compute when total >= 5.
    vote_rows = c.execute("select vote, count(*) from votes where vote in ('Yes','No','Not sure') group by vote").fetchall()
    counts = {r[0]: r[1] for r in vote_rows}
    total_votes = sum(counts.values())
    if total_votes >= 5:
        out["vote_breakdown"] = {
            "total": total_votes,
            "Yes": round(100 * counts.get("Yes", 0) / total_votes, 1),
            "No": round(100 * counts.get("No", 0) / total_votes, 1),
            "Not sure": round(100 * counts.get("Not sure", 0) / total_votes, 1),
        }
    else:
        out["vote_breakdown"] = {"total": "Suppressed", "Yes": None, "No": None, "Not sure": None}

    # Trend buckets by day for last 14 days (suppressed below 5).
    trends = []
    for day, cnt in c.execute(
        "select day, count(distinct owner) from events where day >= date('now','-14 days') group by day order by day"
    ):
        trends.append({"day": day, "active": cnt if cnt >= 5 else None})
    out["daily_active"] = trends
    return out


def handle_action(app, a, d, db_path, safe, pick):
    require(app.staff)
    c = app.c

    if a == "admin-overview":
        require(app.admin)
        dbp = Path(db_path)
        local_snaps = list(dbp.parent.glob(dbp.name + ".*.dpapi.bak"))
        port_snaps = list(dbp.parent.glob(dbp.name + ".*.wnx"))
        return {
            "schema": c.execute("pragma user_version").fetchone()[0],
            "local_backups": len(local_snaps),
            "portable_backups": len(port_snaps),
            "analytics": analytics(c),
            "security": app.all("select day,category,total from security_counts order by day desc limit 30"),
            "users": app.all(
                """select id,alias,role,suspended,helper,
                exists(select 1 from eligible_helpers eh where eh.owner=users.id) as helper_approved
                from users order by alias limit 100"""
            ),
            "communities": app.all("select id,slug,name,description,sensitive,archived from communities order by name"),
            "community_requests": app.all(
                "select cr.id,cr.name,cr.description,cr.reason,cr.status,cr.created_at,u.alias from community_requests cr left join users u on u.id=cr.owner order by cr.status='open' desc, cr.id desc limit 50"
            ),
            "mentor_applications": app.all(
                """select ma.*,u.alias from mentor_applications ma join users u on u.id=ma.owner
                order by ma.status='pending' desc, ma.id desc limit 50"""
            ),
            "announcements": app.all("select id,community_id,title,body,active,created_at from announcements order by id desc limit 20"),
            "resources": app.all("select id,area,title,description,url,region,verified_note,active from resources order by id desc limit 40"),
            "guidelines": app.one("select id,body,updated_by,updated_at from guidelines_versions order by id desc limit 1"),
            "audit": app.all("select * from audit order by rowid desc limit 60"),
        }

    if a == "admin-mentor-review":
        require(app.admin)
        aid = d.get("id")
        decision = pick(d.get("decision"), ["approved", "rejected"])
        note = safe(d["note"], 300) if d.get("note") else ""
        require(type(aid) is int and aid > 0)
        row = app.one("select * from mentor_applications where id=? and status='pending'", aid)
        require(row and row["owner"] != app.uid)  # No self-approval.
        app.run(
            "update mentor_applications set status=?,review_note=?,reviewed_by=?,updated_at=CURRENT_TIMESTAMP where id=?",
            decision, note, app.u["alias"], aid,
        )
        if decision == "approved":
            app.run(
                "insert into helper_clearance values(?,unixepoch()+7776000) on conflict(owner) do update set expires=excluded.expires",
                row["owner"],
            )
            app.run(
                """insert into mentor_profiles(owner,intro,experience_tags_json,boundaries,languages_json,available)
                values(?,?,?,?,?,0)
                on conflict(owner) do nothing""",
                row["owner"], row["journey"][:350], row["topics_json"], row["boundaries"], row["languages_json"],
            )
        app.run(
            "insert into notifications(owner,kind,title,preview,link_type,link_id) values(?,?,?,?,?,?)",
            row["owner"], "helper", f"Helper application {decision}", note, "mentors", aid,
        )
        app.run("insert into audit(actor,action,target) values(?,?,?)", app.u["alias"], f"mentor_{decision}", str(aid))
        return {"ok": True}

    if a == "admin-community-save":
        require(app.admin)
        cid = d.get("id")
        name = safe(d.get("name"), 80)
        descr = safe(d.get("description"), 300)
        guidelines = safe(d["guidelines"], 600) if d.get("guidelines") else "Be kind. Leave out personal info. No medical advice."
        sensitive = int(d.get("sensitive") is True)
        archived = int(d.get("archived") is True)
        tags = [safe(str(x), 40) for x in (d.get("tags") or [])[:6] if str(x).strip()]
        if cid:
            require(type(cid) is int and cid > 0)
            app.run(
                "update communities set name=?,description=?,guidelines=?,sensitive=?,archived=?,tags_json=? where id=?",
                name, descr, guidelines, sensitive, archived, json.dumps(tags), cid,
            )
        else:
            slug = slugify(name)
            cid = app.run(
                "insert into communities(slug,name,description,guidelines,sensitive,archived,tags_json,created_by) values(?,?,?,?,?,?,?,?)",
                slug, name, descr, guidelines, sensitive, archived, json.dumps(tags), app.u["alias"],
            ).lastrowid
            # Create default channels.
            for cat, cslug, cdesc, ctype, ordn, ro in [
                ("START HERE", "welcome", "Welcome to this group.", "announcement", 1, 1),
                ("START HERE", "community-guidelines", "Rules for this group.", "announcement", 2, 1),
                ("DISCUSSIONS", "general-discussion", "General conversation.", "text", 10, 0),
                ("SUPPORT", "share-your-problem", "Share what is on your mind.", "support", 20, 0),
                ("EXPERIENCES", "shared-experiences", "Approved student stories.", "experience", 30, 0),
            ]:
                app.run(
                    "insert into community_channels(community_id,category,slug,name,description,channel_type,sort_order,read_only) values(?,?,?,?,?,?,?,?)",
                    cid, cat, cslug, cslug, cdesc, ctype, ordn, ro,
                )
        app.run("insert into audit(actor,action,target) values(?,?,?)", app.u["alias"], "community_save", name)
        return {"id": cid}

    if a == "admin-channel-create":
        require(app.admin)
        cid = d.get("community_id")
        require(type(cid) is int and cid > 0)
        name = slugify(safe(d.get("name"), 40))
        cat = safe(d.get("category") or "DISCUSSIONS", 30).upper()
        descr = safe(d["description"], 200) if d.get("description") else ""
        ro = int(d.get("read_only") is True)
        chid = app.run(
            "insert into community_channels(community_id,category,slug,name,description,read_only) values(?,?,?,?,?,?)",
            cid, cat, name, name, descr, ro,
        ).lastrowid
        app.run("insert into audit(actor,action,target) values(?,?,?)", app.u["alias"], "channel_create", f"{cid}:{name}")
        return {"id": chid}

    if a == "admin-community-request-review":
        require(app.admin)
        rid = d.get("id")
        status = pick(d.get("status"), ["approved", "rejected"])
        note = safe(d["note"], 300) if d.get("note") else ""
        require(type(rid) is int and rid > 0)
        req_row = app.one("select * from community_requests where id=? and status='open'", rid)
        require(req_row)
        app.run("update community_requests set status=?,reviewed_by=?,review_note=? where id=?", status, app.u["alias"], note, rid)
        if status == "approved":
            slug = slugify(req_row["name"])
            if not app.one("select 1 from communities where slug=?", slug):
                cid = app.run(
                    "insert into communities(slug,name,description,created_by) values(?,?,?,?)",
                    slug, req_row["name"], req_row["description"], app.u["alias"],
                ).lastrowid
                app.run(
                    "insert into community_channels(community_id,category,slug,name,description,channel_type,sort_order,read_only) values(?,'START HERE','welcome','welcome','Welcome to this group.','announcement',1,1),(?,'DISCUSSIONS','general-discussion','general-discussion','General conversation.','text',10,0)",
                    cid, cid,
                )
        app.run("insert into audit(actor,action,target) values(?,?,?)", app.u["alias"], f"community_req_{status}", str(rid))
        return {"ok": True}

    if a == "admin-announcement-save":
        require(app.admin)
        title = safe(d.get("title"), 100)
        body = safe(d.get("body"), 600)
        cid = d.get("community_id") or None
        aid = app.run("insert into announcements(community_id,title,body,author) values(?,?,?,?)", cid, title, body, app.u["alias"]).lastrowid
        app.run("insert into audit(actor,action,target) values(?,?,?)", app.u["alias"], "announcement", title)
        return {"id": aid}

    if a == "admin-resource-save":
        require(app.admin)
        area = safe(d.get("area"), 80)
        title = safe(d.get("title"), 100)
        descr = safe(d.get("description"), 500)
        url = str(d.get("url") or "").strip()[:200]
        if url and not (url.startswith("tel:") or url.startswith("https://")):
            raise ValueError("Resource links must use tel: or https://.")
        region = safe(d.get("region") or "India", 50)
        rid = app.run(
            "insert into resources(area,title,description,url,region) values(?,?,?,?,?)",
            area, title, descr, url, region,
        ).lastrowid
        app.run("insert into audit(actor,action,target) values(?,?,?)", app.u["alias"], "resource_save", title)
        return {"id": rid}

    if a == "admin-guidelines-save":
        require(app.admin)
        body = safe(d.get("body"), 2000)
        gid = app.run("insert into guidelines_versions(body,updated_by) values(?,?)", body, app.u["alias"]).lastrowid
        app.run("insert into audit(actor,action,target) values(?,?,?)", app.u["alias"], "guidelines_save", str(gid))
        return {"id": gid}

    if a == "mod-note":
        case_id = d.get("case_id")
        note = safe(d.get("note"), 400)
        require(type(case_id) is int and case_id > 0)
        require(app.one("select id from cases where id=?", case_id))
        app.run("insert into moderator_notes(case_id,actor,note) values(?,?,?)", case_id, app.u["alias"], note)
        app.run("insert into audit(actor,action,target) values(?,?,?)", app.u["alias"], "mod_note", str(case_id))
        return {"ok": True}

    raise Denied()
