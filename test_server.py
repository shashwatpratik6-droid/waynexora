import unittest, tempfile, os, threading, json, http.client
import server, pyotp, time
from contextlib import closing

PASS = "autumn over synthetic trees"


class PilotTest(unittest.TestCase):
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

    def call(self, action, data=None, cookie=""):
        c = http.client.HTTPConnection("127.0.0.1", self.http.effective_port)
        h = {"Cookie": cookie}
        if cookie:
            h["X-Session"] = server.digest(
                "browser:" + server.digest(cookie.split("=", 1)[1])
            )
        b = None
        if data is not None:
            h.update(
                {
                    "Content-Type": "application/json",
                    "Origin": server.ORIGIN,
                    "X-Waynexora": "1",
                }
            )
            b = json.dumps(data)
        c.request("GET" if data is None else "POST", "/api/" + action, b, h)
        r = c.getresponse()
        out = json.loads(r.read())
        ck = r.getheader("Set-Cookie")
        status = r.status
        c.close()
        return status, out, ck.split(";")[0] if ck else ""

    def setUp(self):
        server.limits.clear()
        self.codes = {}
        server.DB = os.path.join(self.tmp.name, self._testMethodName + ".db")
        server.init()
        self.a, self.b, self.c, self.mod = [self.join() for _ in range(4)]
        self.e = dict(
            kind="story",
            topic="College life",
            goal="Just listen",
            title="Test",
            body="Synthetic",
            helped="Practice",
            unhelpful="Pressure",
            lesson="Rest",
            boundaries="Privacy",
            visibility="community",
            consent=True,
            ai=True,
            campus="Private campus",
        )
        self.pref = dict(topic="College life", goal="Just listen")
        self.mod = self.promote(self.mod, "admin")

    def join(self):
        status, data, cookie = self.call("join", dict(adult=True, password=PASS))
        self.assertEqual(status, 200, data)
        self.codes[cookie] = data["recovery"]
        return cookie

    def sign_in(self, alias, otp=None):
        status, data, token = self.call(
            "login", dict(alias=alias, password=PASS, otp=otp)
        )
        self.assertEqual(status, 200, data)
        return token

    def promote(self, cookie, role):
        alias = self.state(cookie)["me"]["alias"]
        with self.assertRaises(SystemExit):
            server.operator(["role", alias, role])
        token = self.enable(cookie)
        with self.assertRaises(SystemExit):
            server.operator(["role", alias, role])
        # The Edge suite performs real ceremonies. Seed grants for unrelated API tests.
        with closing(server.db()) as c, c:
            c.execute(
                "insert into staff_keys select id,?,randomblob(32),randomblob(32) from users where alias=?",
                ("127.0.0.1", alias),
            )
        server.operator(["role", alias, role])
        self.assertIsNone(self.state(token)["me"])
        signed = self.sign_in(alias, pyotp.TOTP(self.seed).at(time.time() + 30))
        self.post(signed, "review", 403)
        with closing(server.db()) as c, c:
            c.execute(
                "insert into staff_proofs values(?,unixepoch()+900)",
                (server.digest(signed.split("=")[1]),),
            )
        return signed

    def enable(self, cookie):
        seed = self.post(cookie, "enroll", current=PASS)["seed"]
        self.seed = seed
        code = pyotp.TOTP(seed).now()
        status, out, session = self.call("activate", {"otp": code}, cookie)
        self.assertEqual(status, 200, out)
        self.assertIsNone(self.state(cookie)["me"])
        return session

    def post(self, cookie, a, code=200, **d):
        status, out, _ = self.call(a, d, cookie)
        self.assertEqual(status, code, (a, out))
        return out

    def state(self, cookie):
        status, out, _ = self.call("state", cookie=cookie)
        self.assertEqual(status, 200, out)
        return out

    def approve(self, i):
        r = next(x for x in self.post(self.mod, "review")["pending"] if x["id"] == i)
        self.post(self.mod, "approve", id=i, revision=r["revision"])

    def test_private_auth(self):
        self.post("", "join", 400, adult=False)
        self.post("", "entry", 403, **self.e)
        self.post(self.a, "entry", 400, **(self.e | dict(consent=False)))
        self.post(
            self.a,
            "entry",
            **(self.e | dict(visibility="private", body="<script>alert(0)</script>"))
        )
        i = self.state(self.a)["mine"][0]["id"]
        self.assertNotIn("<script>", json.dumps(self.state(self.mod)))
        self.post(self.b, "delete-entry", 403, id=i)
        self.post(self.b, "entry", 403, id=i, **self.e)
        self.post(self.mod, "logout")
        self.assertIsNone(self.state(self.mod)["me"])
        self.post("", "login", 403, key="wrong")
        self.assertEqual(
            self.call(
                "login", {"alias": self.state(self.a)["me"]["alias"], "password": PASS}
            )[0],
            200,
        )

    def test_csrf(self):
        c = http.client.HTTPConnection("127.0.0.1", self.http.effective_port)
        c.request(
            "POST",
            "/api/logout",
            "{}",
            {
                "Cookie": self.a,
                "Origin": "https://invalid.example",
                "Content-Type": "application/json",
                "X-Waynexora": "1",
            },
        )
        self.assertEqual(c.getresponse().status, 403)
        c.close()

    def test_queue_pages(self):
        with closing(server.db()) as c, c:
            owner = c.execute(
                "select id from users where role='member' limit 1"
            ).fetchone()[0]
            for i in range(12):
                c.execute(
                    "insert into entries(owner,body,status,visibility,urgent) values(?,?,'pending','community',?)",
                    (owner, str(i), int(i == 11)),
                )
                c.execute(
                    "insert into cases(owner,subject,kind,urgent) values(?,?,'appeal',?)",
                    (owner, owner, int(i == 11)),
                )
        first = self.post(self.mod, "review")
        second = self.post(self.mod, "review", page=1)
        for field in ("pending", "reports"):
            self.assertTrue(first[field][0]["urgent"])
            self.assertEqual(len(first[field]), 10)
            self.assertEqual(len(second[field]), 2)
            self.assertEqual(
                len({item["id"] for item in first[field] + second[field]}), 12
            )
        self.assertTrue(first["review_more"])
        self.assertFalse(second["review_more"])
        item = second["pending"][-1]
        self.post(self.mod, "approve", id=item["id"], revision=item["revision"])
        self.post(self.mod, "review", 403, page=-1)

    def test_triage_examples(self):
        for phrase in (
            "खुद को नुकसान",
            "KHud ko   nuksaan",
            "आत्महत्या",
            "immediate\ndanger",
        ):
            self.assertTrue(
                self.post(self.a, "guide", body=phrase, **self.pref)["urgent"]
            )
        self.assertFalse(server.urgent("I am nervous about my exams."))

    def test_review(self):
        self.post(self.a, "entry", **self.e)
        i = self.state(self.a)["mine"][0]["id"]
        self.assertFalse(
            any(
                e["id"] == i
                for e in self.post(self.b, "feed", topic="College life")["items"]
            )
        )
        old = next(x for x in self.post(self.mod, "review")["pending"] if x["id"] == i)
        self.post(self.b, "approve", 403, id=i, revision=old["revision"])
        self.post(self.a, "entry", id=i, **(self.e | dict(body="Changed")))
        self.post(self.mod, "approve", 403, id=i, revision=old["revision"])
        self.approve(i)
        self.assertNotIn("Private campus", json.dumps(self.state(self.b)))
        self.post(self.b, "react", id=i)
        reply = dict(
            kind="reply",
            title="Reply",
            body="Synthetic",
            parent=i,
            visibility="community",
            consent=True,
            **self.pref
        )
        self.post(self.b, "entry", 403, **reply)
        self.post(self.b, "group", join=True, topic="College life")
        self.post(self.b, "entry", **reply)
        self.post(self.b, "report", id=i, reason="Concern")
        self.assertFalse(
            any(
                e["id"] == i
                for e in self.post(self.c, "feed", topic="College life")["items"]
            )
        )
        self.post(self.mod, "reject", id=i, revision=old["revision"], code=403)
        self.post(self.a, "delete-account", confirm=True, current=PASS)
        self.assertEqual(self.state(self.b)["mine"], [])

    def test_guide(self):
        from unittest.mock import patch, MagicMock

        self.post(self.a, "entry", **self.e)
        i = self.state(self.a)["mine"][0]["id"]
        d = dict(body="Private reflection", **self.pref)
        with patch.dict(
            os.environ, OPENAI_API_KEY="fake", WAYNEXORA_ALLOW_AI="1"
        ), patch.object(server, "urlopen") as model:
            self.assertFalse(self.post(self.b, "guide", **d)["stories"])
            self.approve(i)
            self.assertFalse(self.post(self.b, "guide", **d)["model"])
            model.assert_not_called()
            model.return_value.__enter__.return_value.read.return_value = (
                b'{"choices":[{"message":{"content":"1"}}]}'
            )
            self.assertTrue(self.post(self.b, "guide", consent=True, **d)["model"])
            payload = model.call_args.args[0].data
            self.assertIn(b"Practice", payload)
            self.assertNotIn(b"Private", payload)
            self.assertTrue(
                self.post(self.b, "guide", body="immediate danger", **self.pref)[
                    "urgent"
                ]
            )
        self.post(self.a, "delete-account", confirm=True, current=PASS)

    def connect(self):
        self.post(
            self.b,
            "helper",
            403,
            opt=True,
            training=True,
            answer="Ask what would help",
            **self.pref
        )
        name = self.state(self.b)["me"]["alias"]
        with self.assertRaises(SystemExit):
            server.operator(["helper", "approve", name])
        server.operator(["helper", "approve", name, "--adult-and-training-verified"])
        self.post(self.b, "helper", 403, opt=True, **self.pref)
        self.post(
            self.b,
            "helper",
            opt=True,
            training=True,
            answer="Ask what would help",
            **self.pref
        )
        alias = self.state(self.b)["me"]["alias"]
        self.post(
            self.a,
            "request",
            403,
            alias=alias,
            goal="Practical steps",
            topic="College life",
        )
        self.post(self.a, "request", alias=alias, **self.pref)
        i = self.state(self.b)["requests"][0]["id"]
        self.post(self.a, "message", 403, id=i, body="Early")
        self.post(self.a, "respond", 403, id=i, status="accepted")
        self.post(self.b, "respond", id=i, status="accepted")
        self.post(self.c, "message", 403, id=i, body="Other")
        self.post(self.a, "message", id=i, body="Synthetic chat")
        self.assertNotIn("Synthetic chat", json.dumps(self.state(self.c)))
        return i

    def test_pending_before_approval(self):
        name = self.state(self.b)["me"]["alias"]
        sender = self.state(self.a)["me"]["alias"]
        with closing(server.db()) as c, c:
            rid = c.execute(
                "insert into requests(sender,recipient) select a.id,b.id from users a, users b where a.alias=? and b.alias=?",
                (sender, name),
            ).lastrowid
        self.assertTrue(self.state(self.b)["requests"][0]["paused"])
        self.post(self.b, "respond", 403, id=rid, status="accepted")
        server.operator(["helper", "approve", name, "--adult-and-training-verified"])
        self.assertFalse(self.state(self.b)["requests"][0]["paused"])
        self.post(self.b, "respond", id=rid, status="accepted")

    def test_helper_clearance(self):
        rid = self.connect()
        with closing(server.db()) as c, c:
            c.execute("update helper_clearance set expires=unixepoch()-1")
        self.assertFalse(self.state(self.b)["me"]["helper_approved"])
        self.post(self.a, "message", 403, id=rid, body="Expired")
        self.post(self.b, "message", 403, id=rid, body="Expired")
        name = self.state(self.b)["me"]["alias"]
        server.operator(["helper", "revoke", name])
        self.assertFalse(self.state(self.a)["requests"])

    def test_staff_expiry_and_rotation(self):
        alias = self.state(self.mod)["me"]["alias"]
        with closing(server.db()) as c, c:
            c.execute("update staff_proofs set expires=unixepoch()-1")
        self.post(self.mod, "review", 403)
        self.post(self.mod, "resource", 403, show=False)
        with self.assertRaises(SystemExit):
            server.operator(["reset-passkey", alias])
        server.operator(["role", alias, "member"])
        server.operator(["reset-passkey", alias])
        self.assertIsNone(self.state(self.mod)["me"])
        with self.assertRaises(SystemExit):
            server.operator(["role", alias, "admin"])

    def test_chat(self):
        i = self.connect()
        mid = self.state(self.b)["requests"][0]["messages"][0]["id"]
        self.post(self.b, "flag", id=i, message=mid, reason="Concern")
        self.post(self.b, "block", id=i)
        self.post(self.a, "message", 403, id=i, body="Blocked")
        case = next(
            x
            for x in self.post(self.mod, "review")["reports"]
            if x["evidence"] == "Synthetic chat"
        )
        name = self.state(self.a)["me"]["alias"]
        self.post(self.mod, "restore", 403, id=case["id"])
        self.post(self.mod, "suspend", id=case["id"])
        self.assertIsNone(self.state(self.a)["me"])
        self.a = self.sign_in(name)
        self.post(self.a, "entry", 403, **self.e)
        self.post(self.a, "appeal", reason="Review please")
        appeal = next(
            x for x in self.post(self.mod, "review")["reports"] if x["kind"] == "appeal"
        )
        self.post(self.mod, "restore", id=appeal["id"])
        self.assertIsNone(self.state(self.a)["me"])
        self.a = self.sign_in(name)
        self.assertFalse(self.state(self.a)["me"]["suspended"])
        self.post(self.a, "delete-account", confirm=True, current=PASS)

    def test_withdraw(self):
        i = self.connect()
        for _ in range(14):
            self.post(self.a, "message", id=i, body="Test")
        self.post(self.a, "message", 429, id=i, body="Limited")
        self.post(self.a, "respond", id=i, status="closed")
        self.post(self.b, "message", 403, id=i, body="Closed")
        self.post(self.a, "delete-account", confirm=True, current=PASS)
        with server.db() as c:
            self.assertFalse(
                c.execute("select 1 from messages where request_id=?", (i,)).fetchone()
            )
        c.close()

    def test_metrics(self):
        for v in ["Yes", "No"]:
            self.post(
                self.a,
                "vote",
                vote=v,
                helpful="Yes",
                again="Skip",
                actions="Skip",
                reason="Synthetic reason",
            )
        self.assertEqual(self.state(self.a)["vote"]["vote"], "No")
        self.assertNotIn("metrics", self.state(self.a))
        totals = self.post(self.mod, "review")["metrics"]
        self.assertNotIn("Synthetic reason", str(totals))
        self.assertNotIn("vote / No", totals)
        self.assertNotIn(1, totals.values())

    def test_role_and_escalation(self):
        alias = self.state(self.c)["me"]["alias"]
        self.c = self.promote(self.c, "moderator")
        self.assertNotIn("pending", self.state(self.c))
        self.assertNotIn("metrics", self.post(self.c, "review"))
        self.post(self.c, "resource", 403, show=False)
        self.post(self.a, "entry", **(self.e | dict(body="immediate danger")))
        i = self.state(self.a)["mine"][0]["id"]
        item = next(x for x in self.post(self.c, "review")["pending"] if x["id"] == i)
        self.assertTrue(item["urgent"])
        self.post(self.c, "approve", 403, id=i, revision=item["revision"])
        self.post(self.c, "reject", id=i, revision=item["revision"])
        self.post(self.a, "appeal", reason="Another review")
        case = next(
            x
            for x in self.post(self.c, "review")["reports"]
            if x["kind"] == "appeal" and x["alias"] == self.state(self.a)["me"]["alias"]
        )
        self.post(self.c, "escalate", id=case["id"])
        self.post(self.c, "resolve", 403, id=case["id"])
        self.post(self.mod, "resolve", id=case["id"])
        self.post(self.a, "delete-account", confirm=True, current=PASS)

    def test_backup(self):
        from pathlib import Path
        from contextlib import redirect_stdout, closing
        import io, sqlite3

        server.init()
        buf = io.StringIO()
        with redirect_stdout(buf):
            server.operator(["local-backup"])
        path = Path(buf.getvalue().strip())
        self.assertFalse(path.read_bytes().startswith(b"SQLite"))
        import vault

        target = path.with_suffix(".restored.db")
        vault.restore(path, target)
        with self.assertRaises(FileExistsError):
            vault.restore(path, target)
        with closing(vault.connect(target)) as copy:
            self.assertFalse(
                copy.execute("select count(*) from sessions").fetchone()[0]
            )
            self.assertEqual(copy.execute("pragma user_version").fetchone()[0], server.SCHEMA)
            for table in (
                "staff_proofs",
                "key_challenges",
                "staff_keys",
                "helper_clearance",
            ):
                self.assertFalse(copy.execute("select 1 from " + table).fetchone())
            self.assertFalse(
                copy.execute("select 1 from users where role<>'member'").fetchone()
            )
            self.assertEqual(copy.execute("pragma integrity_check").fetchone()[0], "ok")
            self.assertFalse(copy.execute("pragma foreign_key_check").fetchall())
            self.assertTrue(copy.execute("select count(*) from users").fetchone()[0])

    def test_recovery_and_revocation(self):
        name = self.state(self.a)["me"]["alias"]
        code = self.codes[self.a]
        self.post("", "join", 400, adult=True, password="short")
        self.post("", "recover", 403, recovery="invalid", password=PASS)
        self.post(self.a, "delete-account", 403, current="bad", confirm=True)
        status, _, other = self.call("login", dict(alias=name, password=PASS))
        self.assertEqual(status, 200)
        self.post(self.a, "entry", **(self.e | dict(visibility="private")))
        status, out, new = self.call(
            "recover", dict(recovery=code, password=PASS + " new")
        )
        self.assertEqual(status, 200)
        self.assertNotEqual(out["recovery"], code)
        self.assertEqual(len(self.state(new)["mine"]), 1)
        for token in [self.a, other]:
            self.assertIsNone(self.state(token)["me"])
        self.post("", "recover", 403, recovery=code, password=PASS)
        self.post("", "login", 403, alias=name, password=PASS)
        self.post("", "login", alias=name, password=PASS + " new")
        self.assertNotIn(out["recovery"], str(self.state(new)))
        status, changed, newer = self.call(
            "change", dict(current=PASS + " new", password=PASS + " revised"), new
        )
        self.assertEqual(status, 200)
        self.assertIsNone(self.state(new)["me"])
        self.post("", "recover", 403, recovery=out["recovery"], password=PASS)
        self.post(newer, "revoke", current=PASS + " revised")
        self.assertIsNone(self.state(newer)["me"])

    def test_authenticator(self):
        name = self.state(self.a)["me"]["alias"]
        seed = self.post(self.a, "enroll", current=PASS)["seed"]
        self.seed = seed
        code = pyotp.TOTP(seed).now()
        self.post(self.a, "activate", 403, otp="abc")
        status, _, session = self.call("activate", dict(otp=code), self.a)
        self.assertEqual(status, 200)
        self.assertTrue(self.state(session)["me"]["mfa"])
        self.post("", "login", 403, alias=name, password=PASS, otp=code)
        self.post("", "login", 403, alias=name, password=PASS)
        self.post("", "recover", 403, recovery=self.codes[self.a], password=PASS)
        self.post(
            "",
            "login",
            alias=name,
            password=PASS,
            otp=pyotp.TOTP(seed).at(__import__("time").time() + 30),
        )

    def test_upgrade(self):
        name = self.state(self.a)["me"]["alias"]
        with closing(server.db()) as c, c:
            c.execute(
                "update users set passhash=NULL,credential=?,recovery=NULL where alias=?",
                (server.digest("old-key"), name),
            )
        status, _, token = self.call("login", dict(key="old-key"))
        self.assertEqual(status, 200)
        self.post(token, "change", current="old-key", password=PASS)
        self.post("", "login", 403, key="old-key")
        self.post("", "login", alias=name, password=PASS)

    def test_checkin_and_cleanup(self):
        self.post(
            self.a,
            "vote",
            vote="Yes",
            helpful="Yes",
            again="Yes",
            actions="Skip",
            followup=True,
        )
        self.post(self.a, "checkin", 403, answer="Yes")
        i = self.connect()
        self.post(self.a, "respond", status="closed", id=i)
        with closing(server.db()) as c, c:
            c.execute("update checkins set due=0")
            c.execute("update requests set closed_at=0 where id=?", (i,))
            server.cleanup(c)
            self.assertFalse(
                c.execute("select 1 from messages where request_id=?", (i,)).fetchone()
            )
        self.assertTrue(self.state(self.a)["checkin"])
        self.post(self.a, "checkin", answer="Yes")
        self.assertFalse(self.state(self.a)["checkin"])
        self.post(self.a, "checkin", 403, answer="Yes")

    def test_authorized_history(self):
        i = self.connect()
        with closing(server.db()) as c, c:
            uid = c.execute("select sender from requests where id=?", (i,)).fetchone()[
                0
            ]
            c.executemany(
                "insert into messages(request_id,owner,body) values(?,?,?)",
                [(i, uid, "test " + str(k)) for k in range(51)],
            )
        live = self.state(self.b)["requests"][0]
        self.assertEqual(len(live["messages"]), 50)
        self.assertTrue(live["more"])
        before = live["messages"][0]["id"]
        old = self.post(self.b, "history", id=i, before=before)
        self.assertEqual(len(old["messages"]), 2)
        self.assertFalse(old["more"])
        self.post(self.c, "history", 403, id=i, before=before)
        self.post(self.a, "block", id=i)
        self.post(self.b, "history", 403, id=i, before=before)

    def test_feed_pages(self):
        with closing(server.db()) as c, c:
            alias = self.state(self.a)["me"]["alias"]
            uid = c.execute("select id from users where alias=?", (alias,)).fetchone()[
                0
            ]
            c.executemany(
                "insert into entries(owner,kind,title,topic,body,visibility,status) values(?,'story','Synthetic','Career',?,'community','approved')",
                [(uid, "Unique page test " + str(i)) for i in range(11)],
            )
            root = c.execute("select max(id) from entries").fetchone()[0]
            c.execute(
                "insert into entries(owner,kind,title,topic,body,visibility,status,parent) values(?,'reply','Reply','Career','text','community','approved',?)",
                (uid, root),
            )
        d = dict(topic="Career", query="Unique page test", stories=True)
        first = self.post(self.b, "feed", **d)
        self.assertTrue(first["more"])
        self.assertEqual(len(first["items"]), 10)
        self.assertTrue(first["items"][0]["replies"])
        second = self.post(self.b, "feed", before=first["items"][-1]["id"], **d)
        self.assertEqual(len(second["items"]), 1)
        self.assertEqual(
            len(self.post(self.b, "feed", parent=root, topic="Career")["items"]), 1
        )
        self.post(self.a, "delete-entry", id=root)
        self.post(self.b, "feed", 403, parent=root, topic="Career")

    def test_session_boundaries(self):
        self.post(self.a, "review", 403)
        self.assertNotIn("reports", self.state(self.mod))
        self.assertIn("reports", self.post(self.mod, "review"))
        self.post(self.mod, "entry", **self.e)
        own = self.state(self.mod)["mine"][0]["id"]
        self.assertFalse(
            any(r["id"] == own for r in self.post(self.mod, "review")["pending"])
        )
        with closing(server.db()) as c, c:
            for ck in (self.a, self.mod):
                c.execute(
                    "update session_activity set touched=unixepoch()-1000 where token=?",
                    (server.digest(ck.split("=")[1]),),
                )
        self.assertIsNone(self.state(self.mod)["me"])
        self.assertTrue(self.state(self.a)["me"])
        with closing(server.db()) as c, c:
            c.execute(
                "update session_activity set touched=unixepoch()-1801 where token=?",
                (server.digest(self.a.split("=")[1]),),
            )
        self.post(self.a, "activity", 403)
        self.assertIsNone(self.state(self.a)["me"])

    def test_blocked_threads(self):
        rid = self.connect()
        self.post(self.a, "entry", **self.e)
        i = self.state(self.a)["mine"][0]["id"]
        self.approve(i)
        self.post(self.b, "group", topic=self.e["topic"], join=True)
        self.post(self.b, "block", id=rid)
        self.post(self.b, "entry", 403, **(self.e | dict(kind="reply", parent=i)))
        self.assertNotIn(
            i,
            [
                x["id"]
                for x in self.post(self.b, "feed", topic=self.e["topic"])["items"]
            ],
        )

    def test_local_guide_default(self):
        from unittest.mock import patch

        with patch.dict(
            os.environ, OPENAI_API_KEY="test", WAYNEXORA_ALLOW_AI=""
        ), patch.object(server, "urlopen") as client:
            self.assertFalse(self.state(self.a)["ai"])
            self.post(self.a, "guide", **self.pref, body="Synthetic", consent=True)
            client.assert_not_called()

    def test_daily_counters_and_expiry(self):
        self.post(self.a, "review", 403)
        self.post(
            "", "login", 403, alias="Synthetic alias", password="Wrong credential"
        )
        with closing(server.db()) as c, c:
            counts = dict(c.execute("select category,total from security_counts"))
            self.assertIn("authentication_denied", counts)
            self.assertIn("access_denied", counts)
            c.execute("update security_counts set day=date('now','-31 days')")
            server.cleanup(c)
            self.assertFalse(c.execute("select 1 from security_counts").fetchone())
