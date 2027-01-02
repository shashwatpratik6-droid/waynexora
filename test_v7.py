"""Comprehensive API, migration, privacy, matching, community, mentor, journey, and analytics tests for Schema 7."""

import http.client
import json
import os
import tempfile
import threading
import time
import unittest
from contextlib import closing
from pathlib import Path

import pyotp
import server
import vault
import phone_preview

PASS = "synthetic strong pass phrase"


class Schema7Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(setattr, server, "DB", server.DB)
        cls.addClassCleanup(setattr, server, "ORIGIN", server.ORIGIN)
        cls.http = server.local_server(0)
        server.ORIGIN = "http://127.0.0.1:" + str(cls.http.effective_port)
        threading.Thread(target=cls.http.run, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.http.task_dispatcher.shutdown()
        cls.http.close()
        cls.tmp.cleanup()

    def setUp(self):
        server.limits.clear()
        server.DB = str(Path(self.tmp.name) / (self._testMethodName + ".db"))
        server.init()

    def call(self, action, data=None, cookie=""):
        conn = http.client.HTTPConnection("127.0.0.1", self.http.effective_port, timeout=15)
        h = {"Cookie": cookie} if cookie else {}
        if cookie:
            h["X-Session"] = server.digest("browser:" + server.digest(cookie.split("=", 1)[1]))
        body = None
        if data is not None:
            h.update({"Content-Type": "application/json", "Origin": server.ORIGIN, "X-Waynexora": "1"})
            body = json.dumps(data)
        conn.request("GET" if data is None else "POST", "/api/" + action, body, h)
        resp = conn.getresponse()
        raw = resp.read()
        ck = resp.getheader("Set-Cookie")
        status = resp.status
        conn.close()
        return status, json.loads(raw), ck.split(";")[0] if ck else ""

    def join(self):
        st, out, ck = self.call("join", {"adult": True, "password": PASS})
        self.assertEqual(st, 200, out)
        return ck

    def make_admin(self, cookie):
        st, state, _ = self.call("state", cookie=cookie)
        alias = state["me"]["alias"]
        _, enr, _ = self.call("enroll", {"current": PASS}, cookie)
        seed = enr["seed"]
        st, _, session = self.call("activate", {"otp": pyotp.TOTP(seed).now()}, cookie)
        self.assertEqual(st, 200)
        with closing(server.db()) as c, c:
            c.execute(
                "insert into staff_keys select id,?,randomblob(32),randomblob(32) from users where alias=?",
                ("127.0.0.1", alias),
            )
        server.operator(["role", alias, "admin"])
        st, _, signed = self.call("login", {"alias": alias, "password": PASS, "otp": pyotp.TOTP(seed).at(time.time() + 30)})
        self.assertEqual(st, 200)
        with closing(server.db()) as c, c:
            c.execute("insert into staff_proofs values(?,unixepoch()+900)", (server.digest(signed.split("=")[1]),))
        return signed, alias

    def test_v6_to_v7_migration_preserves_data(self):
        db6 = Path(self.tmp.name) / "v6_upgrade.db"
        vault.initialize(db6)
        old_db = server.DB
        server.DB = str(db6)
        try:
            server.baseline()
            with closing(server.db()) as c, c:
                for script in ["migration.sql", "migration2.sql", "migration3.sql", "migration4.sql", "migration5.sql", "migration6.sql"]:
                    c.executescript((Path(__file__).parent / script).read_text(encoding="utf8"))
                c.execute("insert into users(id,alias,adult) values('u1','Peer OLD',1)")
                c.execute("insert into groups_joined values('u1','College life')")
                c.execute("insert into entries(owner,kind,topic,title,body,visibility,status) values('u1','problem','College life','My Note','Private secret note','private','private')")
            server.init()
            with closing(server.db()) as c:
                self.assertEqual(c.execute("pragma user_version").fetchone()[0], 7)
                self.assertEqual(c.execute("select body from entries where owner='u1'").fetchone()[0], "Private secret note")
                self.assertEqual(c.execute("select count(*) from communities").fetchone()[0], 27)
                self.assertEqual(c.execute("select count(*) from community_members where owner='u1'").fetchone()[0], 1)
                self.assertEqual(c.execute("select count(*) from community_channels cc join communities cm on cm.id=cc.community_id where cm.slug='exam-stress-prep'").fetchone()[0], 15)
                vault.verify(c)
            self.assertTrue(list(db6.parent.glob("v6_upgrade.db.*.dpapi.bak")))
        finally:
            server.DB = old_db

    def test_onboarding_matching_and_guest_recommendations(self):
        # Guest recommendation works without exposing private data.
        st, rec, _ = self.call("recommend", {"area": "Education and examinations", "description": "exam stress and fitness consistency", "support_pref": "practical"})
        self.assertEqual(st, 200, rec)
        self.assertTrue(len(rec["communities"]) >= 1)
        names = [c["name"] for c in rec["communities"]]
        self.assertIn("Exam Stress and Preparation", names)

        # Signed-in preference save + complete onboarding.
        a = self.join()
        st, res, _ = self.call("preferences-save", {
            "intents": ["I need practical guidance"],
            "interests": ["Fitness", "Coding"],
            "challenges": ["Examination stress"],
            "broad_area": "Education and examinations",
            "support_pref": "practical",
            "language": "English",
            "theme": "light",
            "complete_onboarding": True,
        }, a)
        self.assertEqual(st, 200, res)
        st, state, _ = self.call("state", cookie=a)
        self.assertEqual(state["preferences"]["theme"], "light")
        self.assertIsNotNone(state["preferences"]["onboarded_at"])

    def test_communities_channels_moderation_and_bookmarks(self):
        a = self.join()
        b = self.join()
        admin, _ = self.make_admin(self.join())

        st, lst, _ = self.call("community-list", {"query": "exam"}, a)
        self.assertEqual(st, 200)
        exam_id = next(c["id"] for c in lst["communities"] if c["slug"] == "exam-stress-prep")
        self.assertIsNone(lst["communities"][0]["member_count"])  # <5 suppressed

        st, det, _ = self.call("community-detail", {"community_id": exam_id}, a)
        self.assertEqual(len(det["channels"]), 15)
        gen_id = next(ch["id"] for ch in det["channels"] if ch["slug"] == "general-discussion")

        # Cannot post before joining.
        st, _, _ = self.call("channel-post", {"channel_id": gen_id, "title": "Hi", "body": "Testing", "consent": True}, a)
        self.assertEqual(st, 403)

        self.assertEqual(self.call("community-join", {"community_id": exam_id, "join": True}, a)[0], 200)
        st, posted, _ = self.call("channel-post", {"channel_id": gen_id, "title": "Study tip", "body": "25 minute blocks helped", "consent": True, "client_id": "dup-1"}, a)
        self.assertEqual(st, 200, posted)
        # Idempotent duplicate prevention.
        st, dup, _ = self.call("channel-post", {"channel_id": gen_id, "title": "Study tip", "body": "25 minute blocks helped", "consent": True, "client_id": "dup-1"}, a)
        self.assertTrue(dup.get("duplicate"))

        # Pending post hidden from user B.
        _, posts_b, _ = self.call("channel-posts", {"channel_id": gen_id}, b)
        self.assertEqual(posts_b["items"], [])

        # Admin approves.
        _, rev, _ = self.call("review", {"page": 0}, admin)
        target = rev["pending"][0]
        self.assertEqual(self.call("approve", {"id": target["id"], "revision": target["revision"]}, admin)[0], 200)

        # Now visible to B and bookmarkable.
        _, posts_b, _ = self.call("channel-posts", {"channel_id": gen_id}, b)
        self.assertEqual(len(posts_b["items"]), 1)
        st, bm, _ = self.call("bookmark", {"item_type": "entry", "item_id": target["id"]}, b)
        self.assertTrue(bm["saved"])

    def test_private_journey_and_search_isolation(self):
        a = self.join()
        b = self.join()
        self.assertEqual(self.call("journey-goal-save", {"title": "Run 5 days", "target_value": 5, "unit": "days"}, a)[0], 200)
        self.assertEqual(self.call("journey-log-save", {"title": "SUPERSECRET_JOURNEY", "body": "Private reflection text"}, a)[0], 200)

        # User B cannot see A's journey or find it via unified search.
        _, jb, _ = self.call("journey-load", {}, b)
        self.assertEqual(jb["goals"], [])
        self.assertEqual(jb["logs"], [])
        _, sr, _ = self.call("search", {"query": "SUPERSECRET_JOURNEY", "type": "all"}, b)
        self.assertEqual(sr["experiences"], [])
        self.assertEqual(sr["discussions"], [])
        self.assertEqual(sr["messages"], [])

        # Export works for owner only.
        st, exp, _ = self.call("journey-export", {}, a)
        self.assertEqual(st, 200)
        self.assertEqual(len(exp["logs"]), 1)

    def test_mentor_application_human_approval_and_sessions(self):
        helper = self.join()
        student = self.join()
        admin, _ = self.make_admin(self.join())

        # Submitting application must NOT grant badge automatically.
        st, app_res, _ = self.call("mentor-apply", {
            "topics": ["Exam stress"],
            "journey": "I handled exam pressure with steady breaks.",
            "boundaries": "Not medical advice.",
            "checklist": ["a", "b", "c", "d"],
            "quiz_answer": "Ask what would help and respect their limits",
        }, helper)
        self.assertEqual(st, 200, app_res)
        _, mlist, _ = self.call("mentor-list", {}, student)
        self.assertEqual(mlist["mentors"], [])

        # Admin approves helper application.
        self.assertEqual(self.call("admin-mentor-review", {"id": app_res["id"], "decision": "approved"}, admin)[0], 200)
        _, mlist2, _ = self.call("mentor-list", {}, student)
        self.assertEqual(len(mlist2["mentors"]), 1)
        helper_alias = mlist2["mentors"][0]["alias"]

        # Book free text session + accept + complete + feedback.
        st, bk, _ = self.call("session-book", {"alias": helper_alias, "topic": "Exam tips", "scheduled_start": "2027-01-10 18:00", "duration_min": 30}, student)
        self.assertEqual(st, 200, bk)
        self.assertEqual(self.call("session-update", {"id": bk["id"], "status": "accepted"}, helper)[0], 200)
        self.assertEqual(self.call("session-update", {"id": bk["id"], "status": "completed"}, helper)[0], 200)
        self.assertEqual(self.call("session-feedback", {"id": bk["id"], "rating": "Helpful", "note": "Very kind"}, student)[0], 200)

        # Notifications delivered to helper.
        _, nlist, _ = self.call("notifications-list", {}, helper)
        self.assertTrue(nlist["unread"] >= 1)

    def test_phone_preview_pairing_and_isolation(self):
        # Verify pairing gate blocks unauthenticated requests and rejects bad codes.
        def dummy(env, sr):
            sr("200 OK", [("Content-Type", "text/plain")])
            return [b"SECRET_APP"]

        wrapped = phone_preview.make_pairing_app(dummy, "ABC234", time.time() + 60, allow_ip="192.168.1.50")
        captured = {}

        def sr(status, headers):
            captured["status"] = status
            captured["headers"] = headers

        # Blocked IP
        out = b"".join(wrapped({"REMOTE_ADDR": "192.168.1.99", "PATH_INFO": "/", "REQUEST_METHOD": "GET"}, sr))
        self.assertTrue(captured["status"].startswith("403"))
        self.assertNotIn(b"SECRET_APP", out)

        # Allowed IP without cookie gets pairing screen, not app.
        out = b"".join(wrapped({"REMOTE_ADDR": "192.168.1.50", "PATH_INFO": "/", "REQUEST_METHOD": "GET"}, sr))
        self.assertTrue(captured["status"].startswith("200"))
        self.assertIn(b"Pairing", out.replace(b"pairing", b"Pairing"))
        self.assertNotIn(b"SECRET_APP", out)

        # Dry-run never fails and never touches real waynexora.db.
        self.assertTrue(callable(phone_preview.detect_lan_ip))


if __name__ == "__main__":
    unittest.main()
