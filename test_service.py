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
