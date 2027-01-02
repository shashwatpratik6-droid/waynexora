"""Explainable local matching and recommendations. Zero external API calls."""

import json
import re

DEFAULT_WEIGHTS = {
    "problem": 0.35,
    "experience": 0.25,
    "support_pref": 0.15,
    "interests": 0.10,
    "availability": 0.10,
    "language": 0.05,
}

BROAD_AREAS = [
    "Family and caregiving",
    "Health experiences",
    "Education and examinations",
    "Career and work",
    "Fitness and habits",
    "Personal growth and life changes",
    "Money and financial challenges",
    "Relationships",
    "Emotional wellbeing",
    "College life",
    "Social difficulties",
    "Something else",
]

AREA_KEYWORDS = {
    "Family and caregiving": {"family", "caregiving", "parents", "pressure", "home", "sibling", "care"},
    "Health experiences": {"health", "wellbeing", "sleep", "body", "illness", "energy", "tired"},
    "Education and examinations": {"exam", "exams", "study", "academic", "college", "revision", "backlog", "grade", "grades"},
    "Career and work": {"career", "job", "internship", "placement", "resume", "interview", "startup", "business", "work"},
    "Fitness and habits": {"fitness", "gym", "workout", "habit", "habits", "routine", "consistency", "procrastination", "time"},
    "Personal growth and life changes": {"growth", "moving", "city", "identity", "failure", "change", "motivation", "overthinking"},
    "Money and financial challenges": {"money", "finance", "financial", "budget", "loan", "tuition", "investing", "expenses"},
    "Relationships": {"relationship", "relationships", "breakup", "partner", "dating", "trust", "communication"},
    "Emotional wellbeing": {"self-doubt", "doubt", "confidence", "overthinking", "fear", "stress", "anxious", "anxiety", "burnout"},
    "College life": {"college", "campus", "hostel", "roommate", "fresher", "first-year", "clubs", "university"},
    "Social difficulties": {"lonely", "loneliness", "friends", "friend", "social", "bullying", "shy", "belonging", "talk"},
    "Something else": set(),
}

STOPWORDS = {
    "about", "after", "again", "being", "could", "every", "first", "going",
    "have", "into", "just", "like", "make", "more", "much", "need", "other",
    "over", "really", "same", "some", "someone", "that", "their", "them",
    "then", "there", "these", "they", "thing", "things", "think", "this",
    "through", "time", "want", "what", "when", "where", "which", "while",
    "with", "would", "your", "from", "been", "also", "feel", "feeling",
}


def tokens(text):
    if not isinstance(text, str):
        return set()
    return {
        w for w in re.findall(r"[a-z][a-z0-9'-]{2,}", text.lower())
        if w not in STOPWORDS
    }


def parse_list(raw):
    if isinstance(raw, list):
        return [str(x).strip() for x in raw if str(x).strip()]
    if isinstance(raw, str) and raw:
        try:
            data = json.loads(raw)
            if isinstance(data, list):
                return [str(x).strip() for x in data if str(x).strip()]
        except Exception:
            pass
    return []


def support_label(pref):
    return {
        "listen": "Just listen",
        "talk": "Just listen",
        "Just listen": "Just listen",
        "practical": "Practical steps",
        "Practical steps": "Practical steps",
        "both": "A bit of both",
        "Shared experience": "Shared experience",
    }.get(pref, "A bit of both")


def build_profile(app, payload=None):
    """Build matching context from explicit form payload and/or saved preferences."""
    payload = payload or {}
    saved = None
    if app.uid:
        saved = app.one("select * from user_preferences where owner=?", app.uid)
    area = str(payload.get("area") or (saved["broad_area"] if saved else "") or "").strip()
    description = str(payload.get("description") or "")[:650]
    interests = parse_list(payload.get("interests")) or (
        parse_list(saved["interests_json"]) if saved else []
    )
    challenges = parse_list(payload.get("challenges")) or (
        parse_list(saved["challenges_json"]) if saved else []
    )
    avoid = set(
        x.lower() for x in (
            parse_list(payload.get("avoid_topics")) or (
                parse_list(saved["avoid_topics_json"]) if saved else []
            )
        )
    )
    pref = payload.get("support_pref") or (saved["support_pref"] if saved else "both")
    language = str(payload.get("language") or (saved["language"] if saved else "English")).strip()
    availability = str(payload.get("availability") or (saved["availability"] if saved else "Flexible")).strip()

    kw = tokens(description)
    kw |= AREA_KEYWORDS.get(area, set())
    for item in challenges + interests:
        kw |= tokens(item)

    return {
        "area": area,
        "keywords": kw,
        "interests": [x.lower() for x in interests],
        "challenges": [x.lower() for x in challenges],
        "avoid": avoid,
        "support_pref": support_label(pref),
        "language": language.lower(),
        "availability": availability.lower(),
    }


