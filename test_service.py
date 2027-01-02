"""Run a bounded HTTP check on an isolated temporary database."""

import http.client
import os
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import secrets
import tempfile
import threading
import unittest
import server


class ServiceTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.addCleanup(setattr, server, "DB", server.DB)
        self.addCleanup(setattr, server, "ORIGIN", server.ORIGIN)
        server.DB = str(Path(self.folder.name) / "test.db")
        server.init()
        self.http = server.local_server(0)
        self.port = int(self.http.effective_port)
        server.ORIGIN = "http://127.0.0.1:" + str(self.port)
        self.thread = threading.Thread(target=self.http.run, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.http.task_dispatcher.shutdown()
        self.http.close()
        self.thread.join(timeout=2)

    def send(self, method="GET", path="/api/state", headers=None, data=None):
        with closing(
            http.client.HTTPConnection("127.0.0.1", self.port, timeout=15)
        ) as c:
            c.request(method, path, data, headers or {})
            r = c.getresponse()
            return r.status, r.read(), r.headers

    def test_limits(self):
        self.assertEqual(self.send("PUT")[0], 405)
        self.assertEqual(self.send(headers={"Host": "invalid.example"})[0], 403)
        self.assertEqual(self.send(headers={"Sec-Fetch-Site": "cross-site"})[0], 403)
        self.assertEqual(self.send("POST", "/api/login", data="a" * 30000)[0], 413)
        self.assertEqual(self.send()[2]["X-Frame-Options"], "DENY")

    def test_targeted_wakeups(self):
        for uid in ("a", "a", "b", "c"):
            self.assertTrue(server.subscribe(uid))
            self.addCleanup(server.unsubscribe, uid)
        server.notify_clients(("a", "b"))
        self.assertEqual(server.revisions, {"a": 1, "b": 1, "c": 0})
        server.notify_clients()
        self.assertEqual(server.revisions, {"a": 2, "b": 2, "c": 1})
        server.notify_clients(("c", "offline"))
        self.assertNotIn("offline", server.revisions)
        self.assertEqual(server.revisions["c"], 2)

    def test_live_account_budget(self):
        import json

        key = secrets.token_urlsafe(32)
        uid = secrets.token_hex(16)
        headers = {"Cookie": "wn=" + key}
        with closing(server.db()) as c, c:
            c.execute(
                "insert into users(id,alias,adult) values(?,?,1)",
                (uid, "Stream fixture"),
            )
            c.execute(
                "insert into sessions values(?,?,unixepoch()+60)",
                (server.digest(key), uid),
            )
        opened = []
        try:
            for _ in range(server.MAX_PER_ACCOUNT):
                conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=15)
                opened.append(conn)
                conn.request("GET", "/api/live", headers=headers)
                resp = conn.getresponse()
                self.addCleanup(resp.close)
                self.assertEqual(resp.status, 200)
                self.assertEqual(
                    json.loads(resp.readline()[6:])["alias"], "Stream fixture"
                )
            self.assertEqual(self.send(path="/api/live", headers=headers)[0], 503)
            self.assertEqual(self.send(headers=headers)[0], 200)
            self.assertEqual(
                self.send(path="/api/live")[1], b'data: {"expired":true}\n\n'
            )
        finally:
            with closing(server.db()) as c, c:
                c.execute("delete from sessions where owner=?", (uid,))
            server.notify_clients()
            for conn in opened:
                conn.close()
        import time

        deadline = time.monotonic() + 10
        while uid in server.subscribers and time.monotonic() < deadline:
            time.sleep(0.05)
        self.assertNotIn(uid, server.subscribers)
        self.assertNotIn(uid, server.revisions)

    def test_parallel_sessions(self):
        keys = [secrets.token_urlsafe(32) for _ in range(16)]
        with closing(server.db()) as c, c:
            for i, key in enumerate(keys):
                c.execute(
                    "insert into users(id,alias,adult) values(?,?,1)",
                    (str(i), f"Synthetic-{i}"),
                )
                c.execute(
                    "insert into sessions values(?,?,unixepoch()+600)",
                    (server.digest(key), str(i)),
                )
                c.execute(
                    "insert into entries(owner,body) values(?,?)",
                    (str(i), f"Private-{i}"),
                )

        def read(i):
            i = i % len(keys)
            code, body, _ = self.send(headers={"Cookie": "wn=" + keys[i]})
            self.assertEqual(code, 200)
            import json

            state = json.loads(body)
            self.assertEqual(state["me"]["alias"], f"Synthetic-{i}")
            self.assertEqual([e["body"] for e in state["mine"]], [f"Private-{i}"])

        with ThreadPoolExecutor(16) as pool:
            list(pool.map(read, range(160)))
