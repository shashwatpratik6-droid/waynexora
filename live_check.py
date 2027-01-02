"""Bounded live messaging check on an isolated temporary loopback server."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import http.client
import json
import secrets
import statistics
import threading
import time
import unittest

import server
import test_service


class LiveTraffic(test_service.ServiceTest):
    def test_live(self):
        count = 24
        rounds = 24
        keys = [secrets.token_urlsafe(32) for _ in range(count)]
        with closing(server.db()) as c, c:
            for i, key in enumerate(keys):
                c.execute(
                    "insert into users(id,alias,adult) values(?,?,1)",
                    (str(i), f"Peer-{i}"),
                )
                c.execute(
                    "insert into sessions values(?,?,unixepoch()+600)",
                    (server.digest(key), str(i)),
                )
                c.execute(
                    "insert into entries(owner,body) values(?,?)",
                    (str(i), f"Private-{i}"),
                )
                if i % 2:
                    c.execute(
                        "insert into helper_clearance values(?,unixepoch()+600)",
                        (str(i),),
                    )
                    c.execute(
                        "insert into requests(id,sender,recipient,status) values(?,?,?,'accepted')",
                        (i // 2 + 1, str(i - 1), str(i)),
                    )

        ready = threading.Barrier(count, timeout=30)
        sent = {}

        def snapshot(response):
            while True:
                line = response.readline()
                self.assertTrue(line, "Stream ended early")
                if line.startswith(b"data: "):
                    return json.loads(line[6:])

        def client(i):
            pair = i // 2
            headers = {
                "Cookie": "wn=" + keys[i],
                "Origin": server.ORIGIN,
                "X-Waynexora": "1",
                "Content-Type": "application/json",
            }
            timings = []
            with closing(
                http.client.HTTPConnection("127.0.0.1", self.port, timeout=25)
            ) as conn:
                conn.request("GET", "/api/live", headers=headers)
                with conn.getresponse() as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(snapshot(response)["alias"], f"Peer-{i}")
                    ready.wait()
                    start = time.monotonic()
                    for turn in range(rounds):
                        time.sleep(max(0, start + turn * 5 - time.monotonic()))
                        code, body, _ = self.send(headers=headers)
                        self.assertEqual(code, 200)
                        state = json.loads(body)
                        self.assertEqual(
                            [e["body"] for e in state["mine"]], [f"Private-{i}"]
                        )
                        headers["X-Session"] = state["binding"]
                        label = f"Pair {pair} turn {turn}"
                        if i % 2 == turn % 2:
                            sent[label] = time.monotonic()
                            code, _, _ = self.send(
                                "POST",
                                "/api/message",
                                headers,
                                json.dumps({"id": pair + 1, "body": label}),
                            )
                            self.assertEqual(code, 200)
                        event = snapshot(response)
                        self.assertEqual(event["alias"], f"Peer-{i}")
                        self.assertEqual(len(event["requests"]), 1)
                        chat = event["requests"][0]
                        self.assertEqual(chat["alias"], f"Peer-{i^1}")
                        self.assertEqual(len(chat["messages"]), turn + 1)
                        self.assertEqual(chat["messages"][-1]["body"], label)
                        if i % 2 != turn % 2:
                            timings.append(time.monotonic() - sent[label])
                    ready.wait()
                    self.assertEqual(
                        self.send("POST", "/api/logout", headers, "{}")[0], 200
                    )
                    self.assertEqual(snapshot(response), {"expired": True})
            return timings

        def guarded(i):
            try:
                return client(i)
            except Exception:
                ready.abort()
                raise

        started = time.monotonic()
        try:
            with ThreadPoolExecutor(count) as pool:
                results = list(pool.map(guarded, range(count)))
        finally:
            with closing(server.db()) as c, c:
                c.execute("delete from sessions")
            server.notify_clients()
        times = [n for batch in results for n in batch]
        self.assertEqual(len(times), rounds * count // 2)
        self.assertFalse(server.subscribers)
        with closing(server.db()) as c:
            server.vault.verify(c)
            self.assertEqual(
                c.execute("select count(*) from messages").fetchone()[0], len(times)
            )
        p95 = statistics.quantiles(times, n=100, method="inclusive")[94]
        print(
            f"{count} streams, {len(times)} messages, {time.monotonic()-started:.1f}s, receiver p95 {p95*1000:.0f}ms"
        )


if __name__ == "__main__":
    unittest.main(defaultTest="LiveTraffic.test_live")