def _score_text(profile, text_blob, tags, support_types, langs, weights, has_avail=False):
    blob_tokens = tokens(text_blob) | set().union(*(tokens(t) for t in tags)) if tags else tokens(text_blob)
    tag_low = [t.lower() for t in tags]

    problem_hits = sorted(profile["keywords"] & blob_tokens)
    problem_score = min(1.0, len(problem_hits) / 3.0) if profile["keywords"] else 0.25

    exp_hits = [c for c in profile["challenges"] if any(c in t or t in c for t in tag_low) or c in text_blob.lower()]
    exp_score = min(1.0, len(exp_hits) / 2.0) if profile["challenges"] else (0.5 if problem_hits else 0.15)

    int_hits = [i for i in profile["interests"] if any(i in t or t in i for t in tag_low) or i in text_blob.lower()]
    int_score = min(1.0, len(int_hits) / 2.0) if profile["interests"] else 0.2

    st_low = [s.lower() for s in support_types]
    if profile["support_pref"] == "A bit of both":
        sup_score = 1.0 if st_low else 0.5
    else:
        sup_score = 1.0 if profile["support_pref"].lower() in st_low else 0.35

    lang_low = [l.lower() for l in langs]
    lang_score = 1.0 if (not profile["language"] or profile["language"] in lang_low or "english" in lang_low) else 0.2
    avail_score = 1.0 if has_avail else 0.4

    total = (
        weights["problem"] * problem_score
        + weights["experience"] * exp_score
        + weights["support_pref"] * sup_score
        + weights["interests"] * int_score
        + weights["availability"] * avail_score
        + weights["language"] * lang_score
    )

    reasons = []
    if exp_hits:
        reasons.append(f"Matches your experience area: {exp_hits[0]}.")
    elif problem_hits:
        sample = ", ".join(problem_hits[:3])
        reasons.append(f"Related to what you mentioned ({sample}).")
    if int_hits:
        reasons.append(f"Shares your interest in {int_hits[0]}.")
    if profile["support_pref"] != "A bit of both" and profile["support_pref"].lower() in st_low:
        reasons.append(f"Offers “{profile['support_pref']}” support.")
    if profile["language"] and profile["language"] in lang_low and profile["language"] != "english":
        reasons.append(f"Available in {profile['language'].title()}.")
    if not reasons and profile["area"]:
        reasons.append(f"Related to {profile['area']}.")
    return total, reasons


def recommend(app, payload=None, weights=None):
    """Return explainable, privacy-safe recommendations across 6 categories."""
    weights = weights or DEFAULT_WEIGHTS
    profile = build_profile(app, payload)
    me = app.uid

    # Blocked or muted users must never appear in recommendations.
    excluded = set()
    if me:
        for r in app.run(
            "select peer from blocks where owner=? union select owner from blocks where peer=? union select muted_user from user_mutes where owner=?",
            me, me, me,
        ):
            excluded.add(r[0])
        excluded.add(me)

    # 1. Communities
    communities = []
    for c in app.all("select * from communities where archived=0"):
        tags = parse_list(c["tags_json"])
        if any(a in (c["name"] + " " + " ".join(tags)).lower() for a in profile["avoid"]):
            continue
        langs = parse_list(c["languages_json"])
        stypes = parse_list(c["support_types_json"])
        score, reasons = _score_text(
            profile, c["name"] + " " + c["description"], tags, stypes, langs, weights
        )
        member_count = app.one(
            "select count(*) from community_members where community_id=?", c["id"]
        )[0]
        joined = bool(
            me and app.one(
                "select 1 from community_members where owner=? and community_id=?",
                me, c["id"],
            )
        )
        safe_count = (
            "Hidden" if (c["sensitive"] or member_count < 5) else member_count
        )
        communities.append({
            "id": c["id"],
            "slug": c["slug"],
            "name": c["name"],
            "description": c["description"],
            "icon_key": c["icon_key"],
            "tags": tags,
            "languages": langs,
            "support_types": stypes,
            "sensitive": bool(c["sensitive"]),
            "member_count": safe_count,
            "joined": joined,
            "score": round(score, 4),
            "reasons": reasons[:3],
        })
    communities.sort(key=lambda x: (-x["score"], x["name"]))

    # 2. Approved Experiences & 3. Discussions (only approved, public, non-draft, non-withdrawn)
    experiences = []
    discussions = []
    rows = app.all(
        """select e.id,e.owner,e.kind,e.topic,e.title,e.body,e.extra,e.goal,e.community_id,e.channel_id,u.alias,
        (select count(*) from reactions where target=e.id) as hearts
        from entries e join users u on u.id=e.owner
        where e.status='approved' and e.visibility='community' and e.draft=0 and e.withdrawn=0
        and e.parent is null and u.suspended=0
        order by e.id desc limit 120"""
    )
    for r in rows:
        if r["owner"] in excluded:
            continue
        if any(a in (r["topic"] + " " + r["title"]).lower() for a in profile["avoid"]):
            continue
        try:
            extra = json.loads(r["extra"] or "{}")
        except Exception:
            extra = {}
        tags = [r["topic"]] + ([r["goal"]] if r["goal"] else [])
        blob = " ".join([r["topic"], r["title"], r["body"], str(extra.get("helped", "")), str(extra.get("lesson", ""))])
        score, reasons = _score_text(profile, blob, tags, [r["goal"]] if r["goal"] else [], ["English"], weights)
        item = {
            "id": r["id"],
            "kind": r["kind"],
            "topic": r["topic"],
            "title": r["title"],
            "body": r["body"][:260],
            "alias": r["alias"],
            "goal": r["goal"],
            "hearts": r["hearts"],
            "community_id": r["community_id"],
            "channel_id": r["channel_id"],
            "reasons": reasons[:2],
            "score": round(score, 4),
        }
        if r["kind"] == "story":
            experiences.append(item)
        else:
            discussions.append(item)
    experiences.sort(key=lambda x: (-x["score"], -x["id"]))
    discussions.sort(key=lambda x: (-x["score"], -x["id"]))

    # 4. Approved Mentors (requires active eligible_helpers clearance + non-suspended)
    mentors = []
    m_rows = app.all(
        """select u.id,u.alias,u.topic,u.goal,u.helper,u.until_at,
        mp.intro,mp.experience_tags_json,mp.support_areas_json,mp.languages_json,mp.boundaries,mp.timezone,mp.available,
        up.avatar_color,up.avatar_initials,
        pref.discoverable,pref.allow_requests
        from users u
        join eligible_helpers eh on eh.owner=u.id
        left join mentor_profiles mp on mp.owner=u.id
        left join user_profiles up on up.owner=u.id
        left join user_preferences pref on pref.owner=u.id
        where u.suspended=0"""
    )
    for m in m_rows:
        if m["id"] in excluded:
            continue
        # Respect explicit opt-out from discovery if set.
        if m["discoverable"] is not None and not m["discoverable"] and not m["available"] and not (m["helper"] and m["until_at"]):
            continue
        tags = parse_list(m["experience_tags_json"]) or ([m["topic"]] if m["topic"] else [])
        areas = parse_list(m["support_areas_json"]) or ([m["goal"]] if m["goal"] else [])
        langs = parse_list(m["languages_json"]) or ["English"]
        avail_now = bool(m["available"] or (m["helper"] and m["until_at"]))
        blob = " ".join([m["intro"] or "", " ".join(tags), " ".join(areas)])
        score, reasons = _score_text(profile, blob, tags, areas, langs, weights, has_avail=avail_now)
        if not reasons:
            reasons = ["Approved helper ready to listen and share personal experience."]
        mentors.append({
            "alias": m["alias"],
            "intro": m["intro"] or f"Approved helper with experience in {m['topic'] or 'student life'}.",
            "tags": tags,
            "support_areas": areas,
            "languages": langs,
            "boundaries": m["boundaries"] or "Shares personal experience only — not medical, legal, or crisis advice.",
            "timezone": m["timezone"] or "Asia/Kolkata",
            "available": avail_now,
            "allow_requests": True if m["allow_requests"] is None else bool(m["allow_requests"]),
            "avatar_color": m["avatar_color"] or "violet",
            "avatar_initials": m["avatar_initials"] or "".join(w[0] for w in m["alias"].split()[:2]).upper(),
            "score": round(score, 4),
            "reasons": reasons[:3],
        })
    mentors.sort(key=lambda x: (-int(x["available"]), -x["score"], x["alias"]))

    # 5. Active 1-hour live peers (subset of eligible helpers currently listed)
    peers = [m for m in mentors if m["available"] and m["allow_requests"]][:8]

    # 6. Practical resources
    resources = []
    for res in app.all("select id,area,title,description,url,region,verified_note from resources where active=1"):
        score, reasons = _score_text(profile, res["area"] + " " + res["title"] + " " + res["description"], [res["area"]], [], ["English"], weights)
        resources.append({
            "id": res["id"],
            "area": res["area"],
            "title": res["title"],
            "description": res["description"],
            "url": res["url"],
            "region": res["region"],
            "verified_note": res["verified_note"],
            "score": round(score, 4),
            "reasons": reasons[:2],
        })
    resources.sort(key=lambda x: (-x["score"], x["id"]))

    return {
        "area": profile["area"],
        "support_pref": profile["support_pref"],
        "communities": communities[:6],
        "experiences": experiences[:6],
        "discussions": discussions[:6],
        "mentors": mentors[:6],
        "peers": peers[:6],
        "resources": resources[:5],
        "notice": "Matches use local topic, interest, language, and availability rules. No fake profiles or AI diagnoses are used.",
    }
